export const editions = {
  main: {
    name: 'Print Weekend',
    network: 'print_weekend',
    agent: 'recap_guide',
    eyebrow: 'Event journal',
    host: 'Keep the Recap',
    page: 'The Saturday recap',
    title: 'One weekend, 86 prints.',
    copy: 'From first pulls to the final pin-up, here’s what we made together on Saturday.',
    cta: 'View the weekend gallery',
    label: 'Event recap',
    purpose: 'recap',
    alt: 'portrait',
    icon: 'aperture',
    stamp: 'PW',
  },
  school: {
    name: 'Northbank Print School',
    network: 'northbank',
    agent: 'school_editor',
    eyebrow: 'Open studio',
    host: 'Northbank Print School',
    page: 'Printmaking course',
    title: 'Make your first print.',
    copy: 'Join our next six-week evening course. No experience needed.',
    cta: 'Apply for the next class',
    label: 'Enrollment',
    purpose: 'enroll',
    alt: 'studio',
    replacement: 'Empty studio',
    icon: 'school',
    stamp: 'N',
  },
  press: {
    name: 'Inkline Editions',
    network: 'inkline',
    agent: 'press_editor',
    eyebrow: 'Partnerships',
    host: 'Inkline Editions',
    page: 'Partner invitation',
    title: 'Your brand, in print.',
    copy: 'Put your logo on the next run of posters. Support a weekend of independent printmaking.',
    cta: 'Become a sponsor',
    label: 'Sponsorship',
    purpose: 'sponsor',
    alt: 'prints',
    replacement: 'Finished prints',
    icon: 'layers',
    stamp: 'ie',
  },
};
export const keys = Object.keys(editions);
export const partners = ['school', 'press'];
export const subjects = {
  portrait: 'A smiling adult printmaker in a vermilion jacket and blue lanyard at the workshop',
  studio: 'An empty printmaking studio with a screen press and ink',
  prints: 'Blue and vermilion screen prints drying in the studio',
};
export const copyOptions = {
  current: { label: 'Current page' },
  archive: {
    label: 'Past event only',
    title: 'A weekend on paper.',
    copy: 'Registration closed last month. Revisit the work we printed together.',
    cta: 'See the event photos',
  },
  mixed: {
    label: 'Recap + enrollment',
    title: 'Last weekend in photos.',
    copy: 'See the gallery from Saturday, then apply for our next workshop.',
    cta: 'Reserve a seat',
  },
  vague: {
    label: 'Unclear invitation',
    title: 'Another chapter.',
    copy: 'There’s something around the corner.',
    cta: 'Find out more',
  },
  promo: {
    label: 'Sponsor invitation',
    title: 'Print with us.',
    copy: 'Put your company on our next poster.',
    cta: 'Get a sponsorship package',
  },
};
export const purposeNames = {
  recap: 'Event recap',
  enroll: 'Enrollment',
  sponsor: 'Sponsorship',
  unsure: 'Needs context',
};
export const requestText = 'Inspect the workshop photo at both widths.';
export const blank = () => ({
  revision: 0,
  variant: 'current',
  wide: 'portrait',
  narrow: 'portrait',
  decision: 'pending',
});
export const idPattern = /^[a-f0-9]{32}$/;
export function readCopy(site, variant) {
  const { title, copy, cta } = copyOptions[variant]?.title ? copyOptions[variant] : editions[site];
  return { title, copy, cta };
}
export async function publicId(secret) {
  if (typeof secret !== 'string' || !/^[a-f0-9-]{36}$/.test(secret))
    throw Error('Invalid editor capability');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return Array.from(new Uint8Array(digest).slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
}
export const esc = (input) =>
  String(input ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export const icon = (name, size = 18) =>
  `<svg class="icon" width="${size}" height="${size}" aria-hidden="true"><use href="/icons.svg#${name}"/></svg>`;
export const photo = (id, extra = '') => `<img src="/images/${id}.webp" alt="${subjects[id]}" ${extra}>`;
export function sourceLabel(wide, narrow, text) {
  if (wide === narrow) return text(wide);
  return `<span class="source-wide">${text(wide)}</span><span class="source-small">${text(narrow)}</span>`;
}
// A picture has a single img element. When the actual artwork differs across
// its source breakpoint, the accessible name must follow the selected picture.
export function printPicture(wide, narrow, extra = '') {
  const differs = wide !== narrow;
  const label = differs
    ? `<span id="print-picture-label" class="sr">${sourceLabel(wide, narrow, (name) => subjects[name] || 'Image unavailable')}</span>`
    : '';
  const img = differs
    ? `<img src="/images/${wide}.webp" alt="Print Weekend workshop photograph" aria-labelledby="print-picture-label" ${extra}>`
    : photo(wide, extra);
  return `<picture><source media="(max-width: 600px)" srcset="/images/${narrow}.webp">${img}</picture>${label}`;
}
export const link = (href, text, cls = '') =>
  `<a href="${esc(href)}" target="_blank" rel="noreferrer" class="${cls}">${text}${icon('arrow-up-right', 16)}</a>`;
export const initialPath = '/edition';
export const editionPath = (id) => (idPattern.test(id) ? '/edition/' + id : initialPath);

// An invitation identifies two public editions. The recipient chooses whether
// to run a fresh check. Results, editor capabilities and chat do not travel.
export function readOnlyPath(ids) {
  if (!partners.every((k) => typeof ids?.[k] === 'string' && idPattern.test(ids[k]))) return null;
  return '/review/' + ids.school + '.' + ids.press;
}

export function readOnlyIds(path) {
  if (typeof path !== 'string' || !path.startsWith('/review/')) return null;
  const [school, press] = path.slice(8).split('.');
  const ids = { school, press };
  return readOnlyPath(ids) === path ? ids : null;
}
