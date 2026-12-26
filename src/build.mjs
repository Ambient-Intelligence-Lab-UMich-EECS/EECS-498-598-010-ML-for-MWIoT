import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { basename } from 'node:path';
import { build } from 'esbuild';
import { catalog } from './module-pages.mjs';
import { pages, linkCard } from './templates.mjs';
import { buildCalendar } from './calendar.mjs';

const assets = 'docs/assets';
fs.mkdirSync(assets, { recursive: true });
fs.writeFileSync('docs/.nojekyll', '');
for (const [from, to] of Object.entries({
  'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2': 'inter.woff2',
  'node_modules/@fontsource-variable/oxanium/files/oxanium-latin-wght-normal.woff2':
    'oxanium.woff2',
  'node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2': 'mono.woff2',
  'node_modules/three/LICENSE': 'three-license.txt',
  'node_modules/@fontsource-variable/inter/LICENSE': 'inter-license.txt',
  'node_modules/@fontsource-variable/oxanium/LICENSE': 'oxanium-license.txt',
  'node_modules/@fontsource/ibm-plex-mono/LICENSE': 'ibm-plex-license.txt',

  'src/ui.js': 'ui.js',
}))
  fs.copyFileSync(from, assets + '/' + to);
fs.writeFileSync(
  assets + '/site.css',
  ['site', 'modules'].map((name) => fs.readFileSync('src/' + name + '.css', 'utf8')).join('\n'),
);
const options = {
  outdir: assets,
  format: 'esm',
  bundle: true,
  minify: true,
  target: 'es2020',
  write: false,
};
// Keep the player and its clock independent of the 3D code. Even a small
// shared runtime would otherwise load before the first frame of the film.
const [models, film] = await Promise.all([
  build({
    ...options,
    entryPoints: ['src/viewer.js', 'src/carousel.js'],
    splitting: true,
    chunkNames: 'shared-[name]',
  }),
  build({ ...options, entryPoints: ['src/film.js'], external: ['./carousel.js'] }),
]);
const outputFiles = [...models.outputFiles, ...film.outputFiles];

// Pages and the browser can cache each URL separately. Fingerprint imports
// before their parents so a changed shared chunk also refreshes both viewers
// and the film's lazy 3D fallback. Keep the public filenames stable for links.
const bundles = new Map(outputFiles.map((file) => [basename(file.path), file]));
const published = new Map();
function assetURL(name) {
  if (published.has(name)) return published.get(name);
  const path = assets + '/' + name;
  const bundle = bundles.get(name);
  if (bundle) {
    const code = bundle.text.replace(
      /(["'])\.\/([\w.-]+\.(?:js|ply))\1/g,
      (_, quote, child) => quote + './' + assetURL(child) + quote,
    );
    fs.writeFileSync(path, code);
  }
  const version = createHash('sha256').update(fs.readFileSync(path)).digest('hex').slice(0, 12);
  const url = name + '?v=' + version;
  published.set(name, url);
  return url;
}
for (const file of bundles.keys()) assetURL(file);
function versionAssets(html) {
  return html.replace(
    /"\.\.\/assets\/([\w.-]+\.(?:css|js|mp4|vtt|ply|webp|csv|json))"/g,
    (_, name) => '"../assets/' + assetURL(name) + '"',
  );
}
const years = fs
  .readdirSync('terms')
  .filter((y) => /^\d{4}$/.test(y))
  .map(Number)
  .sort((a, b) => b - a);
let latestCard = '';
for (const year of years) {
  const data = (file) =>
    JSON.parse(fs.readFileSync('terms/' + year + '/' + file + '.json', 'utf8'));
  const term = data('term'),
    events = data('schedule');
  if (term.shareImage) term.shareImage = assetURL(term.shareImage);
  const modules = catalog(data('modules'), events);
  if (year === years[0]) latestCard = linkCard(term, modules);
  const { getSections } = await import('../terms/' + year + '/content.mjs');
  if (term.year !== year) throw new Error('Check the term folder and year');
  const path = 'docs/' + year + '/';
  fs.mkdirSync(path, { recursive: true });
  for (const [name, body] of Object.entries(
    pages(term, years, events, data('readings'), getSections(term, modules), modules),
  ))
    fs.writeFileSync(path + name + '.html', versionAssets(body).replace(/[ \t]+$/gm, ''));
  fs.writeFileSync(
    path + 'schedule.ics',
    buildCalendar(
      term,
      events.filter((e) => e.number),
    ),
  );
}
fs.writeFileSync(
  'docs/index.html',
  `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>EECS 498/598-010 · University of Michigan</title>
${latestCard}
<script>location.replace('./${years[0]}/'+location.search+location.hash)</script>
<meta http-equiv="refresh" content="0;url=./${years[0]}/"></head>
<body><a href="./${years[0]}/">Winter ${years[0]} · EECS 498/598-010</a></body></html>\n`,
);
