import {
  icon,
  esc,
  editions,
  photo,
  keys,
  partners,
  purposeNames,
  editionPath,
  readOnlyPath,
  link,
} from './editions.js';
import { masthead, badge, closeButton } from './templates.js';
import { assess } from './inspect.js';
import { printSummary } from './paper.js';
import { origins } from '../site-config.js';

const micro = (txt) => `<span class="eyebrow"><span class="dash"></span>${txt}</span>`;
export function modalHead(title) {
  return `<header><h2 id="modal-title">${title}</h2>${closeButton}</header>`;
}
export function permission(caseFile, sites = null) {
  return `${modalHead('Which sites may I ask?')}
   <p>Print Weekend can check its own recap. Choose who else can inspect their copy of the photo for this review.</p>
   <div class="choices">${partners.map((k) => `<label class="contact"><span>${badge(k)}</span><span><strong>${editions[k].name}</strong><small>${new URL(origins[k]).host}</small></span><input type="checkbox" id="allow-${k}" ${sites && !sites[k] ? 'disabled' : caseFile.allowed?.[k] === false ? '' : 'checked'}></label>`).join('')}</div>
   <div class="explain"><p>${icon('send', 16)} <b>Sent to each site</b></p><p>“Inspect the workshop photo at both widths.” Each site gets a different demo page ID. Your chat and photo file stay here.</p></div>
   <small>${sites && partners.some((k) => !sites[k]) ? 'Only the publisher you named is available for this check. ' : ''}This covers repeat reads until you change access, reload or restart. ${caseFile.shared ? 'This shared link gives you read-only access. The results may differ from the earlier report.' : 'Each edit needs a separate approval. You’ll play the fictional editor in a new window.'}</small>
   <div class="row"><button class="plain" data-close>Cancel</button><button class="primary" id="confirm-read">Check selected sites ${icon('arrow-right')}</button></div>`;
}

export function about() {
  return `${modalHead('How this review works')}
    <p>Play a workshop attendee who agreed to an event recap. Then step into each fictional publisher’s shoes to review the proposed changes.</p>
    <ol class="steps">
      <li><strong>Ask the sites.</strong> The event log lists all three uses as “recap.” With permission, their agents check the actual words beside the photo.</li>
      <li><strong>Keep the story.</strong> Review the two publishers’ alternatives on their own sites. Each has its own database and may decline.</li>
      <li><strong>Look twice.</strong> Open each page at 1280 and 390 CSS pixels. A saved edit can leave a second image on narrow screens.</li>
    </ol>
    <small>The demo uses fictional publishers and an AI-generated adult portrait. There’s no face search, internet-wide removal or legal determination. Results apply to these pages and widths at check time.</small>
    <div class="row">${link('/kit/', 'Try the page checker', 'text-link')}<button class="primary" data-close>Got it ${icon('check', 16)}</button></div>`;
}

export function preview(k) {
  const e = editions[k];
  return `${modalHead(e.name)}<figure class="sample">${photo('portrait')}<figcaption>Original placement · Saved preview</figcaption></figure>
    <div><h3>${e.title}</h3><p>${e.copy}</p></div>
    <blockquote>“${e.cta}”</blockquote>
    <div class="row"><small>Filed as an event recap</small><button class="primary" data-act="begin">Check live uses ${icon('arrow-right')}</button></div>`;
}

const labels = {
  keep: ['Keep', 'check'],
  done: ['Replaced', 'check-check'],
  replace: ['Replace', 'arrow-right'],
  narrow: ['Mobile missed', 'circle-alert'],
  declined: ['Declined', 'circle-alert'],
  unknown: ['Unverified', 'circle-help'],
};
export const marked = (state, label) =>
  `<span class="status ${state}">${icon(labels[state][1], 14)}${label || labels[state][0]}</span>`;
const who = (k) =>
  `<div class="site-head">${masthead(k)}<button class="square" data-detail="${k}" aria-label="Details for ${editions[k].name}">${icon('info', 17)}</button></div>`;
export function publicationURL(k, record) {
  return origins[k] + editionPath(k === 'main' ? null : record.ids[k]);
}
export function reviewButton(k, state, data) {
  const retry = state === 'declined',
    fix = state === 'narrow' || (retry && data?.wide !== 'portrait');
  const cta = fix ? 'Fix mobile image' : retry ? 'Request again' : 'Review edit';
  return `<button data-edit="${k}" class="primary ${fix ? 'attention' : ''}" aria-label="${cta} at ${editions[k].name}">${cta} ${icon('arrow-up-right', 17)}</button>`;
}
export function useCard(k, record, results, choice) {
  const e = editions[k],
    d = results[k],
    { state, good } = assess(d);
  const waiting = k !== 'main' && !record.allowed?.[k];
  if (!d?.verified)
    return `<article class="use ${k}">${who(k)}<div class="card-empty">
    ${icon(waiting ? 'lock-keyhole' : 'circle-alert', 28)}<h3>${waiting ? 'Not contacted' : 'Check unavailable'}</h3>
    <p>${waiting ? 'You haven’t shared this request with ' + e.name + '.' : 'Couldn’t read both versions of this page. Its status stays open.'}</p></div>
    <button class="outline" data-act="${waiting ? 'access' : 'recheck'}">${waiting ? 'Change access' : 'Check again'} ${icon(waiting ? 'sliders-horizontal' : 'refresh-cw', 16)}</button>
    </article>`;
  const page = publicationURL(k, record);
  const mobile = choice === 'narrow';
  const image = d[mobile ? 'narrow' : 'wide'];
  const goodFor = good?.[mobile ? 1 : 0];
  const uncertain = d.purpose === 'unsure';
  const editable = !record.shared && k !== 'main';
  return `<article class="use ${k} ${state}" data-card="${k}">${who(k)}
    <div class="observed ${mobile ? 'narrow' : ''}">${photo(image)}
      <button class="view-label" data-proof="${k}">${icon(mobile ? 'smartphone' : 'monitor', 15)} ${mobile ? '390' : '1280'} px ${icon('maximize-2', 13)}</button>
    </div>
    <div class="finding"><h3>${purposeNames[d.purpose]}</h3>${marked(state, uncertain ? 'Ask editor' : null)}</div>
    <button class="quote" data-detail="${k}">“${esc(d.quote)}”</button>
    <div class="checks" aria-label="Inspect screen sizes">${['wide', 'narrow']
      .map(
        (
          width,
          i,
        ) => `<button data-width="${width}" data-for="${k}" aria-pressed="${choice === width}" class="${good?.[i] ? 'passed' : 'pending'}">
      ${icon(i ? 'smartphone' : 'monitor', 16)} ${i ? 'Mobile' : 'Desktop'} ${icon(good?.[i] ? 'circle-check' : uncertain ? 'circle-help' : 'circle-alert', 15)}
    </button>`,
      )
      .join('')}</div>
    <p class="explanation">${uncertain ? 'Mixed or unclear use. No automatic proposal.' : state === 'declined' ? 'The publisher declined. This use is still open.' : state === 'keep' ? 'The original portrait stays in this story.' : state === 'done' ? 'Both sizes now show ' + e.replacement.toLowerCase() + '.' : state === 'narrow' ? 'The portrait still loads at 390 px.' : state === 'replace' ? 'Suggested swap · ' + e.replacement : goodFor ? 'One size matches.' : 'Check with the publisher.'}</p>
    ${editable && ['replace', 'narrow', 'declined'].includes(state) ? reviewButton(k, state, d) : state === 'unknown' && editable ? `<button class="outline" data-context="${k}">Review wording ${icon('arrow-up-right')}</button>` : link(page, 'Open published page', 'outline')}
    <div class="lower-actions">${!editable || ['keep', 'done'].includes(state) ? `<button class="text-link" data-proof="${k}">View checks ${icon('scan-eye', 15)}</button>` : link(page, 'Live page', 'text-link')} ${!editable ? `<span class="read-only">${icon('lock', 13)} Read only</span>` : `<button class="text-link" data-context="${k}">Change wording ${icon('square-pen', 14)}</button>`}</div>
  </article>`;
}

export function reportFor(record, results, events) {
  const placements = keys.map((k) => {
    const ev = results[k];
    const status = assess(ev);
    return {
      publisher: editions[k].name,
      page: ev?.verified ? publicationURL(k, record) : null,
      access: k === 'main' ? 'local' : record.allowed?.[k] ? 'allowed' : 'withheld',
      state: status.state,
      matchedWidths: status.points,
      expected: status.desired || null,
      ...(ev?.verified
        ? {
            revision: ev.revision,
            checkedAt: ev.checkedAt,
            editor: ev.decision,
            words: ev.lines,
            reason: ev.reason,
            quote: ev.quote,
            purpose: ev.purpose,
            observations: ev.observations.map((o, i) => ({ ...o, match: status.good?.[i] ?? null })),
          }
        : {}),
    };
  });
  const points = placements.reduce((n, r) => n + r.matchedWidths, 0);
  const sharedPath = placements.every((item) => item.page && item.access !== 'withheld')
    ? readOnlyPath(record.ids)
    : null;
  return {
    version: 1,
    ...(sharedPath ? { recheck: origins.main + sharedPath } : {}),
    project: 'Keep the Recap',
    choice: 'Keep the portrait for the event recap. Replace it for enrollment and sponsorship.',
    limits:
      'Three fictional pages. Same-origin browser checks of currentSrc and decoded dimensions at two CSS widths. No conclusion about other URLs, widths or copies.',
    points,
    complete: points === 6,
    placements,
    activity: events,
  };
}
export function board(record, results, choice, events) {
  const r = reportFor(record, results, events),
    remaining = r.placements.filter((row) => row.matchedWidths < 2).length;
  const gap = r.placements.some((p) => p.state === 'narrow'),
    all = r.complete;
  const pending = r.placements.filter((row) => row.state === 'replace').length;
  const missing = r.placements.some((p) => !p.page);
  const header = missing
    ? 'Some uses are still open.'
    : all
      ? 'The story stays.'
      : gap
        ? 'The phone tells a different story.'
        : pending === 2
          ? 'One to keep. Two to change.'
          : pending
            ? 'One proposal to review.'
            : 'This review is still open.';
  const sub = missing
    ? 'Only verified pages count. Check access or try again for the missing views.'
    : all
      ? 'Every checked version matches your choice.'
      : gap
        ? 'Inkline saved the main image. Its separate mobile source still loads the portrait.'
        : pending === 2
          ? 'All three were filed as recaps. Today’s page text tells us how each photo is used.'
          : pending
            ? 'Review the remaining proposal with its publisher.'
            : 'Review uses that were declined or need more context.';
  return `<div class="wrap board">
    <div class="case-nav"><button data-act="home" class="plain">${icon('arrow-left', 17)} Photo brief</button><div class="compact">
      <button class="plain" data-act="log">${icon('activity', 16)} Activity</button>
      <button class="plain" data-act="access">${icon('sliders-horizontal', 16)} Access</button>
      ${record.shared ? '<a class="plain" href="/">Try demo</a>' : `<button class="plain" data-act="reset">${icon('rotate-ccw', 16)} Restart</button>`}</div></div>
    <header class="review-heading">
      <div>${micro(record.shared ? 'Shared review · Read only' : 'Print Weekend / PW_024')}<h1>${header}</h1><p>${sub}</p>
      ${gap ? `<button class="text-link mobile-evidence" data-detail="press">${icon('scan-eye', 17)} Compare the two images ${icon('arrow-right', 15)}</button>` : ''}</div>
      <button data-act="report" class="meter ${all ? 'complete' : ''}" aria-label="${r.points} of 6 checks match, view report">
         <span><b>${r.points}<i>/6</i></b> <span>views match</span></span>
         <span class="meter-bars">${keys.map((k) => [0, 1].map((i) => `<i class="${assess(results[k]).good?.[i] ? 'yes' : ''}"></i>`).join('')).join('')}</span>
      </button>
    </header>
    <section class="grid-three" aria-label="Photo placements">${keys.map((k) => useCard(k, record, results, choice[k])).join('')}</section>
    <div class="case-bottom"><span>${icon('scan-eye', 17)} ${record.shared ? 'Live results for the selected sites. This view cannot edit a publication.' : all ? 'Verified on three pages at 1280 and 390 CSS pixels.' : remaining + ' ' + (remaining === 1 ? 'publication needs' : 'publications need') + ' attention. You play the editors in this demo.'}</span>
      <div class="compact"><button class="outline" data-act="recheck">${icon('refresh-cw', 16)} Recheck all</button><button class="${all ? 'primary' : 'outline'}" data-act="report">${icon('file-check-2', 16)} View report</button></div>
    </div>
  </div>`;
}
export function proof(k, data, record) {
  const e = editions[k],
    { state, good } = assess(data);
  if (!data?.verified)
    return modalHead(e.name) + '<p>This publisher has not returned a verified read.</p>';
  return `${modalHead(e.name)}<div class="compact">${marked(state)} <small>Revision ${data.revision} · ${esc(new Date(data.checkedAt).toLocaleTimeString('en-US'))}</small></div>
   <div class="comparison">${['wide', 'narrow']
     .map(
       (v, i) => `<figure class="${v}"><div>${photo(data[v])}</div><figcaption>
     <span>${icon(i ? 'smartphone' : 'monitor', 16)} ${data.observations[i].width} px</span>
     <span class="${good?.[i] ? 'ok' : 'missing'}">${icon(good?.[i] ? 'circle-check' : 'circle-alert', 16)} ${data[v]}.webp</span></figcaption></figure>`,
     )
     .join('')}</div>
   <div class="explain"><strong>${esc(data.lines[0])}</strong><p>${esc(data.lines[1])}</p><blockquote>“${esc(data.quote)}”</blockquote></div>
   <p>${esc(data.reason)} ${state === 'narrow' ? 'The browser selects a separate source at 600 px and below. The main image edit did not change that source.' : ''}</p>
   <small>Reopened in two browser frames on the publisher’s site. Each image loaded and decoded. These previews show the selected files, not screenshots.</small>
   <div class="row">${link(publicationURL(k, record), 'Open page', 'text-link')}${!record.shared && ['replace', 'narrow', 'declined'].includes(state) ? reviewButton(k, state, data) : '<button class="primary" data-close>Done</button>'}</div>`;
}
export function reportHTML(report) {
  return `${printSummary(report)}${modalHead('Photo use report')}<div class="explain"><h3>${report.points}/6 views match</h3><p>${report.choice}</p></div>
    <div class="report-table">${report.placements.map((d, i) => `<div class="row"><div class="compact">${badge(keys[i])}<div><strong>${d.publisher}</strong><small>${d.page ? esc(purposeNames[d.purpose]) : d.access === 'withheld' ? 'Access withheld' : 'Could not verify'} · ${d.matchedWidths}/2</small></div></div>${marked(d.state)}</div>`).join('')}</div>
    <small>Checked at 1280 and 390 px on the listed demo pages. Results apply only to the files, sizes and times in this review.</small>
    ${
      report.recheck
        ? `<section class="share-box">
      <div id="scan-panel" hidden></div>
      <div class="row"><a class="text-link" id="shared-review" target="_blank" rel="noreferrer" href="${esc(report.recheck)}">${icon('link-2', 17)} Read-only link ${icon('arrow-up-right', 15)}</a>
        <div class="compact"><button class="outline" hidden data-act="scan" aria-controls="scan-panel" aria-expanded="false">QR code</button>
        <button class="outline" data-act="copy-link">${icon('copy', 15)} Copy link</button></div></div>
      <input id="copy-fallback" readonly hidden aria-label="Read-only link to copy">
      <small>Anyone with this link can recheck the pages. Chat and editing access stay private.</small>
    </section>`
        : ''
    }
    <div class="row report-actions"><button class="plain" data-act="log">${icon('activity', 16)} Activity</button><button class="plain" data-act="print" aria-label="Print report or save PDF">${icon('printer', 17)} Print</button><button class="primary" data-act="download">${icon('download', 17)} Download JSON</button></div>`;
}
