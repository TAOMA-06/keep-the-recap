import { site, origins } from './site-config.js';
import { editions, copyOptions, readCopy, esc, icon, photo } from './lib/editions.js';
import { masthead } from './lib/templates.js';
import { inspect, verifiedEvidence, assess } from './lib/inspect.js';

export async function review({ revision, op }, id, capability) {
  if (window !== window.top || !window.opener || site === 'main') return { status: 'cancelled' };
  const e = editions[site];
  document.title = e.name + ' · Editor review';
  for (const [tag, attrs] of [
    ['meta', { name: 'viewport', content: 'width=device-width, initial-scale=1' }],
    ['link', { rel: 'stylesheet', href: '/style.css' }],
    ['link', { rel: 'icon', href: '/mark.svg' }],
  ]) {
    const node = document.createElement(tag);
    Object.assign(node, attrs);
    document.head.append(node);
  }
  document.body.className = 'editor ' + site;
  document.body.innerHTML = `<header class="row">${masthead(site)}<span class="editor-hat">${icon('user', 16)} Demo editor</span></header><main id="editor"><p role="status">Checking the published edition…</p></main>`;
  const data = await inspect(site, id);
  if (!verifiedEvidence(site, data, origins[site])) return { status: 'unknown' };
  if (data.revision !== revision) return { status: 'stale' };
  const isContext = op === 'context',
    narrow = op === 'narrow';
  const assessment = assess(data);
  if (
    !isContext &&
    (!['replace', 'narrow', 'declined'].includes(assessment.state) || narrow !== (data.wide === e.alt))
  )
    return { status: 'stale' };
  const title = isContext
    ? 'Change the wording.'
    : narrow
      ? 'Update the mobile image?'
      : 'Replace the portrait?';
  const subtitle = isContext
    ? 'Change the real text beside the image in this demo. The review will read the new wording and reassess its purpose.'
    : narrow
      ? 'The main image has changed, but this ad still uses the portrait at 600 px and below. Approve a separate change to that source.'
      : 'The attendee agreed to the event recap. This placement now invites ' +
        (data.purpose === 'enroll' ? 'applications' : 'sponsors') +
        '. Review the proposed replacement.';
  const field = narrow
    ? 'Mobile image only'
    : site === 'school'
      ? 'Course page image'
      : 'Main campaign image';
  const choose = `<label>Wording for this edition<select id="wording">${Object.entries(copyOptions)
    .map(
      ([key, c]) =>
        `<option value="${key}" ${key === data.variant ? 'selected' : ''}>${key === 'current' ? 'Original page text' : c.label}</option>`,
    )
    .join('')}</select></label>
    <div class="explain" id="example"></div>`;
  const compare = `<div class="comparison swap">
    <figure>${photo('portrait')}<figcaption>Current portrait</figcaption></figure>${icon('arrow-right', 24)}
    <figure>${photo(e.alt)}<figcaption>${e.replacement}</figcaption></figure></div>
    <div class="editor-scope"><div><small>Placement</small><strong>${e.page}</strong></div><div><small>Change requested</small><strong>${field}</strong></div></div>`;
  document.querySelector('#editor').innerHTML =
    `<div class="eyebrow"><span class="dash"></span> Publisher approval · Revision ${revision}</div>
    <h1>${title}</h1><p>${subtitle}</p>${isContext ? choose : compare}
    <div class="notice">${icon('info', 17)} <small>You’re acting as ${e.name}’s editor. This changes only this demo edition. The event recap stays untouched.</small></div>
    <p id="edit-error" role="alert"></p>
    <div class="row editor-actions"><button class="plain" data-decision="cancel">Cancel</button>
     <div class="compact">${isContext ? '' : '<button class="outline" data-decision="decline">Decline</button>'}
     <button class="primary" data-decision="${op}">${icon('check', 18)} ${isContext ? 'Publish wording' : narrow ? 'Update mobile' : 'Approve swap'}</button></div></div>`;
  const pick = document.querySelector('#wording');
  if (pick) {
    pick.onchange = () => {
      const { title, copy, cta } = readCopy(site, pick.value);
      document.querySelector('#example').innerHTML =
        `<h2>${esc(title)}</h2><p>${esc(copy)}</p><blockquote>“${esc(cta)}”</blockquote>`;
      document.querySelector('[data-decision=context]').disabled = pick.value === data.variant;
    };
    pick.onchange();
  }
  return new Promise((resolve) => {
    let pending = false;
    for (const button of document.querySelectorAll('[data-decision]')) {
      button.onclick = async () => {
        if (pending) return;
        const decision = button.dataset.decision;
        if (decision === 'cancel') {
          resolve({ status: 'cancelled' });
          return;
        }
        pending = true;
        for (const el of document.querySelectorAll('button,select')) el.disabled = true;
        button.textContent = 'Saving…';
        try {
          const response = await fetch('/decision/' + id, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              revision,
              op: decision,
              capability,
              ...(isContext ? { variant: pick.value } : {}),
            }),
          });
          if (response.status === 409) {
            resolve({ status: 'stale' });
            return;
          }
          if (!response.ok) {
            resolve({ status: 'unknown' });
            return;
          }
          const result = await response.json();
          resolve({ status: isContext ? 'context' : result.decision, revision: result.revision });
        } catch {
          resolve({ status: 'unknown' });
        }
      };
    }
  });
}
