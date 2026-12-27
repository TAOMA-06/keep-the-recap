import { esc, purposeNames } from './editions.js';

// Render only the public observation fields. A printout deliberately contains
// no photograph, activity stream, model conversation or editing capability.
function guidance(row) {
  if (row.access === 'withheld') return 'Access withheld. Include this publisher only with permission.';
  if (!row.page) return 'No reliable reading. Check the page again before closing the review.';
  switch (row.state) {
    case 'keep':
      return 'Keep the original portrait in this recap.';
    case 'done':
      return 'Both widths use the approved alternative.';
    case 'narrow':
      return 'Replace the narrow image source, then check this page again.';
    case 'replace':
      return 'Ask this publisher to review the proposed replacement.';
    case 'declined':
      return 'The publisher declined. Follow up with the editor before closing.';
    default:
      return 'Ask the editor how this photo is being used.';
  }
}
function heading(report) {
  if (report.complete) return 'All six views match.';
  if (report.placements.some((d) => !d.page)) return 'Some pages still need a check.';
  if (report.placements.some((d) => d.state === 'narrow')) return 'The mobile portrait is still live.';
  if (report.placements.some((d) => d.state === 'declined')) return 'An editor declined a change.';
  return 'Some uses still need review.';
}
function observation(reading) {
  if (!reading) return '<span class="paper-empty">No reading</span>';
  const file = new URL(reading.currentSrc).pathname.split('/').at(-1);
  const verdict = reading.match === null ? 'Needs context' : reading.match ? 'Match' : 'Different';
  return `<b class="${reading.match ? 'paper-ok' : 'paper-open'}">${verdict}</b><code>${esc(file)}</code>`;
}
function placement(row) {
  const title = row.page
    ? `<a rel="noreferrer" href="${esc(row.page)}">${esc(row.publisher)}</a>`
    : esc(row.publisher);
  const detail = row.page
    ? `<span>${esc(purposeNames[row.purpose])} · “${esc(row.quote)}”</span>`
    : '<span>No verified page</span>';
  const details = row.page
    ? `<small>${esc(new Date(row.checkedAt).toISOString().slice(0, 19).replace('T', ' '))} UTC · Revision ${row.revision}${row.expected ? ' · Expected ' + esc(row.expected) + '.webp' : ''}</small>`
    : '';
  return `<tbody>
    <tr><th scope="row">${title}${detail}</th>
      <td>${observation(row.observations?.[0])}</td>
      <td>${observation(row.observations?.[1])}</td></tr>
    <tr><td colspan="3">${guidance(row)}${details}</td></tr>
  </tbody>`;
}
// Only the already visible public link goes into the QR symbol. If the
// optional local encoder cannot load, printing the text link still works.
export async function addReviewCode(dialog) {
  const slot = dialog.querySelector('.paper-code');
  const url = dialog.querySelector('#shared-review')?.href;
  if (!slot || !url) return;
  try {
    const { renderSVG } = await import('./uqr.mjs');
    if (!slot.isConnected) return;
    slot.innerHTML = renderSVG(url, { border: 4, ecc: 'M', pixelSize: 1 });
    const svg = slot.firstElementChild.cloneNode(true);
    svg.setAttribute('aria-hidden', 'true');
    dialog.querySelector('#scan-panel').append(svg);
    dialog.querySelector('[data-act=scan]').hidden = false;
  } catch {
    slot.remove();
  }
}

export function printSummary(report) {
  const followUp = report.recheck
    ? `<div><h3>Recheck the live pages</h3>
       <p>This read-only link reruns the check with the reader’s permission. Results can change.</p>
       <a rel="noreferrer" class="paper-link" href="${esc(report.recheck)}">${esc(report.recheck).replace('/review/', '/review/<wbr>')}</a></div><span class="paper-code" aria-hidden="true"></span>`
    : `<h3>Partial review</h3>
       <p>A shared link is available only after all three publishers return readings.</p>`;
  return `<article class="paper-review" hidden aria-label="Photo use report">
     <div class="paper-top"><strong>Keep the Recap</strong><span>Print Weekend &nbsp; / &nbsp; Photo use report</span></div>
     <div class="paper-intro">
       <div><h2>${heading(report)}</h2><p>${esc(report.choice)}</p></div>
       <div class="paper-score"><strong>${report.points} / 6</strong><span>Views match</span></div>
     </div>
     <table aria-label="Published image files at each width">
       <thead><tr><th scope="col">Publisher and use</th><th scope="col">Desktop · 1280 px</th><th scope="col">Mobile · 390 px</th></tr></thead>
       ${report.placements.map(placement).join('')}
     </table>
     <div class="paper-follow">${followUp}</div>
     <p class="paper-note">Fictional demonstration. This snapshot compares the image files selected by the browser on these pages at the listed times and widths. It cannot establish legal permission or deletion elsewhere.</p>
   </article>`;
}
