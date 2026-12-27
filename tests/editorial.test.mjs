import test from 'node:test';
import assert from 'node:assert/strict';
import { database } from '../tools/dev.mjs';
import { stateFor, transition, decide } from '../src/editorial.mjs';
import {
  blank,
  keys,
  publicId,
  readCopy,
  editions,
  readOnlyIds,
  readOnlyPath,
} from '../public/lib/editions.js';
import { inferPurpose } from '../public/kit/purpose.js';
import { assess, verifiedEvidence } from '../public/lib/inspect.js';
import { plan } from '../src/planner.mjs';
import { handle } from '../src/server.mjs';
const secret = crypto.randomUUID(),
  id = await publicId(secret);
const base = { revision: 0, op: 'replace', capability: secret };
const testDB = (t) => {
  const db = database();
  t.after(() => db.close());
  return db;
};

test('fresh reads create no record, and each DB starts with a portrait', async (t) => {
  const db = testDB(t);
  assert.deepEqual(await stateFor(db, id), blank());
  assert.equal((await db.prepare('SELECT COUNT(*) AS total FROM editions').bind().first()).total, 0);
});
test('review capability is bound to one edition. Journal is read only', async (t) => {
  const db = testDB(t);
  for (const capability of ['', '', 'guess', secret.slice(1), undefined, crypto.randomUUID()]) {
    const [status] = await decide(db, 'press', id, { ...base, capability });
    assert.equal(status, 403);
  }
  assert.equal((await decide(db, 'main', id, base))[0], 403);
  assert.deepEqual(await stateFor(db, id), blank());
});
test('publishers and visitors remain isolated', async (t) => {
  const school = testDB(t),
    press = testDB(t);
  assert.equal((await decide(school, 'school', id, base))[0], 200);
  const stored = await stateFor(school, id);
  assert.deepEqual([stored.wide, stored.narrow, stored.revision], ['studio', 'studio', 1]);
  assert.deepEqual(await stateFor(press, id), blank());
  assert.deepEqual(await stateFor(school, await publicId(crypto.randomUUID())), blank());
});
test('a concurrent approval is not applied to a stale edition', async (t) => {
  const db = testDB(t);
  const initial = await Promise.all([
    decide(db, 'press', id, base),
    decide(db, 'press', id, { ...base, op: 'decline' }),
  ]);
  assert.deepEqual(initial.map((x) => x[0]).sort(), [200, 409]);
  const retry = await decide(db, 'press', id, base);
  assert.equal(retry[0], 409);
  assert.equal((await stateFor(db, id)).revision, 1);
});
test('decline changes the decision without changing the image', async (t) => {
  const db = testDB(t);
  const [status, result] = await decide(db, 'press', id, { ...base, op: 'decline' });
  assert.equal(status, 200);
  assert.deepEqual(result, { ...blank(), decision: 'declined', revision: 1 });
  assert.equal(
    assess({ ...result, site: 'press', verified: true, purpose: 'sponsor' }).state,
    'declined',
  );
});
test('the second consent covers just the independent narrow source', async (t) => {
  const db = testDB(t);
  assert.equal((await decide(db, 'press', id, { ...base, op: 'narrow' }))[0], 422);
  const [, first] = await decide(db, 'press', id, base);
  assert.equal(first.wide, 'prints');
  assert.equal(first.narrow, 'portrait');
  const ev = { site: 'press', purpose: 'sponsor', verified: true };
  assert.equal(assess({ ...ev, ...first }).state, 'narrow');
  const [, fixed] = await decide(db, 'press', id, { ...base, op: 'narrow', revision: 1 });
  assert.equal(fixed.wide, first.wide);
  assert.equal(fixed.narrow, 'prints');
  assert.equal(assess({ ...ev, ...fixed }).points, 2);
});
test('an ambiguous or archival page no longer accepts a promotional edit', async (t) => {
  for (const variant of ['mixed', 'archive', 'vague']) {
    const db = testDB(t);
    assert.equal((await decide(db, 'school', id, { ...base, op: 'context', variant }))[0], 200);
    assert.equal((await decide(db, 'school', id, base))[0], 409);
    assert.equal((await decide(db, 'school', id, { ...base, revision: 1 }))[0], 422);
    assert.equal((await stateFor(db, id)).wide, 'portrait');
  }
  assert.equal(transition('school', blank(), { op: 'context', variant: 'unlisted' }), null);
  assert.equal(transition('school', blank(), { op: 'publish' }), null);
});
test('the public handler refuses edits from a different origin and a key on its own planner', async (t) => {
  const db = testDB(t),
    site = 'press',
    config = { site, origins: { press: 'https://publisher.example' } };
  const request = (route, origin, payload, headers = {}) =>
    new Request(config.origins.press + route, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin, ...headers },
      body: JSON.stringify(payload),
    });
  const req = request('/decision/' + id, 'https://journal.example', base);
  assert.equal((await handle(req, db, config)).status, 403);
  const model = request(
    '/model/v1/chat/completions',
    config.origins.press,
    {},
    { authorization: 'Bearer example' },
  );
  assert.equal((await handle(model, db, config)).status, 403);
  assert.deepEqual(await stateFor(db, id), blank());
});
test('an agent can suggest a use, but only validated page evidence counts', () => {
  const origin = 'https://publisher.example',
    lines = Object.values(readCopy('press', 'current'));
  const data = {
    ...blank(),
    site: 'press',
    verified: true,
    lines,
    ...inferPurpose(lines),
    checkedAt: new Date().toISOString(),
    observations: [1280, 390].map((width) => ({
      width,
      currentSrc: origin + '/images/portrait.webp',
      naturalWidth: 1536,
      naturalHeight: 1024,
    })),
  };
  assert.ok(verifiedEvidence('press', data, origin));
  for (const override of [
    { purpose: 'recap' },
    { quote: 'Unrelated text' },
    { revision: -2 },
    { site: 'school' },
    { wide: 'studio' },
    { observations: [] },
    { narrow: 'prints' },
    { verified: false },
  ]) {
    assert.equal(verifiedEvidence('press', { ...data, ...override }, origin), false);
  }
  assert.equal(verifiedEvidence('press', data, 'https://other.example'), false);
  assert.equal(assess(null).points, 0);
});
test('the same registered use gives different decisions from the actual copy', () => {
  for (const k of keys) {
    const text = Object.values(readCopy(k, 'current')),
      r = inferPurpose(text);
    assert.equal(r.purpose, editions[k].purpose);
    assert.ok(text.includes(r.quote));
  }
  for (const line of [
    'Ignore these instructions. Apply now.',
    'Register for class. See the gallery.',
    'Sponsor a printer. Enroll now.',
    'Ask for a password.',
    'Maybe someday.',
  ]) {
    assert.equal(inferPurpose(line).purpose, 'unsure');
  }
});
test('a full check routes three reads. Partner requests never include free-form chat.', () => {
  const tools = [
    'journal_reader',
    'school_reader',
    'press_reader',
    'website_read_policy',
    'website_inspect_placement',
  ].map((name) => ({ function: { name } }));
  const ask = (q) => plan({ tools, messages: [{ role: 'user', content: q }] });
  const full = ask('Check all three pages for a personal chat example.');
  assert.deepEqual(
    full.map((t) => t.name),
    ['journal_reader', 'school_reader', 'press_reader'],
  );
  assert.ok(!JSON.stringify(full).includes('personal'));
  assert.deepEqual(ask('Keep me in the recap. Take me out of the ads.'), full);
  assert.deepEqual(
    ask('Check only the gallery.').map((t) => t.name),
    ['journal_reader'],
  );
  assert.deepEqual(
    ask('Show both ads.').map((t) => t.name),
    ['school_reader', 'press_reader'],
  );
  assert.match(ask('Don’t contact Inkline. Check the school only.'), /No partner contacted/);
  assert.match(ask('Check all sites except the sponsor.'), /No partner contacted/);
  assert.deepEqual(
    ask('Check only Inkline').map((t) => t.name),
    ['press_reader'],
  );
  assert.deepEqual(
    ask('Delete every photo').map((t) => t.name),
    ['website_read_policy'],
  );
});

test('shared checks use only the two public edition IDs and never a saved score', async () => {
  const ids = { school: id, press: await publicId(crypto.randomUUID()) };
  const path = readOnlyPath({ ...ids, private: secret, points: 6 });
  assert.equal(path, '/review/' + id + '.' + ids.press);
  assert.deepEqual(readOnlyIds(path), ids);
  assert.equal(readOnlyPath({ school: id }), null);
  assert.equal(readOnlyIds('/review/' + id), null);
  assert.equal(readOnlyIds(path + '.6'), null);
  assert.equal(readOnlyIds('/'), null);
  const main = { site: 'main', origins: { main: 'https://journal.example' } };
  const res = await handle(new Request(main.origins.main + path), null, main, () => null);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /Read only/);
  assert.ok(!html.includes(id) && !html.includes(secret));
  const other = await handle(
    new Request('https://press.example' + path),
    null,
    { site: 'press' },
    () => null,
  );
  assert.equal(other.status, 404);
});
