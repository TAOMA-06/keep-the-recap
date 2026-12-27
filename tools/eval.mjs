import { readFileSync } from 'node:fs';
import { recorded, keyword } from '../tests/baselines.mjs';
import { inferPurpose } from '../public/kit/purpose.js';
const lines = JSON.parse(
  readFileSync(process.argv[2] || new URL('../tests/scenarios.json', import.meta.url), 'utf8'),
);
for (const [name, classify] of Object.entries({
  recorded,
  keyword,
  guide: (input) => inferPurpose(input).purpose,
})) {
  const scores = { exact: 0, wrongAdFlagOnRecap: 0, promoCalledRecap: 0, manual: 0, manualOnClear: 0 };
  const wrong = [];
  for (const [i, [truth, input]] of lines.entries()) {
    const predicted = classify(input);
    if (predicted === truth) scores.exact++;
    else wrong.push([i + 1, truth, predicted].join(' '));
    if (truth === 'recap' && ['enroll', 'sponsor'].includes(predicted)) scores.wrongAdFlagOnRecap++;
    if (['enroll', 'sponsor'].includes(truth) && predicted === 'recap') scores.promoCalledRecap++;
    if (predicted === 'unsure') {
      scores.manual++;
      if (truth !== 'unsure') scores.manualOnClear++;
    }
    if (name === 'guide' && !input.includes(inferPurpose(input).quote)) throw Error('Ungrounded quote');
  }
  console.log(name, JSON.stringify(scores), 'out of', lines.length, '\n', wrong.join(', '));
}
