import { registerReads } from '../site-actions.js';
import { site, origins } from '../site-config.js';
import { publicId } from '../lib/editions.js';

export function registerActions(actions) {
  registerReads(actions, true);
  if (site === 'main') return;
  actions.register({
    name: 'review_change',
    description: 'Review one proposed edit in the publisher window.',
    effect: 'irreversible',
    availability: 'top-level',
    callerOrigins: [origins.main],
    confirmsInWindow: true,
    inputSchema: {
      type: 'object',
      properties: {
        revision: { type: 'integer' },
        op: { type: 'string', enum: ['replace', 'narrow', 'context'] },
      },
      required: ['revision', 'op'],
      additionalProperties: false,
    },
    slyData: { reads: ['editor_capability'] },
    async execute(args, { slyData }) {
      const { review } = await import('../editor.js');
      const secret = slyData.editor_capability;
      return review(args, await publicId(secret), secret);
    },
  });
}
