// Emulated devices exercise touch and high pixel density, not physical mobile hardware.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { devices, chromium, webkit } from 'playwright';
import { origins } from '../tools/assets.mjs';
import { serve } from '../tools/dev.mjs';

const live = process.argv.includes('--live');
if (!live) process.env.PORT ||= '5573';
const sites = origins(!live);
const stop = live ? () => {} : await serve(sites, true);
const chrome = '/usr/bin/google-chrome';
const profiles = [
  ['Pixel 7', chromium, process.env.CHROME_PATH || (existsSync(chrome) ? chrome : undefined)],
  ['iPhone 13', webkit],
];

async function score(page, n) {
  await page.waitForFunction(
    (value) =>
      document.querySelector('.meter b')?.textContent === value + '/6' &&
      !document.querySelector('#modal').open,
    n,
  );
  await fits(page);
}
async function fits(p) {
  const { width, content } = await p.evaluate(() => ({
    width: innerWidth,
    content: document.documentElement.scrollWidth,
  }));
  assert.ok(content <= width + 1, 'Horizontal overflow at ' + width);
}

async function review(name, engine, executablePath) {
  const browser = await engine.launch({
    headless: true,
    ...(engine === chromium ? { executablePath, chromiumSandbox: true } : {}),
  });
  const profile = devices[name];
  assert.ok(profile.hasTouch && profile.isMobile && profile.deviceScaleFactor > 1);
  const context = await browser.newContext(profile);
  context.setDefaultTimeout(live ? 65000 : 20000);
  const requests = [],
    errors = [];
  context.on('request', (r) => requests.push([r.method(), new URL(r.url())]));
  context.on('page', (p) => p.on('pageerror', (err) => errors.push(err.message)));
  const p = await context.newPage();
  const tap = (page, selector) => page.locator(selector).first().tap();
  console.log(name, engine.name(), browser.version(), profile.viewport, profile.deviceScaleFactor);
  let releaseRuntime,
    paused = false;
  if (!live) {
    // Hold the actual engine response until after the permission dialog has
    // opened. A click during loading must never start an unapproved read.
    const gate = new Promise((resolve) => {
      releaseRuntime = resolve;
    });
    await p.route(
      '**/runtime/engine.js',
      async (route) => {
        paused = true;
        await gate;
        await route.continue();
      },
      { times: 1 },
    );
  }
  try {
    await p.goto(sites.main, { waitUntil: 'commit' });
    await p.locator('[data-act=begin]').first().waitFor();
    await fits(p);
    await tap(p, '[data-act=begin]');
    await p.locator('#confirm-read').waitFor();
    assert.equal(requests.filter(([, u]) => [sites.school, sites.press].includes(u.origin)).length, 0);
    if (!live) {
      assert.ok(paused, 'Expected to hold the agent runtime while the UI loads.');
      releaseRuntime();
      console.log('✓ the first tap opened permission while the agent runtime was still loading');
    }
    await tap(p, '#confirm-read');
    await score(p, 2);
    for (const [site, op, n] of [
      ['school', 'replace', 4],
      ['press', 'replace', 5],
      ['press', 'narrow', 6],
    ]) {
      if (op === 'narrow') {
        await tap(p, '.mobile-evidence');
        await p.locator('#modal .comparison').waitFor();
        assert.deepEqual(
          await p
            .locator('#modal .comparison img')
            .evaluateAll((images) => images.map((i) => i.getAttribute('src'))),
          ['/images/prints.webp', '/images/portrait.webp'],
        );
      }
      const control = (op === 'narrow' ? '#modal ' : '') + '[data-edit=' + site + ']';
      const [editor] = await Promise.all([p.waitForEvent('popup'), tap(p, control)]);
      await editor.locator('.editor-hat').waitFor();
      assert.equal(new URL(editor.url()).origin, sites[site]);
      await fits(editor);
      await tap(editor, '[data-decision=' + op + ']');
      if (!editor.isClosed()) await editor.waitForEvent('close');
      await score(p, n);
      console.log('✓ tap', site, op, n + '/6');
    }
    assert.equal(
      requests.filter(([method, u]) => method === 'POST' && u.pathname.startsWith('/decision/')).length,
      3,
    );
    await tap(p, '.meter');
    const link = await p.locator('#shared-review').getAttribute('href');
    assert.equal(new URL(link).origin, sites.main);
    await tap(p, '[data-act=scan]');
    await p.locator('#scan-panel svg').waitFor();
    await fits(p);
    await tap(p, '[data-act=scan]');
    assert.ok(await p.locator('.report-table').isVisible());
    const [reader] = await Promise.all([p.waitForEvent('popup'), tap(p, '#shared-review')]);
    await tap(reader, '[data-act=begin]');
    await tap(reader, '#confirm-read');
    await score(reader, 6);
    assert.equal(await reader.locator('[data-edit], [data-context]').count(), 0);
    assert.equal(
      requests.filter(([method, u]) => method === 'POST' && u.pathname.startsWith('/decision/')).length,
      3,
    );
    assert.deepEqual(errors, []);
    console.log('✓ touch report opened the read-only edition and confirmed 6/6 with no additional edits');
  } catch (error) {
    console.log('Last meter', await p.locator('.meter b').allTextContents());
    console.log(
      'Current dialog',
      (await p.locator('dialog[open]').allTextContents()).join(' ').replace(/\s+/g, ' ').slice(0, 115),
    );
    throw error;
  } finally {
    releaseRuntime?.();
    await browser.close();
  }
}
try {
  for (const profile of profiles) await review(...profile);
} finally {
  await stop();
}
