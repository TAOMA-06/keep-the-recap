import { site, origins } from './site-config.js';
import {
  editions,
  partners,
  keys,
  publicId,
  readOnlyIds,
  requestText,
  purposeNames,
  esc,
  icon,
} from './lib/editions.js';
import { requestedScope } from './lib/scope.js';
import { intro, badge } from './lib/templates.js';
import {
  board,
  permission,
  about,
  preview,
  proof,
  modalHead,
  reportFor,
  reportHTML,
} from './lib/review.js?v=6';
import { verifiedEvidence, assess } from './lib/inspect.js';
import { addReviewCode } from './lib/paper.js';
import { activateControls } from './lib/startup.js';
import { ActionBridgeClient, setActionWindowPrompt } from './runtime/action-transport.js';

const $ = (q) => document.querySelector(q);
const main = site === 'main';
const content = $('#content'),
  dialog = $('#modal'),
  chat = $('#assistant'),
  models = $('#models');
let record = { allowed: null, ids: {}, secrets: {} },
  evidence = {},
  events = [],
  active = false,
  busy = false,
  custom = null,
  timeout;
const widths = { main: 'wide', school: 'wide', press: 'wide' };
const allowed = (k) => k === site || !!record.allowed?.[k];
const usedQuestion = 'Check the photo on all three sites.';
let guidedEngine;
const recordKey = 'print-weekend-sandbox-v1';
async function initCase(reset = false) {
  const idsFromLink = main && readOnlyIds(location.pathname);
  if (idsFromLink) {
    record = { allowed: null, ids: idsFromLink, shared: true };
    return;
  }
  let secrets = null;
  try {
    if (!reset) secrets = JSON.parse(sessionStorage.getItem(recordKey));
  } catch {}
  if (!partners.every((k) => typeof secrets?.[k] === 'string' && /^[a-f0-9-]{36}$/.test(secrets[k]))) {
    secrets = Object.fromEntries(partners.map((k) => [k, crypto.randomUUID()]));
    try {
      sessionStorage.setItem(recordKey, JSON.stringify(secrets));
    } catch {}
  }
  const ids = {};
  for (const k of partners) ids[k] = await publicId(secrets[k]);
  record = { ids, secrets, allowed: null };
}
const ready = main ? initCase() : Promise.resolve();
function log(label, description = '') {
  if (events.length >= 150) events.shift();
  events.push({ time: new Date().toISOString(), label, description });
}
function toast(message) {
  clearTimeout(timeout);
  $('#toast').textContent = message;
  $('#toast').classList.add('visible');
  timeout = setTimeout(() => $('#toast').classList.remove('visible'), 4800);
}
function modal(html, cls = '') {
  dialog.className = cls;
  dialog.innerHTML = '<div class="dialog-content">' + html + '</div>';
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function askAccess(sites = null) {
  return new Promise((resolve) => {
    modal(permission(record, sites));
    let confirmed = false;
    dialog.addEventListener('close', () => resolve(confirmed), { once: true });
    $('#confirm-read').onclick = () => {
      guidedEngine = null;
      record.allowed = Object.fromEntries(partners.map((k) => [k, $('#allow-' + k).checked]));
      for (const k of partners) {
        if (!allowed(k)) delete evidence[k];
        log(
          editions[k].name,
          allowed(k) ? 'Permission to read this review.' : 'Permission withheld. No read will be sent.',
        );
      }
      confirmed = true;
      dialog.close();
    };
  });
}

function refresh() {
  if (!active || !main) return;
  content.innerHTML = board(record, evidence, widths, events);
}
function activity() {
  return `${modalHead('Review activity')}<p>Each guided check runs the websites’ published agent networks in this browser. Only a publisher can save an edit.</p>
  <ol class="timeline">${
    events
      .slice()
      .reverse()
      .map(
        (e) =>
          `<li><time>${new Date(e.time).toLocaleTimeString('en-GB')}</time><div><b>${esc(e.label)}</b><small>${esc(e.description)}</small></div></li>`,
      )
      .join('') || '<li>Nothing checked yet.</li>'
  }</ol>
  <div class="row"><a class="text-link" target="_blank" rel="noreferrer" href="/agent-manifest.json">View manifest ${icon('arrow-up-right', 16)}</a><button class="outline" data-act="report">View report</button></div>`;
}

function progress(k, status) {
  const row = $('[data-progress="' + k + '"]');
  if (row) row.textContent = status;
}
function loading(label, details, read = false) {
  modal(
    `<div class="progress-view"><img src="/mark.svg" width="48" height="48" alt=""><h2 id="modal-title">${esc(label)}</h2><p role="status">${esc(details)}</p>${read ? `<div class="progress-list">${keys.map((k) => `<div><span class="compact">${badge(k)}${editions[k].name}</span><small data-progress="${k}">${allowed(k) ? 'Queued' : 'Not contacted'}</small></div>`).join('')}</div>` : ''}<button class="plain" data-close>Close this message</button></div>`,
    'busy',
  );
}

async function run(question, withKey = false) {
  // The permission dialog can open while the agent runtime is still loading.
  const { Engine } = await import('./runtime/engine.js');
  const reusable = main && !withKey;
  const engine =
    (reusable && guidedEngine) ||
    new Engine({ originUrl: location.origin, ...(withKey && custom ? custom : {}) });
  // Reuse published definitions, never a previous read or inherited consent.
  engine.resetHistory();
  engine.consent.clear();
  const contacted = new Set();
  const inspected = new Set();
  const withheld = new Set();
  const notes = [];
  const { sites, choose } = requestedScope(question);
  let accessDecision;
  engine.onConsent = async (info) => {
    const k = partners.find((k) => new URL(origins[k]).host === info.peerOrigin);
    if (!main || !k || info.kind !== 'network' || contacted.has(k)) return 'decline';
    if (choose || (sites && !sites[k])) {
      log(editions[k].name, 'Outside the requested sites. No read sent.');
      return 'decline';
    }
    if (info.requestText.trim() !== requestText) {
      withheld.add(k);
      log(editions[k].name, 'Blocked a different question. Only the approved wording may be sent.');
      return 'decline';
    }
    if (!record.allowed) {
      accessDecision ||= askAccess(sites);
      const ok = await accessDecision;
      if (!ok) record.allowed = { school: false, press: false };
    }
    if (!allowed(k)) return 'decline';
    contacted.add(k);
    progress(k, 'Connecting');
    log('Reading ' + editions[k].name, 'Allowed a fixed question and this publisher’s case ID.');
    return 'allow';
  };
  engine.onActionConfirm = async () => false;
  const trace = ({ detail: e }) => {
    if (e.phase === 'start' && e.kind === 'remote_call')
      log('Partner network · ' + e.network, 'From ' + e.peerOrigin + ' · running in this browser.');
    if (e.phase === 'start' && e.kind === 'tool' && e.tool === 'website_inspect_placement') {
      const k = keys.find((k) => new URL(origins[k]).host === e.origin);
      if (k) {
        inspected.add(k);
        progress(k, 'Checking both sizes');
      }
    }
    if (e.phase === 'end' && e.kind === 'tool' && e.tool === 'website_inspect_placement') {
      const k = keys.find((k) => new URL(origins[k]).host === e.origin);
      if (k) progress(k, e.status === 'error' ? 'Unavailable' : 'Read returned');
    }
    if (e.phase === 'end' && e.status === 'error') notes.push(e.kind);
  };
  engine.trace.addEventListener('event', trace);
  const ids = main
    ? Object.fromEntries(
        partners.filter((k) => !sites || sites[k]).map((k) => [k + '_case', record.ids[k]]),
      )
    : {};
  try {
    if (!engine.top) await engine.loadTop();
    const result = await engine.runTurn(question, { slyData: ids });
    const fresh = {};
    for (const k of main ? keys : [site]) {
      const data = result.slyData?.[k + '_evidence'];
      if (k !== site && !contacted.has(k)) continue;
      if (verifiedEvidence(k, data, origins[k])) {
        fresh[k] = data;
        log(
          editions[k].name + ' · revision ' + data.revision,
          `1280 px — ${data.wide}.webp · 390 px — ${data.narrow}.webp`,
        );
      } else if ((inspected.has(k) || contacted.has(k)) && allowed(k)) {
        log(editions[k].name, 'Unverified. No usable pair of observations was returned.');
      }
    }
    if (notes.length)
      log('Check incomplete', 'A runtime operation could not finish. Missing evidence remains open.');
    if (reusable) guidedEngine = notes.length ? null : engine;
    return {
      fresh,
      text: result.text || 'No response was returned.',
      attempts: new Set([...inspected, ...contacted, ...withheld]),
      withheld: [...withheld].filter((k) => !contacted.has(k)),
    };
  } finally {
    engine.trace.removeEventListener('event', trace);
    engine.resetHistory();
    engine.trace.events.length = 0;
    engine.trace.spans.clear();
  }
}
async function check({ access = false, after = '', move = true } = {}) {
  if (!main || busy) return;
  busy = true;
  await ready;
  try {
    if (access || !record.allowed) {
      const ok = await askAccess();
      if (!ok) return;
    }
    if (move) window.scrollTo(0, 0);
    active = true;
    evidence = {};
    loading('Checking live pages', 'Reading the words and the image selected at 1280 and 390 px.', true);
    const { fresh } = await run(usedQuestion);
    evidence = fresh;
    for (const k of keys) widths[k] = assess(evidence[k]).state === 'narrow' ? 'narrow' : 'wide';
    log(
      'Review checked',
      reportFor(record, evidence, events).points + ' of 6 views matched the requested use.',
    );
    if (after) toast(after);
  } catch {
    evidence = {};
    log('Review interrupted', 'No new evidence accepted.');
    toast('Couldn’t finish the check. Try again when the sites are available.');
  } finally {
    if (dialog.open && dialog.classList.contains('busy')) dialog.close();
    refresh();
    busy = false;
  }
}
setActionWindowPrompt(({ url }) => {
  if (!partners.some((k) => allowed(k) && url === origins[k] + '/bridge/action-bridge.html'))
    throw Error('No approved publisher window.');
  const popup = window.open(url, '_blank', 'popup,width=730,height=830');
  if (!popup) throw Error('blocked');
  return popup;
});

async function edit(k, context = false) {
  if (!main || record.shared || busy || !partners.includes(k) || !allowed(k) || !evidence[k]?.verified)
    return;
  if (dialog.open) dialog.close();
  const observed = evidence[k],
    op = context ? 'context' : observed.wide === 'portrait' ? 'replace' : 'narrow';
  const e = editions[k];
  const remote = new ActionBridgeClient(origins[k] + '/bridge/action-bridge.html', e.name);
  busy = true;
  let next = '',
    recheck = false;
  try {
    const connection = remote.connect(true);
    loading(
      'Waiting for ' + e.name,
      'Review this change in the publisher window. You can approve, decline or cancel.',
    );
    const cancel = () => remote.dispose();
    $('#modal [data-close]').textContent = 'Cancel review';
    $('#modal [data-close]').onclick = cancel;
    dialog.oncancel = cancel;
    await connection;
    const outcome = await remote.request('execute', {
      name: 'review_change',
      requestId: crypto.randomUUID(),
      args: { revision: observed.revision, op },
      slyData: { editor_capability: record.secrets[k] },
    });
    const messages = {
      saved: e.name + ' saved the image. Pages checked again.',
      declined: e.name + ' declined the change. The use stays open.',
      context: 'Wording saved. Purpose reassessed.',
      stale: 'The page changed. Review the new version.',
      cancelled: 'Review cancelled. Nothing changed.',
      unknown: 'No confirmation received. Check the latest version.',
    };
    next = messages[outcome?.status] || messages.unknown;
    recheck = outcome?.status !== 'cancelled';
    log(
      e.name + ' · editor',
      {
        saved: 'Saved',
        declined: 'Declined',
        context: 'Wording changed',
        cancelled: 'Cancelled',
        stale: 'Version conflict',
      }[outcome?.status] || 'Change unconfirmed',
    );
  } catch (e) {
    const blocked = e.message === 'blocked';
    next = blocked
      ? 'Allow pop-ups for this page to review edits.'
      : 'The editor window closed or could not connect. Rechecked the page.';
    recheck = !blocked;
    log('Editor unavailable', blocked ? 'Window blocked.' : 'No confirmed result.');
  } finally {
    dialog.oncancel = null;
    remote.dispose();
    busy = false;
    if (dialog.open && dialog.classList.contains('busy')) dialog.close();
  }
  if (recheck) await check({ after: next, move: false });
  else toast(next);
}

function openChat() {
  if (!chat.open) chat.showModal();
  $('#question').focus();
}
function message(text, role = 'assistant') {
  const node = document.createElement('div');
  node.className = 'bubble ' + role;
  node.textContent = text;
  $('.messages').append(node);
  node.scrollIntoView({ block: 'nearest' });
  return node;
}
async function ask(question) {
  if (!question.trim() || busy) return;
  busy = true;
  await ready;
  $('#ask button').disabled = true;
  $('.suggestions').hidden = true;
  $('#question').value = '';
  message(question, 'person');
  const response = message('Checking…');
  try {
    if (main && requestedScope(question).choose) {
      // Complex exclusions are a poor fit for a keyword planner. Pause the
      // previous grants and offer an explicit selection before any new call.
      record.allowed = { school: false, press: false };
      for (const k of partners) delete evidence[k];
      guidedEngine = null;
      log('Partner access paused', 'Choose which publishers can receive another read.');
      refresh();
      response.textContent =
        'I paused both publishers. No request was sent for this message. Choose the sites you want to include in a guided check.';
      const select = document.createElement('button');
      select.className = 'outline';
      select.textContent = 'Choose sites';
      select.onclick = () => {
        chat.close();
        check({ access: true });
      };
      $('.messages').append(select);
      return;
    }
    const userRouter = custom;
    const { text, fresh, attempts, withheld } = await run(question, true);
    if (userRouter) {
      // Model output is untrusted prose. Keep publisher evidence separate and
      // never promote a generated completion to an approval or a verified read.
      const lines = Object.values(fresh).map(
        (d) =>
          `<li><strong>${editions[d.site].name} · ${purposeNames[d.purpose]}</strong><br>“${esc(d.quote)}”<br><small>1280 px · ${d.wide}.webp<br>390 px · ${d.narrow}.webp</small></li>`,
      );
      response.classList.add('verified-answer');
      response.innerHTML = `<b>${lines.length ? 'Read from the pages' : 'No image checks returned'}</b>${lines.length ? '<ul>' + lines.join('') + '</ul>' : ''}${withheld.map((k) => `<p>${editions[k].name} was not contacted. The model tried to send different wording.</p>`).join('')}<details ${attempts.size ? '' : 'open'}><summary>Model interpretation</summary><div>${esc(text)}</div></details>`;
      if (main && (withheld.length || Object.keys(fresh).length < attempts.size)) {
        const retry = document.createElement('button');
        retry.textContent = 'Run a guided check';
        retry.className = 'outline';
        retry.onclick = () => {
          chat.close();
          check({ access: true });
        };
        response.append(retry);
      }
    } else response.textContent = text;
    if (main && (attempts.size || Object.keys(fresh).length)) {
      for (const k of attempts) delete evidence[k];
      Object.assign(evidence, fresh);
      const view = document.createElement('button');
      view.className = 'outline';
      view.textContent = 'View photo checks';
      view.onclick = () => {
        active = true;
        refresh();
        chat.close();
        window.scrollTo(0, 0);
      };
      $('.messages').append(view);
      refresh();
    }
  } catch {
    response.textContent = custom
      ? 'The selected provider could not finish. Check the router, model, key and browser access, or switch to guided mode.'
      : 'The guide could not finish this check. The page may be offline. Please try again.';
  } finally {
    $('#ask button').disabled = false;
    busy = false;
    $('.messages').scrollTop = $('.messages').scrollHeight;
  }
}

function setModel(input) {
  custom = input;
  $('#api-key').value = '';
  $('#model-name').textContent = custom
    ? custom.modelOverride + ' · ' + new URL(custom.routerOverride).host
    : 'Guided mode · no key';
  $('#privacy-label').textContent = custom
    ? 'This conversation goes to your chosen provider. Check reported changes against the page.'
    : 'A rules-based guide with on-site text analysis. Use only demo data.';
  models.close();
  openChat();
}
$('#choose-model').onsubmit = (event) => {
  event.preventDefault();
  try {
    const url = new URL($('#router').value.trim());
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (
      (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
      url.search ||
      url.hash ||
      url.username ||
      url.password ||
      Object.values(origins).includes(url.origin) ||
      url.origin === location.origin
    )
      throw Error();
    const model = $('#model').value.trim(),
      key = $('#api-key').value.trim();
    if (!model || !key) throw Error();
    setModel({ byokKey: key, routerOverride: url.href.replace(/\/+$/, ''), modelOverride: model });
  } catch {
    $('#key-error').textContent =
      'Choose a trusted HTTPS provider outside the demo sites, a model and a key.';
  }
};
$('#ask').onsubmit = (e) => {
  e.preventDefault();
  ask($('#question').value.trim());
};
$('#question').onkeydown = (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    $('#ask').requestSubmit();
  }
};
models.addEventListener('close', () => {
  $('#api-key').value = '';
  $('#key-error').textContent = '';
});
for (const d of document.querySelectorAll('dialog'))
  d.addEventListener('click', (e) => {
    if (e.target === d && !d.classList.contains('busy')) d.close();
  });
function download() {
  const data = JSON.stringify(reportFor(record, evidence, events), null, 2);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  a.download = 'print-weekend-review.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function home() {
  active = false;
  content.innerHTML = intro(record.shared);
  window.scrollTo(0, 0);
  if (Object.keys(evidence).length) {
    const btn = $('[data-act="begin"]');
    btn.innerHTML = 'Resume review ' + icon('arrow-right', 20);
    btn.dataset.act = 'resume';
  }
}
document.addEventListener('click', async (event) => {
  const b = event.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (b.hasAttribute('data-close')) {
    b.closest('dialog')?.close();
    return;
  }
  if (d.query) {
    ask(d.query);
    return;
  }
  if (d.act === 'settings') {
    if (busy) return;
    models.showModal();
    return;
  }
  if (d.act === 'default-model') {
    setModel(null);
    return;
  }
  if (d.act === 'chat') {
    openChat();
    return;
  }
  if (!main || busy) return;
  if (d.preview) {
    modal(preview(d.preview));
    return;
  }
  if (d.proof || d.detail) {
    const k = d.proof || d.detail;
    modal(proof(k, evidence[k], record), 'proof');
    return;
  }
  if (d.width) {
    widths[d.for] = d.width;
    refresh();
    $('[data-for="' + d.for + '"][data-width="' + d.width + '"]')?.focus({ preventScroll: true });
    return;
  }
  if (d.edit || d.context) {
    edit(d.edit || d.context, !!d.context);
    return;
  }
  switch (d.act) {
    case 'begin':
    case 'access':
      if (dialog.open) dialog.close();
      await check({ access: true });
      break;
    case 'recheck':
      await check();
      break;
    case 'about':
      modal(about());
      break;
    case 'home':
      home();
      break;
    case 'resume':
      active = true;
      refresh();
      window.scrollTo(0, 0);
      break;
    case 'report':
      modal(reportHTML(reportFor(record, evidence, events)), 'report-view');
      void addReviewCode(dialog);
      break;
    case 'log':
      modal(activity());
      break;
    case 'scan': {
      const panel = $('#scan-panel');
      if (!panel || !panel.firstElementChild) break;
      const open = panel.hidden;
      panel.hidden = !open;
      dialog.classList.toggle('show-code', open);
      b.setAttribute('aria-expanded', String(open));
      b.textContent = open ? 'Hide QR' : 'QR code';
      $('#modal-title').textContent = open ? 'Scan to recheck the pages' : 'Photo use report';
      dialog.scrollTop = 0;
      break;
    }
    case 'copy-link': {
      const link = $('#shared-review');
      if (!link) break;
      try {
        await navigator.clipboard.writeText(link.href);
        b.textContent = 'Link copied';
      } catch {
        const input = $('#copy-fallback');
        if (!input) break;
        input.value = link.href;
        input.hidden = false;
        input.focus();
        input.select();
        b.textContent = 'Select and copy below';
      }
      break;
    }
    case 'print':
      if (dialog.open && dialog.classList.contains('report-view')) window.print();
      break;
    case 'download':
      download();
      break;
    case 'reset':
      if (record.shared) break;
      modal(
        modalHead('Start a new review?') +
          '<p>New demo pages will start with the original portrait. Your previous links stay readable, but this tab will lose editing access to them.</p><div class="row"><button class="plain" data-close>Cancel</button><button class="primary" data-act="fresh">Start over</button></div>',
      );
      break;
    case 'fresh':
      if (record.shared) break;
      dialog.close();
      guidedEngine = null;
      events = [];
      evidence = {};
      for (const n of $('.messages').querySelectorAll(':scope > :nth-child(n+3)')) n.remove();
      $('.suggestions').hidden = false;
      $('#question').value = '';
      await initCase(true);
      home();
      break;
  }
});
activateControls();
