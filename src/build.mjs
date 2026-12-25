import fs from 'node:fs';
import { build } from 'esbuild';
import { catalog } from './module-pages.mjs';
import { pages } from './templates.mjs';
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
await build({
  entryPoints: ['src/viewer.js', 'src/carousel.js', 'src/film.js'],
  outdir: assets,
  format: 'esm',
  splitting: true,
  chunkNames: 'shared-[name]',
  bundle: true,
  minify: true,
  target: 'es2020',
});
const years = fs
  .readdirSync('terms')
  .filter((y) => /^\d{4}$/.test(y))
  .map(Number)
  .sort((a, b) => b - a);
for (const year of years) {
  const data = (file) =>
    JSON.parse(fs.readFileSync('terms/' + year + '/' + file + '.json', 'utf8'));
  const term = data('term'),
    events = data('schedule');
  const modules = catalog(data('modules'), events);
  const { getSections } = await import('../terms/' + year + '/content.mjs');
  if (term.year !== year) throw new Error('Check the term folder and year');
  const path = 'docs/' + year + '/';
  fs.mkdirSync(path, { recursive: true });
  for (const [name, body] of Object.entries(
    pages(term, years, events, data('readings'), getSections(term, modules), modules),
  ))
    fs.writeFileSync(path + name + '.html', body.replace(/[ \t]+$/gm, ''));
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
<script>location.replace('./${years[0]}/'+location.search+location.hash)</script>
<meta http-equiv="refresh" content="0;url=./${years[0]}/"></head>
<body><a href="./${years[0]}/">Winter ${years[0]} · EECS 498/598-010</a></body></html>\n`,
);
