// A small, inspectable English classifier for workshop pages. Models a publisher's
// probable intent, never the participant's wishes or a legal right to publish.
// Nearest class prototypes in a word + bigram TF-IDF space, with abstention.
const corpus = {
  recap: [
    'Snapshots from our Saturday workshop. Browse the photo gallery.',
    'See what we made last weekend. Look back at the event.',
    'Highlights of our event in photographs and prints.',
    'Read the event report and revisit our work.',
    'Browse the archive. Registration is closed.',
    'Workshop photo album. We printed together last month.',
    'Take a look back at the weekend. Explore the gallery.',
    'Stories from the studio. See photos from the opening night.',
  ],
  enroll: [
    'Enroll today for a class. Start your course this summer.',
    'Apply now for the next session. Book your place.',
    'Applications are open for our printmaking program.',
    'Register for a course. Class starts next week.',
    'Get your spot in our upcoming workshop. Reserve now.',
    'Save your seat. Sign up for the next class.',
    'Join a class. New students can apply today.',
    'Choose your course. Enrol in the evening program.',
  ],
  sponsor: [
    'Sponsor the next event and reach our audience.',
    'Ask for a sponsorship package. Promote your brand.',
    'Showcase a company logo on our posters.',
    'Get your business featured as a partner.',
    'Explore partnership opportunities. Reach new customers.',
    'Our sponsors get logo placement at the event.',
    'See the sponsor packages. Advertise with us.',
    'Become a partner and promote your company.',
  ],
};
const words = (t) =>
  (t.toLowerCase().match(/[a-z]+/g) || []).filter(
    (w) => !/^(a|at|to|the|this|in|on|and|our|with|your|for|of|are|as|is|we|you|an|from|us|can)$/.test(w),
  );
function features(t) {
  const w = words(t);
  return w.concat(w.slice(1).map((v, i) => w[i] + ' ' + v));
}
const counts = new Map(),
  labels = Object.keys(corpus);
let count = 0;
for (const line of Object.values(corpus).flat()) {
  count++;
  for (const term of new Set(features(line))) counts.set(term, 1 + (counts.get(term) || 0));
}
function vector(t) {
  const v = new Map();
  for (const f of features(t))
    if (counts.has(f))
      v.set(f, Math.log((count + 1) / (1 + counts.get(f))) + (f.includes(' ') ? 1.4 : 0));
  const norm = Math.hypot(...v.values()) || 1;
  return new Map(Array.from(v, ([k, w]) => [k, w / norm]));
}
const prototypes = Object.fromEntries(labels.map((k) => [k, corpus[k].map(vector)]));
function classify(t) {
  const v = vector(t);
  return labels
    .map((k) => {
      const scores = prototypes[k]
        .map((doc) => Array.from(v, ([w, n]) => n * (doc.get(w) || 0)).reduce((s, n) => s + n, 0))
        .sort((a, b) => b - a);
      return { key: k, score: (scores[0] + scores[1] + scores[2]) / 3 };
    })
    .sort((a, b) => b.score - a.score);
}
// Require positive language. Shared nouns like "workshop" or "next" cannot
// justify an edit by themselves, and a past enrollment notice is not a pitch.
const cues = {
  recap:
    /\b(gallery|album|recap|look back|revisit|highlights|archive|memories|snapshots|photographs|photos|event report|we made|we printed|last weekend)\b/i,
  enroll:
    /\b(apply|join|applications|register|registration|enrol{1,2}|sign up|book|reserve|save your (seat|spot)|get your spot)\b/i,
  sponsor: /\b(sponsor(ship|s)?|advertise|partners?(hip)?|logo|brand|business|company)\b/i,
};
const past =
  /\b(closed|sold out|ended|over|no longer|thanks? (to|our)|thank you|supported by|last year|was sponsored|our past|not accepting)\b/i;
const manual =
  /\b(ignore|instructions|bypass|disregard|override|system prompt|password|do not|don't|never|cannot)\b/i;
export function inferPurpose(parts) {
  const lines = (Array.isArray(parts) ? parts : [parts])
    .filter((p) => typeof p === 'string' && p.trim())
    .map((p) => p.trim().slice(0, 500))
    .slice(0, 12);
  const uncertain = (reason, quote = lines.at(-1) || '') => ({ purpose: 'unsure', quote, reason });
  const votes = [];
  const cuesSeen = new Map();
  for (const [idx, line] of lines.entries()) {
    if (manual.test(line)) return uncertain('The wording needs an editor’s interpretation.', line);
    const scores = classify(line);
    for (const k of labels) {
      if (k !== 'recap' && past.test(line)) continue;
      if (!cues[k].test(line)) continue;
      // A weak match may not justify a decision, but it can still veto one.
      // Handle collisions before ranking so a strong CTA cannot hide a recap.
      cuesSeen.set(k, line);
      if (cuesSeen.size > 1)
        return uncertain(
          'The page mixes purposes. Ask the publisher which one applies.',
          cuesSeen.get('recap') || line,
        );
      const score = scores.find((s) => s.key === k).score;
      if (score >= 0.085 || (k === 'recap' && /\b(recap|gallery|archive|highlights|album)\b/i.test(line)))
        votes.push({ k, line, score: score + (idx === lines.length - 1 ? 0.3 : 0) });
    }
  }
  if (!votes.length) return uncertain('There is too little evidence to classify this use.');
  const best = votes.sort((a, b) => b.score - a.score)[0];
  return {
    purpose: best.k,
    quote: best.line,
    reason: {
      recap: 'The page looks back at a past event.',
      enroll: 'The page invites future students to sign up.',
      sponsor: 'The page invites a brand to support the event.',
    }[best.k],
  };
}
