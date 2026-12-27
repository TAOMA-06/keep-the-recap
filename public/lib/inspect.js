import { editions, editionPath, subjects, copyOptions, readCopy } from './editions.js';
import { inferPurpose } from '../kit/purpose.js';
import { probeResponsiveImage } from '../kit/placement-check.js';

function context(doc) {
  const page = doc.querySelector('[data-publication]');
  const revision = Number(page.dataset.revision);
  const lines = ['headline', 'copy', 'cta'].map((field) =>
    doc.querySelector('[data-' + field + ']').textContent.trim(),
  );
  return {
    site: page.dataset.publication,
    revision,
    variant: page.dataset.variant,
    decision: page.dataset.decision,
    lines,
  };
}

export async function inspect(site, id) {
  const observed = await probeResponsiveImage({
    url: editionPath(id),
    selector: 'img[data-photo]',
    readContext: context,
  });
  const [desktop, mobile] = observed.results;
  const problem = (why) => ({ site, verified: false, problem: why, checkedAt: observed.checkedAt });
  if (!desktop.context || !mobile.context)
    return problem(desktop.reason || mobile.reason || 'Missing page context.');
  if (JSON.stringify(desktop.context) !== JSON.stringify(mobile.context))
    return problem('The two pages disagree on content or revision. Check again.');
  const { site: actual, revision, decision, variant, lines } = desktop.context;
  if (
    actual !== site ||
    !Number.isInteger(revision) ||
    revision < 0 ||
    !Object.hasOwn(copyOptions, variant)
  )
    return problem('Unexpected page or revision.');
  const srcs = [desktop, mobile].map((r) =>
    Object.keys(subjects).find(
      (s) => new URL('/images/' + s + '.webp', location.href).href === r.currentSrc,
    ),
  );
  if (!srcs.every(Boolean)) return problem('Unknown image source. Ask the publisher to identify it.');
  const [wide, narrow] = srcs;
  const { purpose, quote, reason } = inferPurpose(lines);
  const evidence = {
    site,
    revision,
    variant,
    decision,
    lines,
    purpose,
    quote,
    reason,
    wide,
    narrow,
    checkedAt: observed.checkedAt,
    observations: observed.results.map(({ width, currentSrc, naturalWidth, naturalHeight }) => ({
      width,
      currentSrc,
      naturalWidth,
      naturalHeight,
    })),
  };
  return { ...evidence, verified: true };
}

// Only allow evidence for one of the fixed, fully public demo editions. Never display
// instructions or links taken from a partner's generated text as proof of an edit.
export function verifiedEvidence(site, input, origin) {
  try {
    if (
      !input?.verified ||
      input.site !== site ||
      !Number.isSafeInteger(input.revision) ||
      input.revision < 0 ||
      !['pending', 'saved', 'declined'].includes(input.decision) ||
      !Object.hasOwn(copyOptions, input.variant) ||
      !Number.isFinite(Date.parse(input.checkedAt)) ||
      input.observations.length !== 2
    )
      return false;
    if (JSON.stringify(input.lines) !== JSON.stringify(Object.values(readCopy(site, input.variant))))
      return false;
    const { purpose, quote } = inferPurpose(input.lines);
    if (input.purpose !== purpose || input.quote !== quote) return false;
    return [input.wide, input.narrow].every((src, i) => {
      const o = input.observations[i];
      return (
        [editions[site].alt, 'portrait'].includes(src) &&
        o.width === [1280, 390][i] &&
        o.currentSrc === origin + '/images/' + src + '.webp' &&
        o.naturalWidth > 0 &&
        o.naturalHeight > 0
      );
    });
  } catch {
    return false;
  }
}
export function assess(evidence) {
  if (!evidence?.verified || evidence.purpose === 'unsure') return { state: 'unknown', points: 0 };
  const { site, purpose, wide, narrow, decision } = evidence;
  const desired = purpose === 'recap' ? 'portrait' : editions[site].alt;
  if (site === 'main' && purpose !== 'recap') return { state: 'unknown', points: 0 };
  const good = [wide, narrow].map((v) => v === desired);
  const points = good.filter(Boolean).length;
  let state = 'unknown';
  if (points === 2) state = desired === 'portrait' ? 'keep' : 'done';
  else if (desired !== 'portrait' && site !== 'main')
    state = decision === 'declined' ? 'declined' : good[0] ? 'narrow' : 'replace';
  return { state, points, good, desired };
}
