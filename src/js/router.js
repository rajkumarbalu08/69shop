// Tiny hash router: routes like '/product/:id' -> handler(params). Works with Firebase cleanUrls untouched.
const routes = [];
export const route = (pattern, handler) => {
  const keys = [];
  const rx = new RegExp('^' + pattern.replace(/:([a-z]+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '$');
  routes.push({ rx, keys, handler });
};
export const navigate = (path) => { location.hash = '#' + path; };

export function start(onChange) {
  const run = async () => {
    const [path, qs = ''] = (location.hash.slice(1) || '/').split('?');
    const query = Object.fromEntries(new URLSearchParams(qs));
    for (const r of routes) {
      const m = path.match(r.rx);
      if (m) {
        const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
        onChange(path);
        await r.handler({ params, query });
        return;
      }
    }
    onChange(path);
    await routes.find((r) => r.rx.test('/404'))?.handler({ params: {}, query: {} });
  };
  addEventListener('hashchange', run);
  run();
}
