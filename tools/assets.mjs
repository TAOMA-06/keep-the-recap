import { readFileSync, cpSync, writeFileSync, mkdirSync } from 'node:fs';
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
const icons =
  'aperture school layers arrow-right arrow-left arrow-up-right arrow-down-right check check-check circle-check circle-alert circle-help circle-x circle-dashed chevron-down chevron-up chevron-right chevron-left x send settings-2 settings sliders-horizontal info lock lock-keyhole shield-check sparkles message-circle message-square messages-square plus minus dot ellipse camera images image image-off scan scan-eye scan-line scan-search focus maximize-2 minimize-2 gallery-horizontal-end layout-grid monitor smartphone monitor-check smartphone-nfc laptop tablet-smartphone panels-top-left panel-right pencil pen-line square-pen link-2 link external-link square-arrow-out-up-right play pause rotate-ccw refresh-cw download copy file-check-2 file-text file-code-2 code-2 braces terminal git-branch workflow network activity history radio globe globe-2 earth book-open book-marked book-image calendar-days clock clock-3 eye eye-off user users user-check id-card badge-check bookmark archive graduation-cap megaphone handshake palette newspaper printer stamp list-checks list-filter menu more-horizontal ban shield-alert shield alert-triangle triangle-alert mouse-pointer-click loader-circle undo-2 key-round save bot wand-sparkles text cursor-text rows-3 package-open building-2 map-pin calendar search flask-conical zoom-in crop square-dashed-mouse-pointer'.split(
    ' ',
  );
function sprite() {
  return (
    '<svg xmlns="http://www.w3.org/2000/svg">' +
    icons
      .map((name) => {
        try {
          const svg = readFileSync('node_modules/lucide-static/icons/' + name + '.svg', 'utf8');
          return `<symbol id="${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${svg.match(/<svg[^>]*>([\s\S]*?)<\/svg>/)[1]}</symbol>`;
        } catch {
          return '';
        }
      })
      .join('') +
    '</svg>'
  );
}
export function prepare(dir, site, urls) {
  mkdirSync(dir, { recursive: true });
  cpSync('public', dir, { recursive: true });
  cpSync('vendor/agentify-website/runtime', dir + '/runtime', { recursive: true });
  writeFileSync(dir + '/icons.svg', sprite());
  networkBundle(dir, site, urls);
}
