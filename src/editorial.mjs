import { blank, copyOptions, editions, idPattern, publicId } from '../public/lib/editions.js';
import { inferPurpose } from '../public/kit/purpose.js';
import { readCopy } from '../public/lib/editions.js';

export async function stateFor(db, id) {
  if (!db || !id || !idPattern.test(id)) return blank();
  const row = await db
    .prepare('SELECT revision,variant,wide,narrow,decision FROM editions WHERE id=?')
    .bind(id)
    .first();
  return row || blank();
}

// Each publisher controls its own alternatives and revision. No arbitrary asset URLs,
// HTML or copy are accepted. A change to copy expires the current proposal.
export function transition(site, prev, { op, variant }) {
  if (!['school', 'press'].includes(site) || prev.revision >= 100) return null;
  const next = { ...prev, revision: prev.revision + 1 };
  if (op === 'context') {
    if (!Object.hasOwn(copyOptions, variant) || variant === prev.variant) return null;
    return { ...next, variant, decision: 'pending' };
  }
  if (op === 'decline') return { ...next, decision: 'declined' };
  const { purpose } = inferPurpose(Object.values(readCopy(site, prev.variant)));
  if (!['enroll', 'sponsor'].includes(purpose)) return null;
  const alt = editions[site].alt;
  if (op === 'replace' && prev.wide === 'portrait') {
    // The print sponsor's old narrow art direction is independent of its hero field.
    return { ...next, wide: alt, narrow: site === 'press' ? prev.narrow : alt, decision: 'saved' };
  }
  if (site === 'press' && op === 'narrow' && prev.wide === alt && prev.narrow === 'portrait')
    return { ...next, narrow: alt, decision: 'saved' };
  return null;
}

export async function decide(db, site, id, payload) {
  if (!db || site === 'main' || !idPattern.test(id) || !payload || typeof payload !== 'object')
    return [403, { reason: 'Read-only publication.' }];
  try {
    if ((await publicId(payload.capability)) !== id) throw Error();
  } catch {
    return [403, { reason: 'This editor link does not match the publication.' }];
  }
  const prev = await stateFor(db, id);
  const stale = [
    409,
    { reason: 'The page changed while this edit was open. Check again before approving.' },
  ];
  if (prev.revision !== payload.revision) return stale;
  const n = transition(site, prev, payload);
  if (!n) return [422, { reason: 'This edit is outside the current proposal. Review the page again.' }];
  const set = [n.revision, n.variant, n.wide, n.narrow, n.decision, Date.now(), id];
  const result =
    prev.revision === 0
      ? await db
          .prepare(
            'INSERT INTO editions (revision,variant,wide,narrow,decision,touched,id) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING',
          )
          .bind(...set)
          .run()
      : await db
          .prepare(
            'UPDATE editions SET revision=?,variant=?,wide=?,narrow=?,decision=?,touched=? WHERE id=? AND revision=?',
          )
          .bind(...set, prev.revision)
          .run();
  return result.meta?.changes === 1 ? [200, n] : stale;
}
