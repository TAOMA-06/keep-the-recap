import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import { existsSync, readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import assert from 'node:assert/strict';
import { origins } from '../tools/assets.mjs';
import { serve } from '../tools/dev.mjs';
import { completion } from '../src/planner.mjs';

const live = process.argv.includes('--live');
if (!live) process.env.PORT ||= '5273';
const slow = live ? 70000 : 15000;
const urls = origins(!live);
const stop = live ? () => {} : await serve(urls, true);
const systemChrome = '/usr/bin/google-chrome';
const executablePath = process.env.CHROME_PATH || (existsSync(systemChrome) ? systemChrome : undefined);
const browser = await chromium.launch({ headless: true, executablePath, chromiumSandbox: true });
const failures = [],
  accessibility = [];
async function fresh(width = 1366) {
  const ctx = await browser.newContext({ viewport: { width, height: 920 } });
  ctx.setDefaultTimeout(slow);
  ctx.on('page', (p) => p.on('pageerror', (e) => failures.push(e.message)));
  const page = await ctx.newPage();
  const requests = [];
  ctx.on('request', (r) => requests.push(r));
  const log = () => requests.map((r) => [r.method(), new URL(r.url()).origin, new URL(r.url()).pathname]);
  const count = (k, method = null, prefix = '/') =>
    log().filter(([m, o, p]) => (!method || m === method) && o === urls[k] && p.startsWith(prefix))
      .length;
  return { page, ctx, count, requests };
}
const passed = (label) => console.log('✓ ' + label);
const waitForScore = (p, n) =>
  p.waitForFunction(
    (n) =>
      document.querySelector('.meter b')?.textContent === n + '/6' &&
      !document.querySelector('#modal').open,
    n,
  );
async function consent(p, { school = true, press = true } = {}) {
  await p.locator('[data-act=begin],[data-act=access]').first().click();
  for (const [k, state] of Object.entries({ school, press }))
    await p.locator('#allow-' + k).setChecked(state);
  await p.click('#confirm-read');
}
async function approve(p, k, op = 'replace', variant) {
  const popup = p.waitForEvent('popup');
  await p.click(`[data-${variant ? 'context' : 'edit'}=${k}]`);
  const editor = await popup;
  await editor.waitForSelector('.editor-hat');
  assert.equal(new URL(editor.url()).origin, urls[k]);
  if (variant) await editor.selectOption('#wording', variant);
  await editor.click('[data-decision=' + op + ']');
  if (!editor.isClosed()) await editor.waitForEvent('close');
}
async function audit(p, name) {
  await p.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      document
        .getAnimations()
        .filter((a) => Number.isFinite(a.effect.getTiming().iterations))
        .map((a) => a.finished.catch(() => {})),
    );
  });
  const { violations } = await new AxeBuilder({ page: p })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  for (const row of violations)
    accessibility.push({
      page: name,
      rule: row.id,
      impact: row.impact,
      examples: row.nodes.slice(0, 4).map((n) => [n.target.join('/'), n.failureSummary.slice(0, 150)]),
    });
}
function dimensions(p, label) {
  return p
    .evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
    .then((ok) => assert.ok(ok, 'Overflow at ' + label));
}
async function success() {
  const { page: p, ctx, count, requests } = await fresh();
  await p.goto(urls.main);
  if (!live) await audit(p, 'landing');
  assert.equal(count('school') + count('press'), 0);
  await p.click('[data-act=begin]');
  await p.waitForSelector('#confirm-read');
  assert.equal(count('school') + count('press'), 0);
  if (!live) await audit(p, 'consent');
  let now = performance.now();
  await p.click('#confirm-read');
  await waitForScore(p, 2);
  const timings = { first: Math.round(performance.now() - now) };
  console.log('First check', timings.first, 'ms');
  assert.ok(
    count('school', 'GET', '/northbank.network.json') && count('press', 'GET', '/inkline.network.json'),
  );
  // Cloudflare can issue its own browser checks after consent. Fail on any
  // other pre-approval POST to either partner, including their model routes.
  const early = requests.filter(
    (r) => r.method() === 'POST' && [urls.school, urls.press].includes(new URL(r.url()).origin),
  );
  console.log(
    'Partner POST routes before approval',
    early.map((r) => new URL(r.url()).pathname.split('/').slice(0, 3).join('/')),
  );
  assert.ok(
    early.every((r) => live && new URL(r.url()).pathname.startsWith('/cdn-cgi/challenge-platform/')),
  );
  if (!live) await audit(p, 'review');
  assert.match(await p.innerText('.use.main'), /Keep/);
  assert.match(await p.innerText('.use.school'), /Apply for the next class/);
  assert.match(await p.innerText('.use.press'), /Become a sponsor/);
  for (const [k, op, score] of [
    ['school', 'replace', 4],
    ['press', 'replace', 5],
    ['press', 'narrow', 6],
  ]) {
    now = performance.now();
    await approve(p, k, op);
    await waitForScore(p, score);
    timings[k + '-' + op] = Math.round(performance.now() - now);
    if (score === 5) {
      assert.equal(await p.getAttribute('.use.press .observed img', 'src'), '/images/portrait.webp');
      await p.click('[data-for=press][data-width=wide]');
      assert.equal(await p.getAttribute('.use.press .observed img', 'src'), '/images/prints.webp');
      await p.click('[data-proof=press]');
      assert.match(await p.innerText('#modal'), /portrait.webp/);
      await p.click('#modal [data-close]');
      passed('the main image was saved yet a real mobile source remained');
    }
  }
  assert.equal(count('school', 'POST', '/decision/'), 1);
  assert.equal(count('press', 'POST', '/decision/'), 2);
  assert.equal(count('main', 'POST', '/decision/'), 0);
  const ids = await p.evaluate(() => JSON.parse(sessionStorage.getItem('print-weekend-sandbox-v1')));
  const outgoing = requests
    .filter((r) => r.url().startsWith(urls.main + '/model/'))
    .map((r) => r.postData() || '')
    .join('\n');
  const writes = requests.filter((r) => new URL(r.url()).pathname.startsWith('/decision/'));
  for (const word of [
    ...Object.values(ids),
    ...writes.map((r) => new URL(r.url()).pathname.split('/').at(-1)),
  ])
    assert.ok(!outgoing.includes(word), 'A private field reached model input');
  await p.click('[data-act=report]');
  const [download] = await Promise.all([p.waitForEvent('download'), p.click('[data-act=download]')]);
  const raw = readFileSync(await download.path(), 'utf8'),
    report = JSON.parse(raw);
  assert.ok(report.complete);
  assert.equal(report.points, 6);
  assert.ok(!Object.values(ids).some((s) => raw.includes(s)));
  for (const [i, expected] of ['portrait', 'studio', 'prints'].entries()) {
    const { page: url, observations } = report.placements[i];
    assert.deepEqual(
      observations.map((x) => x.width),
      [1280, 390],
    );
    for (const width of [1280, 390]) {
      const viewer = await ctx.newPage();
      await viewer.setViewportSize({ width, height: 940 });
      await viewer.goto(url);
      const src = await viewer.locator('[data-photo]').evaluate(async (img) => {
        await img.decode();
        return img.currentSrc;
      });
      assert.ok(src.endsWith(expected + '.webp'));
      if (!live) await audit(viewer, 'publisher ' + i + ' at ' + width);
      await viewer.close();
    }
  }
  await p.click('#modal [data-close]');
  await p.reload();
  await consent(p);
  await waitForScore(p, 6);
  await p.click('[data-act=reset]');
  await p.click('[data-act=fresh]');
  await consent(p);
  await waitForScore(p, 2);
  await ctx.close();
  passed('fresh six-view checks, report, persistence and restart ' + JSON.stringify(timings) + ' ms');
}

async function limits() {
  const { page: p, ctx, count } = await fresh(390);
  await p.goto(urls.main);
  await consent(p, { press: false });
  await waitForScore(p, 2);
  await dimensions(p, '390px permission result');
  assert.equal(count('press'), 0);
  await approve(p, 'school', 'decline');
  await p.waitForSelector('.use.school .status.declined');
  assert.equal(count('press'), 0);
  assert.equal(count('school', 'POST', '/decision/'), 1);
  assert.equal(await p.getAttribute('.use.school img', 'src'), '/images/portrait.webp');
  await approve(p, 'school', 'context', 'archive');
  await waitForScore(p, 4);
  assert.equal(await p.locator('[data-edit=school]').count(), 0);
  await approve(p, 'school', 'context', 'mixed');
  await waitForScore(p, 2);
  assert.match(await p.innerText('.use.school'), /Needs context/);
  assert.equal(count('press'), 0);
  await p.click('[data-act=access]');
  await p.check('#allow-press');
  await p.uncheck('#allow-school');
  await p.click('#confirm-read');
  await p.waitForSelector('[data-edit=press]');
  assert.equal(await p.locator('.use.school img').count(), 0);
  assert.ok(count('press') > 0);
  assert.equal(count('press', 'POST', '/decision/'), 0);
  await ctx.close();
  passed(
    'no contact without consent, decline, changed wording, mixed-use abstention, revoked access on mobile',
  );
}

async function absent() {
  const { page: p, ctx, count } = await fresh();
  await ctx.route(urls.press + '/agent-manifest.json', (route) => route.abort('failed'));
  await p.goto(urls.main);
  await consent(p);
  await waitForScore(p, 2);
  assert.match(await p.innerText('.use.press'), /Check unavailable/);
  assert.equal(count('press', 'POST'), 0);
  await ctx.unrouteAll();
  await p.click('[data-act=recheck]');
  await p.waitForSelector('[data-edit=press]');
  assert.equal(count('press', 'POST'), 0);
  await ctx.close();
  passed('an unavailable publisher stays unresolved and can return');
}
async function kit() {
  const { page: p, ctx } = await fresh();
  await p.goto(urls.main + '/kit/');
  await p.getByText('1/2 match', { exact: true }).waitFor();
  if (!live) await audit(p, 'checker');
  await p.click('[data-mode=fixed]');
  await p.getByText('2/2 match', { exact: true }).waitFor();
  await p.click('[data-mode=missing]');
  await p.getByText('Unverified', { exact: true }).waitFor();
  assert.match(await p.innerText('#examples'), /No decoded image/);
  await p.click('[data-sample=mixed]');
  assert.match(await p.innerText('#meaning'), /Needs context/);
  if (!live) {
    const rows = await p.evaluate(async () => {
      const { probeResponsiveImage } = await import('/kit/placement-check.js');
      const params = {
        url: '/kit/sample/legacy',
        selector: 'img[data-photo]',
        expected: '/images/prints.webp',
      };
      const stable = [];
      for (let i = 0; i < 30; i++) {
        const x = await probeResponsiveImage(params);
        stable.push(
          !x.verified && x.results[0]?.status === 'match' && x.results[1]?.status === 'mismatch',
        );
      }
      const missing = await probeResponsiveImage({ ...params, selector: '#not-present' });
      const badWidth = await probeResponsiveImage({ ...params, widths: [0] }).then(
        () => false,
        () => true,
      );
      const wrongSite = await probeResponsiveImage({ ...params, url: 'https://outside.example/' }).then(
        () => false,
        () => true,
      );
      return [
        ...stable,
        !missing.verified,
        badWidth,
        wrongSite,
        document.querySelectorAll('iframe').length === 0,
      ];
    });
    assert.equal(rows.length, 34);
    assert.ok(rows.every(Boolean));
  }
  await ctx.close();
  passed(
    'mismatch, repair and missing sample' +
      (live ? '' : ' plus 30 repeated two-width readings and rejected inputs'),
  );
}
async function chat() {
  const { page: p, ctx, count, requests } = await fresh();
  await p.goto(urls.main);
  await p.click('[data-act=chat]');
  await p.click('[data-query^="Which"]');
  await p
    .locator('.assistant.bubble')
    .filter({ hasText: /Keep the portrait/ })
    .waitFor();
  assert.equal(count('press') + count('school'), 0);
  await p.fill('#question', 'Check only Inkline.');
  await p.press('#question', 'Enter');
  await p.click('#confirm-read');
  await p.getByText('View photo checks', { exact: true }).waitFor();
  await p.getByText('View photo checks', { exact: true }).click();
  assert.ok(count('press') > 0);
  assert.equal(count('school'), 0);
  if (!live) {
    // A local routing fixture. No network request is made to a real provider.
    const api = 'https://router.example/v1',
      marker = 'example-key-for-local-routing-test';
    let turns = 0;
    await ctx.route('https://router.example/**', async (route) => {
      const req = route.request();
      const headers = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': '*',
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
      };
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      if (!req.url().endsWith('/chat/completions')) return route.fulfill({ status: 404, headers });
      assert.equal(req.headers().authorization, 'Bearer ' + marker);
      const payload = req.postDataJSON();
      assert.equal(payload.model, 'tool-model');
      assert.ok(!JSON.stringify(payload).includes(marker));
      turns++;
      const res = completion(payload);
      return route.fulfill({
        status: 200,
        headers: { ...headers, 'Content-Type': 'text/event-stream' },
        body: await res.text(),
      });
    });
    await p.click('#settings');
    await p.fill('#router', api);
    await p.fill('#model', 'tool-model');
    await p.fill('#api-key', marker);
    await p.click('[data-agent-check=key-save]');
    await p.fill('#question', 'Check the photo on all three sites.');
    await p.press('#question', 'Enter');
    await p.waitForFunction(
      () =>
        document.querySelectorAll('.bubble.assistant').length === 3 &&
        !document.querySelector('#ask button').disabled,
    );
    assert.ok(turns >= 6, 'Peer calls also run on the selected router.');
    for (const r of requests) {
      if (!r.url().startsWith(api))
        assert.ok(
          !JSON.stringify([r.headers(), r.url(), r.postData()]).includes(marker),
          'A key appeared outside the chosen router',
        );
    }
    assert.ok(
      !(await p.evaluate((s) => JSON.stringify([localStorage, sessionStorage]).includes(s), marker)),
    );
  }
  await ctx.close();
  passed(
    'chat routing, scoped contact' + (live ? '' : ' and provider key confinement with a local fixture'),
  );
}
async function responsive() {
  for (const width of [320, 390, 760, 940, 980, 1280]) {
    const { page: p, ctx } = await fresh(width);
    for (const url of [urls.main, urls.school, urls.press, urls.main + '/kit/']) {
      await p.goto(url);
      await p.evaluate(() => document.fonts.ready);
      await dimensions(p, width + ' ' + url);
    }
    await ctx.close();
  }
  passed('layout at six widths on four pages');
}
try {
  await success();
  await limits();
  await kit();
  await chat();
  if (!live) {
    await absent();
    await responsive();
  }
  assert.deepEqual(failures, []);
  assert.deepEqual(accessibility, []);
  if (!live) passed('no axe WCAG A/AA violations on audited states');
} finally {
  await browser.close();
  stop();
}
