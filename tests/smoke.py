#!/usr/bin/env python3
"""69Shop real-browser smoke harness (Tess). Chromium only.
Usage: /tmp/pwenv/bin/python tests/smoke.py [dist-relative pages...]
Default pages: styleguide.html (+ landing/product/cart .html if present in src/).
Env: CHROME (default /tmp/chromedl/chrome-linux64/chrome), SHOTS (default /tmp/tess-shots).
Writes JSON results to $SHOTS/results.json. Never edits src/.
"""
import http.server, json, os, shutil, socketserver, subprocess, sys, tempfile, threading, re
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CHROME = os.environ.get("CHROME", "/tmp/chromedl/chrome-linux64/chrome")
SHOTS = Path(os.environ.get("SHOTS", "/tmp/tess-shots")); SHOTS.mkdir(parents=True, exist_ok=True)
VIEWPORTS = [(360, 800), (390, 844), (768, 1000), (1280, 800), (1440, 900)]
CANDIDATES = ["styleguide.html", "landing.html", "product.html", "cart.html"]

JS_CHECKS = r"""
() => {
  const out = {};
  const de = document.documentElement;
  out.overflow = {scrollWidth: de.scrollWidth, innerWidth: innerWidth};
  const vis = e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const sel = e => { let s = e.tagName.toLowerCase(); if (e.id) s += '#' + e.id;
    if (e.className && typeof e.className === 'string') s += '.' + e.className.trim().split(/\s+/).slice(0,2).join('.');
    return s; };
  // overflow offenders
  out.offenders = [...document.querySelectorAll('body *')].filter(e => vis(e) && e.getBoundingClientRect().right > innerWidth + 1
      && !e.closest('[style*="overflow"],.table-wrap')).slice(0, 8).map(e => sel(e) + ' right=' + Math.round(e.getBoundingClientRect().right));
  // clipped text
  out.clipped = [...document.querySelectorAll('body *')].filter(e => { const s = getComputedStyle(e);
    return vis(e) && !/visually-hidden|sr-only/.test(String(e.className)) && (s.overflow === 'hidden' || s.overflowX === 'hidden') && e.scrollWidth > e.clientWidth + 1 && e.textContent.trim(); })
    .slice(0, 10).map(e => sel(e) + ` sw=${e.scrollWidth} cw=${e.clientWidth}`);
  // tap targets
  const tt = [...document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,[role=button],summary')].filter(e => vis(e) || e.closest('label'));
  out.tapSmall = tt.map(e => { const box = (e.matches('input[type=checkbox],input[type=radio]') && e.closest('label')) || e; const r = box.getBoundingClientRect(); if (!r.width) return {w:99,h:99}; return {el: sel(e), w: Math.round(r.width), h: Math.round(r.height), t: (e.textContent||e.value||'').trim().slice(0,24), inline: e.tagName==='A' && !!e.closest('p,li') && e.parentElement.childNodes.length>1}; })
    .filter(x => x.w < 44 || x.h < 44);
  out.tapTotal = tt.length;
  // images
  out.images = [...document.images].map(i => ({src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0, alt: i.getAttribute('alt')}));
  out.links = [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href'));
  // a11y
  const a = {};
  a.lang = de.getAttribute('lang');
  a.title = document.title;
  a.viewportMeta = !!document.querySelector('meta[name=viewport]');
  a.landmarks = {main: document.querySelectorAll('main,[role=main]').length, nav: document.querySelectorAll('nav,[role=navigation]').length,
    header: document.querySelectorAll('header,[role=banner]').length, footer: document.querySelectorAll('footer,[role=contentinfo]').length};
  const hs = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')];
  a.h1 = hs.filter(h => h.tagName === 'H1').length;
  a.headingSkips = []; let prev = 0;
  hs.forEach(h => { const l = +h.tagName[1]; if (prev && l > prev + 1) a.headingSkips.push(`h${prev}->h${l} "${h.textContent.trim().slice(0,30)}"`); prev = l; });
  a.imgNoAlt = [...document.images].filter(i => !i.hasAttribute('alt')).map(i => i.getAttribute('src'));
  a.unlabelled = [...document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]),select,textarea')].filter(e => {
    if (e.getAttribute('aria-label') || e.getAttribute('aria-labelledby')) return false;
    if (e.id && document.querySelector(`label[for="${CSS.escape(e.id)}"]`)) return false;
    return !e.closest('label'); }).map(sel);
  a.nameless = [...document.querySelectorAll('a[href],button')].filter(e => !(e.textContent.trim() || e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.querySelector('img[alt]:not([alt=""])') || e.getAttribute('title'))).map(sel);
  a.dupIds = (() => { const c = {}; document.querySelectorAll('[id]').forEach(e => c[e.id] = (c[e.id]||0)+1); return Object.keys(c).filter(k => c[k] > 1); })();
  a.skipLink = !!document.querySelector('a[href^="#"]:is(.skip,.skip-link,[class*=skip])');
  out.a11y = a;
  // contrast
  const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).map(Number); return {r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}; };
  const lum = c => { const f = v => { v/=255; return v<=0.03928? v/12.92 : Math.pow((v+0.055)/1.055,2.4); }; return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b); };
  const bgOf = e => { let n = e; const stack = []; while (n) { const c = parse(getComputedStyle(n).backgroundColor); if (c && c.a > 0) { stack.push(c); if (c.a >= 1) break; } n = n.parentElement; }
    let base = {r:255,g:255,b:255}; for (let i = stack.length-1; i>=0; i--) { const c = stack[i]; base = {r:c.r*c.a+base.r*(1-c.a), g:c.g*c.a+base.g*(1-c.a), b:c.b*c.a+base.b*(1-c.a)}; } return base; };
  const seen = new Map();
  [...document.querySelectorAll('h1,h2,h3,p,a,button,label,li,span,small,td,th,.label')].filter(vis).forEach(e => {
    if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return;
    const s = getComputedStyle(e); const fg = parse(s.color); if (!fg) return; const bg = bgOf(e);
    const f = fg.a < 1 ? {r:fg.r*fg.a+bg.r*(1-fg.a), g:fg.g*fg.a+bg.g*(1-fg.a), b:fg.b*fg.a+bg.b*(1-fg.a)} : fg;
    const L1 = lum(f), L2 = lum(bg); const ratio = (Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05);
    const size = parseFloat(s.fontSize), bold = +s.fontWeight >= 700; const large = size >= 24 || (size >= 18.66 && bold);
    const need = large ? 3 : 4.5; const key = s.color + '|' + bg.r.toFixed(0)+','+bg.g.toFixed(0)+','+bg.b.toFixed(0) + '|' + (large?'L':'N');
    if (!seen.has(key)) seen.set(key, {el: sel(e), text: e.textContent.trim().slice(0,30), fg: s.color, bg: `rgb(${bg.r.toFixed(0)},${bg.g.toFixed(0)},${bg.b.toFixed(0)})`, ratio: +ratio.toFixed(2), need, size, n: 0});
    seen.get(key).n++;
  });
  out.contrast = [...seen.values()].filter(x => x.ratio < x.need);
  out.contrastPairs = seen.size;
  out.animations = document.getAnimations().filter(a => a.playState === 'running').length;
  out.bodyTextLen = document.body.innerText.length;
  return out;
}
"""

FOCUS_JS = """() => { const e = document.activeElement; if (!e || e === document.body) return null;
  const s = getComputedStyle(e); const r = e.getBoundingClientRect();
  return {el: e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className==='string' && e.className ? '.' + e.className.trim().split(/\\s+/)[0] : ''),
   text: (e.textContent||e.value||'').trim().slice(0,24), outlineStyle: s.outlineStyle, outlineWidth: s.outlineWidth, outlineColor: s.outlineColor,
   boxShadow: s.boxShadow, matchesFocusVisible: e.matches(':focus-visible'), inView: r.bottom > 0 && r.top < innerHeight, w: Math.round(r.width), h: Math.round(r.height)}; }"""


def serve(directory):
    class H(http.server.SimpleHTTPRequestHandler):
        def __init__(s, *a, **k): super().__init__(*a, directory=directory, **k)
        def log_message(s, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), H); srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def main():
    subprocess.run(["node", "scripts/build.mjs"], cwd=ROOT, check=True, capture_output=True)
    tmp = Path(tempfile.mkdtemp(prefix="tess-dist-")); site = tmp / "dist"
    shutil.copytree(ROOT / "dist", site)
    pages = sys.argv[1:] or [p for p in CANDIDATES if (site / p).exists()]
    srv = serve(str(site)); base = f"http://127.0.0.1:{srv.server_address[1]}"
    results = []
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        for page_name in pages:
            for (w, h) in VIEWPORTS:
                results.append(run_one(br, base, site, page_name, w, h))
        br.close()
    srv.shutdown(); shutil.rmtree(tmp, ignore_errors=True)
    (SHOTS / "results.json").write_text(json.dumps(results, indent=1))
    summarise(results)


def run_one(br, base, site, name, w, h):
    tag = f"{Path(name).stem}-{w}"
    r = {"page": name, "vp": w, "findings": []}
    F = lambda sev, check, msg: r["findings"].append({"sev": sev, "check": check, "msg": msg})
    ctx = br.new_context(viewport={"width": w, "height": h}, is_mobile=w < 768, has_touch=w < 768, device_scale_factor=1)
    pg = ctx.new_page(); logs = []; failed = []; bad = []
    pg.on("console", lambda m: logs.append((m.type, m.text + " @ " + m.location.get("url", ""))) if m.type in ("error", "warning") else None)
    pg.on("pageerror", lambda e: logs.append(("pageerror", str(e))))
    pg.on("requestfailed", lambda q: failed.append(q.url))
    pg.on("response", lambda s: bad.append((s.status, s.url)) if s.status >= 400 else None)
    pg.goto(f"{base}/{name}", wait_until="load"); pg.wait_for_timeout(400)
    pg.screenshot(path=str(SHOTS / f"{tag}-full.png"), full_page=True)
    d = pg.evaluate(JS_CHECKS); r["data"] = {k: d[k] for k in ("overflow", "contrastPairs", "tapTotal")}
    if d["overflow"]["scrollWidth"] > d["overflow"]["innerWidth"]:
        F("S2" if w <= 390 else "S3", "overflow", f"scrollWidth {d['overflow']['scrollWidth']} > {w}; offenders: {d['offenders']}")
    for t, x in logs: F("S3", "console", f"{t}: {x[:160]}")
    for u in failed: F("S2", "network", f"request failed {u}")
    for s, u in bad: F("S2", "network", f"HTTP {s} {u}")
    for i in d["images"]:
        if not i["ok"]: F("S3", "image", f"broken image {i['src']}")
    for href in sorted(set(d["links"])):
        if re.match(r"^(mailto:|tel:|javascript:|https?://)", href): continue
        path, _, frag = href.partition("#"); path = path.split("?")[0]
        if path:
            p = (site / path.lstrip("/")) if path.startswith("/") else (site / Path(name).parent / path)
            if p.is_dir(): p = p / "index.html"
            if not p.exists(): F("S3", "link", f"unresolved link {href}")
        elif frag and not pg.evaluate("f => !!document.getElementById(f)", frag):
            F("S3", "link", f"anchor #{frag} has no target")
    for c in d["clipped"]: F("S3", "clipped", c)
    if d["tapSmall"]:
        
        blk = [x for x in d["tapSmall"] if not x["inline"]]; inl = [x for x in d["tapSmall"] if x["inline"]]
        if blk: F("S3" if w < 768 else "S4", "tap-target", f"{len(blk)}/{d['tapTotal']} under 44px: " + "; ".join(f"{x['el']} '{x['t']}' {x['w']}x{x['h']}" for x in blk[:6]))
        if inl: F("S4", "tap-target-inline", f"{len(inl)} inline text links under 44px high (WCAG 2.5.8 inline exemption, min 24px): " + "; ".join(f"'{x['t']}' {x['w']}x{x['h']}" for x in inl[:4]))
    for c in d["contrast"]: F("S3", "contrast", f"{c['ratio']}:1 (need {c['need']}) '{c['text']}' {c['el']} fg {c['fg']} on {c['bg']} x{c['n']}")
    a = d["a11y"]
    if not a["lang"]: F("S3", "a11y", "html lang missing")
    elif a["lang"] != "en-IN": F("S4", "a11y", f"lang={a['lang']} (DEVICES.md wants en-IN)")
    if not a["viewportMeta"]: F("S2", "a11y", "no viewport meta")
    if a["landmarks"]["main"] != 1: F("S3", "a11y", f"main landmarks: {a['landmarks']['main']}")
    for k in ("nav", "header", "footer"):
        if a["landmarks"][k] == 0: F("S4", "a11y", f"no {k} landmark")
    if a["h1"] != 1: F("S3", "a11y", f"h1 count {a['h1']}")
    for s in a["headingSkips"]: F("S4", "a11y", f"heading skip {s}")
    for s in a["imgNoAlt"]: F("S3", "a11y", f"img without alt {s}")
    for s in a["unlabelled"]: F("S3", "a11y", f"form control without label {s}")
    for s in a["nameless"]: F("S3", "a11y", f"link/button without accessible name {s}")
    for s in a["dupIds"]: F("S4", "a11y", f"duplicate id {s}")
    if not a["skipLink"]: F("S4", "a11y", "no skip link")
    # keyboard focus
    for i in range(10):
        pg.keyboard.press("Tab"); f = pg.evaluate(FOCUS_JS)
        if not f: F("S3", "focus", f"tab stop {i+1}: nothing focused"); continue
        has_ring = (f["outlineStyle"] not in ("none", "hidden") and f["outlineWidth"] not in ("0px",)) or (f["boxShadow"] not in ("none", ""))
        if not has_ring: F("S2", "focus", f"tab {i+1} {f['el']} '{f['text']}' no visible focus indicator")
        elif not f["inView"]: F("S4", "focus", f"tab {i+1} {f['el']} focused offscreen")
        if i < 3 or not has_ring: pg.screenshot(path=str(SHOTS / f"{tag}-focus{i+1}.png"))
    # reduced motion
    ctx2 = br.new_context(viewport={"width": w, "height": h}, reduced_motion="reduce")
    p2 = ctx2.new_page(); p2.goto(f"{base}/{name}", wait_until="load"); p2.wait_for_timeout(300)
    d2 = p2.evaluate(JS_CHECKS)
    if d2["bodyTextLen"] < d["bodyTextLen"] * 0.95: F("S2", "reduced-motion", f"content missing ({d2['bodyTextLen']} vs {d['bodyTextLen']} chars)")
    if d2["animations"]: F("S3", "reduced-motion", f"{d2['animations']} animations still running")
    if d2["overflow"]["scrollWidth"] > d2["overflow"]["innerWidth"]: F("S3", "reduced-motion", "overflow under reduced motion")
    p2.screenshot(path=str(SHOTS / f"{tag}-reduced.png"), full_page=True)
    ctx2.close(); ctx.close()
    return r


def summarise(results):
    sev = {}
    for r in results:
        print(f"== {r['page']} @ {r['vp']}: {len(r['findings'])} findings")
        for f in r["findings"]:
            sev[f["sev"]] = sev.get(f["sev"], 0) + 1
            print(f"  [{f['sev']}] {f['check']}: {f['msg']}")
    print("TOTAL (per page/viewport, with duplicates):", sev)


if __name__ == "__main__":
    main()
