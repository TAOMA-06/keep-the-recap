import { cpSync, mkdirSync } from 'node:fs';
import { extname } from 'node:path';
import { networkBundle } from './networks.mjs';
export const targets = { main: 'keep-the-recap', school: 'recap-school', press: 'recap-press' };
export const origins = (local = false) =>
  Object.fromEntries(
    Object.entries(targets).map(([key, slug], i) => [
      key,
      local
        ? 'http://127.0.0.1:' + (Number(process.env.PORT || 4173) + i)
        : process.env[key.toUpperCase() + '_ORIGIN'] || 'https://' + slug + '.taomahj.chatgpt.site',
    ]),
  );
const formats = {
  json: 'application/json',
  js: 'text/javascript',
  mjs: 'text/javascript',
  css: 'text/css',
  html: 'text/html',
  txt: 'text/plain',
  md: 'text/plain',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  woff2: 'font/woff2',
  hocon: 'text/plain',
};
export const typeOf = (path) => formats[extname(path).slice(1)] || 'application/octet-stream';
export function prepare(dir, site, urls) {
  mkdirSync(dir, { recursive: true });
  cpSync('public', dir, { recursive: true });
  // Load the optional QR encoder from this origin only when a report can be shared.
  cpSync('node_modules/uqr/dist/index.mjs', dir + '/lib/uqr.mjs');
  cpSync('node_modules/uqr/LICENSE', dir + '/lib/uqr-license.txt');
  cpSync('vendor/agentify-website/runtime', dir + '/runtime', { recursive: true });
  networkBundle(dir, site, urls);
}
