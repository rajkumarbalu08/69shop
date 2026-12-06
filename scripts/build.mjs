// Zero-dependency build: copies src/ -> dist/ (firebase.json serves dist/),
// then writes dist/sitemap.xml from scripts/routes.json.
// Add a page by adding { "path": "/about/" } to routes.json. Optional "lastmod": "YYYY-MM-DD"
// (only if the real content date is known); otherwise the build date is used.
import { rmSync, cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(join(root, 'src'), dist, { recursive: true });

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const { siteUrl, routes } = JSON.parse(readFileSync(join(root, 'scripts', 'routes.json'), 'utf8'));
const buildDate = new Date().toISOString().slice(0, 10);
const seen = new Set();
const urls = routes.map(({ path, lastmod }) => {
  if (typeof path !== 'string' || !path.startsWith('/') || /[?#\s]/.test(path)) throw new Error(`routes.json: bad path ${JSON.stringify(path)}`);
  if (path !== '/' && !path.endsWith('/') && !/\.[a-z0-9]+$/i.test(path)) throw new Error(`routes.json: path needs trailing slash: ${path}`);
  if (seen.has(path)) throw new Error(`routes.json: duplicate path ${path}`);
  seen.add(path);
  if (lastmod !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(lastmod)) throw new Error(`routes.json: bad lastmod for ${path}`);
  return `  <url>\n    <loc>${esc(siteUrl + path)}</loc>\n    <lastmod>${lastmod || buildDate}</lastmod>\n  </url>`;
});
writeFileSync(join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);

console.log(`Built src/ -> dist/ (sitemap: ${urls.length} URL${urls.length === 1 ? '' : 's'})`);
