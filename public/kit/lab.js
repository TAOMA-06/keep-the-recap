import { activateControls } from '../lib/startup.js';
import { probeResponsiveImage } from './placement-check.js';
import { inferPurpose } from './purpose.js';
import { icon, photo, esc, readCopy, purposeNames } from '../lib/editions.js';

const $ = (q) => document.querySelector(q);
let mode = 'legacy',
  generation = 0;
async function run() {
  const current = ++generation;
  $('#lab-state').textContent = 'Checking…';
  $('#lab-state').className = '';
  $('#check').disabled = true;
  const url = '/kit/sample/' + mode;
  $('#sample-link').href = url;
  const proof = await probeResponsiveImage({
    url,
    selector: 'picture img[data-photo]',
    expected: '/images/prints.webp',
  });
  if (generation !== current) return;
  $('#check').disabled = false;
  const unknown = proof.results.some((r) => r.status === 'unknown');
  $('#lab-state').textContent = proof.verified
    ? '2/2 match'
    : unknown
      ? 'Unverified'
      : proof.results.filter((r) => r.status === 'match').length + '/2 match';
  $('#lab-state').className = proof.verified ? 'ok' : 'missing';
  $('#examples').innerHTML = proof.results
    .map((r, i) => {
      const src = r.currentSrc?.split('/').at(-1);
      const selected = ['prints.webp', 'portrait.webp'].includes(src) ? src.split('.')[0] : null;
      return `<figure><div class="screen-label">${icon(i ? 'smartphone' : 'monitor', 17)} ${r.width} px</div>
      <div class="demo-frame">${selected ? photo(selected) : icon('image-off', 32)}</div>
      <figcaption><span class="${r.status === 'match' ? 'ok' : 'missing'}">${icon(r.status === 'match' ? 'circle-check' : 'circle-alert', 16)} ${selected ? esc(src) : 'No decoded image'}</span></figcaption></figure>`;
    })
    .join('');
  $('#sample-json').textContent = JSON.stringify(proof, null, 2);
}
document.querySelectorAll('[data-mode]').forEach(
  (el) =>
    (el.onclick = () => {
      mode = el.dataset.mode;
      document
        .querySelectorAll('[data-mode]')
        .forEach((b) => b.setAttribute('aria-pressed', String(b === el)));
      run();
    }),
);
$('#check').onclick = run;
$('#raw').onclick = () => {
  const shown = !$('#sample-json').hidden;
  $('#sample-json').hidden = shown;
  $('#raw').setAttribute('aria-expanded', String(!shown));
  $('#raw').innerHTML = icon('braces', 16) + (shown ? ' View JSON' : ' Hide JSON');
};
$('#copy-example').onclick = async (ev) => {
  const btn = ev.currentTarget;
  try {
    await navigator.clipboard.writeText($('#snippet').textContent);
    btn.textContent = 'Copied';
  } catch {
    window.getSelection().selectAllChildren($('#snippet'));
    btn.textContent = 'Code selected';
  }
  setTimeout(() => (btn.innerHTML = icon('copy', 15) + ' Copy'), 1800);
};
function classify() {
  const r = inferPurpose($('#copy-test').value.split('\n'));
  $('#meaning').innerHTML = `<strong>${purposeNames[r.purpose]}</strong> <p>${esc(r.reason)}</p>`;
}
$('#copy-test').oninput = classify;
document.querySelectorAll('[data-sample]').forEach(
  (btn) =>
    (btn.onclick = () => {
      $('#copy-test').value = Object.values(readCopy('press', btn.dataset.sample)).join('\n');
      classify();
    }),
);
classify();
activateControls();
run();
