import { build } from 'esbuild';
import { readdirSync, readFileSync, statSync, cpSync, mkdirSync, existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { gzipSync } from 'node:zlib';
import { targets, prepare, origins, typeOf } from './assets.mjs';

const savedTarget = existsSync('.openai/edition.json')
  ? JSON.parse(readFileSync('.openai/edition.json', 'utf8')).site
  : null;
const site = process.env.SITE || process.argv[2] || savedTarget || 'main';
if (!Object.hasOwn(targets, site)) throw Error('Use main, school or press');
const dir = mkdtempSync(tmpdir() + '/recap-assets-');
const config = { site, origins: origins() };
prepare(dir, site, config.origins);
const files = {};
for (const path of readdirSync(dir, { recursive: true })) {
  if (!statSync(dir + '/' + path).isFile()) continue;
  const content = readFileSync(dir + '/' + path);
  const zipped = content.length > 1500 && !/\.(webp|woff2)$/.test(path);
  files['/' + path] = [
    typeOf(path),
    (zipped ? gzipSync(content, { level: 9 }) : content).toString('base64'),
    zipped,
  ];
}
const out = process.env.OUTPUT || 'dist';
await build({
  entryPoints: ['src/worker.mjs'],
  platform: 'browser',
  target: 'es2022',
  format: 'esm',
  bundle: true,
  charset: 'utf8',
  outfile: out + '/server/index.js',
  plugins: [
    {
      name: 'embed-public-assets',
      setup(build) {
        build.onResolve({ filter: /^virtual:assets$/ }, () => ({ path: 'assets', namespace: 'recap' }));
        build.onLoad({ filter: /.*/, namespace: 'recap' }, () => ({
          contents:
            'export const config=' +
            JSON.stringify(config) +
            ';\nexport const files=' +
            JSON.stringify(files) +
            ';',
        }));
      },
    },
  ],
});
if (site !== 'main') cpSync('drizzle', out + '/drizzle', { recursive: true });
if (existsSync('.openai/hosting.json')) {
  mkdirSync(out + '/.openai', { recursive: true });
  cpSync('.openai/hosting.json', out + '/.openai/hosting.json');
}
console.log('Built', site, statSync(out + '/server/index.js').size, 'bytes.');
