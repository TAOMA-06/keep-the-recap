import { site, origins } from './site-config.js';
import { editions, idPattern, purposeNames, partners } from './lib/editions.js';
import { inspect, assess } from './lib/inspect.js';
const inputSchema = { type: 'object', properties: {}, additionalProperties: false };

export function registerReads(actions, shared = false) {
  const e = editions[site],
    key = site + '_case',
    output = site + '_evidence';
  const read = {
    effect: 'read',
    inputSchema,
    ...(shared ? { availability: 'bridge', callerOrigins: ['*'] } : {}),
  };
  actions.register({
    ...read,
    name: 'inspect_placement',
    description:
      'Open the current publication in two frames. Read its visible words, loaded image URLs, available alternatives and revision.',
    slyData: { reads: [key], writes: [output] },
    async execute(args, { slyData }) {
      const id = idPattern.test(slyData[key]) ? slyData[key] : null;
      const data = await inspect(site, id);
      const result = { ok: data.verified, publisher: e.name, sly_data: { [output]: data } };
      if (!data.verified) return { ...result, reason: data.problem };
      return {
        ...result,
        quote: data.quote,
        purpose: purposeNames[data.purpose],
        explanation: data.reason,
        desktop: data.wide,
        mobile: data.narrow,
        revision: data.revision,
        editorDecision: data.decision,
        availableAlternative: e.replacement || 'Keep original',
        recommendation: assess(data).state,
      };
    },
  });
  actions.register({
    ...read,
    name: 'read_policy',
    description:
      'Read the participant’s preference, scope, publisher links and limitations of these demo checks.',
    execute: async () => ({
      ok: true,
      preference: 'Keep the portrait in the event recap. Replace it in enrollment and sponsor ads.',
      scope:
        'Three fictional publications. Check the selected source at 1280 and 390 CSS pixels. Other copies and screen widths are outside this review.',
      mobile:
        'An art-directed picture can still use a separate narrow image after the main image is saved. Only a fresh read can confirm it.',
      editors:
        'Each publisher reviews its own changes. No network action edits a page without its editor.',
      links: (site === 'main' ? partners : [site]).map((k) => ({
        publisher: editions[k].name,
        url: origins[k],
      })),
    }),
  });
}
export function registerActions(actions) {
  registerReads(actions);
}
