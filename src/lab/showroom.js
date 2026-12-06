// 3D hero spike (S1-12). three.js is loaded ONLY after a click on "View in 3D".
// Pinned: three@0.160.1 from jsDelivr (single-file ES module, no addons needed).
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.min.js';
const LOAD_TIMEOUT_MS = 5000;

const $ = (id) => document.getElementById(id);
const stage = $('stage'), btn = $('view3d'), kill = $('kill'), statusEl = $('status'), canvas = $('gl'), hint = $('hint');

// Gate: never offer 3D on touch / small / low-power / reduced-motion / save-data (D5).
function blockedReason() {
  const mq = (q) => window.matchMedia && window.matchMedia(q).matches;
  if (mq('(prefers-reduced-motion: reduce)')) return 'reduced motion';
  if (mq('(pointer: coarse)') || mq('(hover: none)')) return 'touch device';
  if (window.innerWidth < 1024) return 'viewport under 1024px';
  if (navigator.deviceMemory && navigator.deviceMemory < 4) return 'low memory';
  if (navigator.connection && navigator.connection.saveData) return 'save-data';
  return '';
}
const reason = blockedReason();
if (reason) { btn.hidden = true; statusEl.textContent = '3D is off on this device. Showing the photo.'; }

const metrics = (window.__showroom = { clickAt: 0, firstFrameAt: 0, state: 'poster' });
let ctx = null; // live three objects, null when off

async function enable3D() {
  btn.disabled = true; metrics.clickAt = performance.now(); metrics.state = 'loading';
  statusEl.textContent = 'Loading 3D...';
  try {
    const THREE = await Promise.race([
      import(THREE_URL),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), LOAD_TIMEOUT_MS)),
    ]);
    start(THREE);
  } catch (e) {
    metrics.state = 'failed'; btn.disabled = false;
    statusEl.textContent = '3D could not load. Showing the photo.';
  }
}

function gradientTexture(THREE) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d'), grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, '#6c86b8'); grd.addColorStop(0.5, '#1a2a4a'); grd.addColorStop(1, '#0b1220');
  g.fillStyle = grd; g.fillRect(0, 0, 512, 256);
  g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(120, 40, 90, 40); // soft-box highlight for reflections
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function roundedBox(THREE, w, h, d, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 8 });
  g.translate(0, 0, -d / 2); g.rotateX(-Math.PI / 2); return g;
}

function start(THREE) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const envTex = gradientTexture(THREE);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(envTex).texture; scene.background = null; renderer.setClearColor(0x0b1220, 1);
  const camera = new THREE.PerspectiveCamera(35, 1.6, 0.1, 50); camera.position.set(0, 1.4, 4.6); camera.lookAt(0, 0.2, 0);

  // One soft light rig: large key + hemisphere fill, no shadow maps (cost).
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(3, 4, 3); scene.add(key);
  scene.add(new THREE.HemisphereLight(0x9bb6e8, 0x0b1220, 0.5));

  const group = new THREE.Group(); scene.add(group);
  const body = new THREE.Mesh(roundedBox(THREE, 2.4, 1.2, 1.1, 0.12), new THREE.MeshPhysicalMaterial({ color: 0xe8dfd0, roughness: 0.55, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.4 }));
  group.add(body);
  const lace = new THREE.MeshStandardMaterial({ color: 0xe0301e, roughness: 0.45, metalness: 0 });
  for (let i = 0; i < 5; i++) { // laces: crossing tubes on the lid
    const x = -0.8 + i * 0.4;
    const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.5, 4, 12), lace); a.position.set(x, 0.66, 0); a.rotation.set(Math.PI / 2, 0, 0.5);
    const b = a.clone(); b.rotation.z = -0.5; group.add(a, b);
  }
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 12, 32), lace); bow.position.set(1.0, 0.7, 0); bow.rotation.x = Math.PI / 2; group.add(bow);
  group.rotation.y = -0.5; group.position.y = 0.1;

  // Fake contact shadow (radial gradient plane).
  const sc = document.createElement('canvas'); sc.width = sc.height = 128; const sg = sc.getContext('2d');
  const rg = sg.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, 'rgba(0,0,0,.6)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); sg.fillStyle = rg; sg.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -0.58; scene.add(shadow);

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  resize(); const ro = new ResizeObserver(resize); ro.observe(stage);

  // Drag to rotate (pointer events, mouse/pen; keyboard arrows too). Auto-rotate OFF by default.
  let dragging = false, lastX = 0, vel = 0;
  const down = (e) => { dragging = true; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); };
  const move = (e) => { if (!dragging) return; const dx = e.clientX - lastX; lastX = e.clientX; group.rotation.y += dx * 0.01; vel = dx * 0.01; };
  const up = () => { dragging = false; };
  const keyd = (e) => { if (e.key === 'ArrowLeft') group.rotation.y -= 0.1; if (e.key === 'ArrowRight') group.rotation.y += 0.1; };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('keydown', keyd);

  // Loop: paused when tab hidden or stage off-screen; 30 fps cap when saveData/battery-ish (kept simple: cap param).
  let raf = 0, onScreen = true, alive = true, lastT = 0; const minDt = 0; // set to 1000/30 to cap at 30fps
  const io = new IntersectionObserver((en) => { onScreen = en[0].isIntersecting; }); io.observe(stage);
  function frame(t) {
    if (!alive) return; raf = requestAnimationFrame(frame);
    if (document.hidden || !onScreen || t - lastT < minDt) return; lastT = t;
    if (!dragging && Math.abs(vel) > 0.0005) { group.rotation.y += vel; vel *= 0.94; }
    if (window.__showroomSpin) group.rotation.y += window.__showroomSpin; // test hook for the benchmark only
    renderer.render(scene, camera);
    if (!metrics.firstFrameAt) { metrics.firstFrameAt = performance.now(); canvas.hidden = false; stage.classList.add('is-3d'); metrics.state = 'on'; }
  }
  canvas.hidden = false; raf = requestAnimationFrame(frame);

  ctx = { dispose() {
    alive = false; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
    scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
    envTex.dispose(); pmrem.dispose(); renderer.dispose(); renderer.forceContextLoss();
  } };
  btn.hidden = true; kill.hidden = false; hint.hidden = false; statusEl.textContent = '3D on. Drag to rotate, arrow keys also work.';
  kill.focus();
}

function disable3D() {
  if (ctx) ctx.dispose(); ctx = null; metrics.state = 'poster'; metrics.firstFrameAt = 0;
  stage.classList.remove('is-3d'); canvas.hidden = true; hint.hidden = true; kill.hidden = true;
  btn.hidden = false; btn.disabled = false; btn.focus(); statusEl.textContent = '3D is off. Showing the photo.';
  try { sessionStorage.setItem('3d-off', '1'); } catch (_) {}
}

btn.addEventListener('click', enable3D);
kill.addEventListener('click', disable3D);
