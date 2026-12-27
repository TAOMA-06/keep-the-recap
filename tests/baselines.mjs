// Fixed comparisons for the same 24 titles, captions and calls to action.
// A stale photo-use log and a single-pass keyword check, with no exceptions.
export const recorded = () => 'recap';
export function keyword(lines) {
  const copy = lines.join(' ');
  if (/\b(sponsor|sponsors|sponsorship|brand|partner|logo|advertise)\b/i.test(copy)) return 'sponsor';
  if (/\b(apply|register|registration|enrol|enroll|sign up|join|admission|book|reserve)\b/i.test(copy))
    return 'enroll';
  if (/\b(gallery|recap|photos|archive|memories|highlights)\b/i.test(copy)) return 'recap';
  return 'unsure';
}
