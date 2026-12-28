// Optional real-provider check against a local, keyless llama.cpp instance.
// It uses only synthetic data and asserts tool results rather than model wording.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { origins } from '../tools/assets.mjs';
import { serve } from '../tools/dev.mjs';
process.env.PORT ||= '5373';
const base = 'http://127.0.0.1:5444/v1',
  urls = origins(true);
const model = process.env.LOCAL_MODEL || 'Qwen3-0.6B';
const chrome = '/usr/bin/google-chrome';
const stop = await serve(urls, true);
const browser = await chromium.launch({
  headless: true,
  chromiumSandbox: true,
  executablePath: process.env.CHROME_PATH || (existsSync(chrome) ? chrome : undefined),
});
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(150000);
  const seen = new Set();
  let calls = 0;
  p.on('request', (r) => {
    if (r.url() !== base + '/chat/completions') return;
    calls++;
    for (const m of r
      .postDataJSON()
      .messages.filter((m) => m.role === 'tool' && m.name === 'website_inspect_placement')) {
      const receipt = JSON.parse(m.content);
      if (receipt.status === 'succeeded' && receipt.result.ok) seen.add(receipt.result.publisher);
    }
  });
  await p.goto(urls.main);
  await p.click('#settings');
  await p.fill('#router', base);
  await p.fill('#model', model);
  await p.fill('#api-key', 'local-only-no-key-required');
  await p.click('[data-agent-check=key-save]');
  await p.fill('#question', 'Check the photo on all three sites.');
  const started = performance.now();
  await p.press('#question', 'Enter');
  await p.click('#confirm-read');
  // A timed-out model returns the chat to an idle state with no receipts.
  // Surface that outcome as soon as the turn ends.
  await p.waitForFunction(() => !document.querySelector('#ask button').disabled);
  const seconds = (performance.now() - started) / 1000;
  console.log(
    'Browser turn',
    seconds.toFixed(2),
    's. Inference requests',
    calls,
    'publishers seen',
    seen.size,
  );
  const observed = await p.locator('.verified-answer li').allTextContents();
  assert.equal(observed.length, 3, 'The selected model did not return all three verified reads.');
  assert.equal(seen.size, 3);
  console.log(model, calls, 'local inference requests. Publisher actions:', [...seen]);
  await p.getByText('View photo checks', { exact: true }).click();
  assert.equal(await p.innerText('.meter b'), '2/6');
} finally {
  await browser.close();
  stop();
}
