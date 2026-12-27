import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { AxeBuilder } from '@axe-core/playwright';

// Start the isolated WordPress Playground in the README first. Never point this
// fixture at a real dashboard. It uses the synthetic admin and media library.
const origin = 'http://127.0.0.1:9632';
const chrome = '/usr/bin/google-chrome';
const browser = await chromium.launch({
  headless: true,
  chromiumSandbox: true,
  executablePath: process.env.CHROME_PATH || (existsSync(chrome) ? chrome : undefined),
});
const folder = 'artifacts/wordpress';
mkdirSync(folder, { recursive: true });
const ctx = await browser.newContext({ viewport: { width: 1376, height: 1024 } });
const page = await ctx.newPage();
page.setDefaultTimeout(35000);
const cases = [];
const failures = [];
page.on('pageerror', (e) => failures.push(e.message));
await ctx.route('**/*', (route) => {
  const url = new URL(route.request().url());
  if (/^https?:$/.test(url.protocol) && url.origin !== origin) return route.abort();
  return route.continue();
});

async function choose(name) {
  await page.locator('#ktr-pick').click();
  await page
    .locator('.media-modal li.attachment')
    .filter({
      has: page.locator('img[src*="/' + name + '"]'),
    })
    .first()
    .click();
  await page.getByRole('button', { name: 'Use this photo' }).click();
  assert.equal(await page.locator('#ktr-file').textContent(), name + '.webp');
  assert.equal(await page.locator('#ktr-save').isVisible(), false);
}

async function check() {
  await page.locator('#ktr-run').click();
  await page.waitForFunction(() =>
    /\/2 match|Could not compare/.test(document.querySelector('#ktr-result').textContent),
  );
  assert.equal(
    await page.locator('#ktr-cards section').count(),
    2,
    await page.locator('#ktr-result').textContent(),
  );
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#ktr-save').click(),
  ]);
  const report = JSON.parse(readFileSync(await download.path(), 'utf8'));
  assert.deepEqual(
    report.results.map((r) => r.width),
    [1280, 390],
  );
  assert.equal(new URL(report.page).origin, origin);
  assert.equal(await page.locator('iframe[title^="Checking image"]').count(), 0);
  return report;
}

const examples = [
  ['mobile gap', false, 'mismatch'],
  ['repaired', true, 'match'],
  ['missing', false, 'unknown'],
];
try {
  for (const [scenario, isPage, mobile] of examples) {
    const path = '/wp-admin/edit.php' + (isPage ? '?post_type=page' : '');
    await page.goto(origin + path, { waitUntil: 'domcontentloaded' });
    const row = (name) =>
      page
        .locator('#the-list tr')
        .filter({ hasText: 'Inkline ' + name })
        .first();
    const excluded = row(isPage ? 'restricted' : 'draft');
    await excluded.waitFor();
    assert.equal(await excluded.locator('.ktr_placement').count(), 0);
    const story = row(scenario);
    await story.hover();
    await story.getByText('Check images', { exact: true }).click();
    await page.locator('#ktr-target:not(:disabled)').waitFor();
    const index = await page
      .locator('#ktr-target option')
      .evaluateAll((items) =>
        items.findIndex((item) => item.textContent.includes('Workshop sponsor artwork')),
      );
    assert.ok(index >= 0);
    await page.locator('#ktr-target').selectOption({ index });
    await choose('prints');
    const report = await check();
    assert.deepEqual(
      report.results.map((r) => r.status),
      ['match', mobile],
      JSON.stringify({ selected: report.results, expected: report.expectedFiles }),
    );
    assert.equal(report.verified, mobile === 'match');
    const selected = report.results.map((r) => r.currentSrc?.split('/').pop() || null);
    assert.equal(selected[0], 'prints.webp');
    if (mobile === 'match') {
      assert.match(selected[1], /^prints-\d+x\d+\.webp$/);
      assert.notEqual(selected[0], selected[1]);
      assert.ok(report.expectedFiles.includes(report.results[1].currentSrc));
    }
    if (mobile === 'mismatch') assert.equal(selected[1], 'portrait.webp');
    if (mobile === 'unknown') assert.equal(selected[1], null);
    await page
      .locator('#ktr-cards img')
      .evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())));
    await page.locator('#placement-check').screenshot({ path: folder + '/' + mobile + '.png' });
    const record = {
      scenario,
      selected,
      results: report.results.map((r) => r.status),
      verified: report.verified,
    };
    cases.push(record);
    console.log('✓', JSON.stringify(record));
    if (mobile === 'mismatch') {
      const audit = await new AxeBuilder({ page })
        .include('#placement-check')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      assert.deepEqual(
        audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
        [],
      );
      await page.setViewportSize({ width: 375, height: 920 });
      assert.ok(await page.locator('#placement-check').evaluate((n) => n.scrollWidth <= n.clientWidth));
      await page.setViewportSize({ width: 1376, height: 1024 });
      await choose('portrait');
      const swapped = await check();
      assert.deepEqual(
        swapped.results.map((r) => r.status),
        ['mismatch', 'match'],
      );
      assert.notEqual(report.expectedAttachment, swapped.expectedAttachment);
      console.log('✓ selecting the other attachment clears the old report and reverses the comparison');
    }
  }
  assert.deepEqual(failures, []);
  const evidence = {
    checkedAt: new Date().toISOString(),
    browser: browser.version(),
    environment:
      'Isolated local WordPress Playground. Synthetic posts and media, signed-in admin, 1280 and 390 CSS pixels.',
    cases,
  };
  writeFileSync(folder + '/results.json', JSON.stringify(evidence, null, 2) + '\n');
  console.log('✓ no check action for the draft post or password-protected page');
} finally {
  await browser.close();
}
