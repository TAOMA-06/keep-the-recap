#!/usr/bin/env node
// A local release check for a publisher's own public page. Run only on pages
// that you are authorized to load. No login, crawl, uploads, or third-party API.
import { existsSync } from 'node:fs';
import { chromium } from 'playwright';

const [url, selector, expected, ...widthArgs] = process.argv.slice(2);
if (!url || !selector || !expected) {
  console.error('Usage: node tools/check-image.mjs PAGE_URL IMG_SELECTOR EXPECTED_URL [WIDTH ...]');
  process.exitCode = 2;
} else {
  const pageURL = new URL(url);
  const target = new URL(expected, pageURL);
  for (const u of [pageURL, target])
    if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password)
      throw new Error('Use public HTTP(S) URLs without credentials.');
  const widths = widthArgs.length ? widthArgs.map(Number) : [1280, 390];
  if (widths.length > 8 || !widths.every((n) => Number.isInteger(n) && n >= 240 && n <= 3840))
    throw Error('Use up to 8 widths between 240 and 3840 CSS pixels.');
  const chrome = '/usr/bin/google-chrome';
  const browser = await chromium.launch({
    headless: true,
    chromiumSandbox: true,
    executablePath: process.env.CHROME_PATH || (existsSync(chrome) ? chrome : undefined),
  });
  const results = [];
  try {
    for (const width of widths) {
      const context = await browser.newContext({
        viewport: { width, height: 960 },
        acceptDownloads: false,
      });
      try {
        const p = await context.newPage();
        p.setDefaultTimeout(12000);
        const reply = await p.goto(pageURL.href);
        if (!reply?.ok() || p.url() !== pageURL.href)
          throw Error('The requested page did not load at this URL.');
        const img = p.locator(selector);
        await img.waitFor({ state: 'visible' });
        await img.scrollIntoViewIfNeeded();
        const result = await img.evaluate(async (el, goal) => {
          if (!(el instanceof HTMLImageElement)) throw Error('Not an image.');
          const deadline = performance.now() + 6000;
          while (performance.now() < deadline) {
            await new Promise((r) => setTimeout(r, 80));
            const selected = el.currentSrc;
            try {
              await Promise.race([el.decode(), new Promise((_, reject) => setTimeout(reject, 1500))]);
            } catch {
              continue;
            }
            await new Promise((r) => setTimeout(r, 80));
            if (
              !selected ||
              selected !== el.currentSrc ||
              !el.complete ||
              !el.naturalWidth ||
              !el.isConnected
            )
              continue;
            return {
              width: innerWidth,
              currentSrc: selected,
              naturalWidth: el.naturalWidth,
              naturalHeight: el.naturalHeight,
              status: selected === goal ? 'match' : 'mismatch',
            };
          }
          throw Error('No stable decoded image.');
        }, target.href);
        if (result.width !== width || p.url() !== pageURL.href) throw Error('Unexpected width or page.');
        results.push(result);
      } catch {
        results.push({
          width,
          status: 'unknown',
          reason: 'Expected one visible, decoded image at the requested page and size.',
        });
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
  const verified = results.every((r) => r.status === 'match');
  console.log(
    JSON.stringify(
      {
        url: pageURL.href,
        expected: target.href,
        checkedAt: new Date().toISOString(),
        verified,
        results,
      },
      null,
      2,
    ),
  );
  if (!verified) process.exitCode = 1;
}
