import {
  editions,
  readCopy,
  esc,
  icon,
  photo,
  link,
  printPicture,
  sourceLabel,
} from '../public/lib/editions.js';
import { nav, foot, intro, masthead, assistantHead, assistantUI } from '../public/lib/templates.js';
import { kitHTML } from './tool-page.mjs';

function publication(site, state, home, origins) {
  const e = editions[site],
    current = readCopy(site, state.variant);
  const journal = site === 'main';
  const attrs = 'data-photo fetchpriority="high" width="1536" height="1024"';
  const picture =
    site === 'press'
      ? printPicture(state.wide, state.narrow, attrs)
      : `<picture>${photo(state.wide, attrs)}</picture>`;
  const labels = { portrait: 'Workshop floor', prints: 'Final editions', studio: 'Open studio' };
  return `<div class="publication ${site}" data-publication="${site}" data-revision="${state.revision}" data-decision="${state.decision}" data-variant="${state.variant}">
    <header class="pub-header wrap"><a href="/">${masthead(site)}</a>${home ? assistantHead : `<span class="pub-folio">${e.eyebrow} <i></i> Edition ${String(state.revision + 1).padStart(2, '0')}</span>`}</header>
    <main id="content" class="wrap">
      <div class="spread">
        <section class="pub-copy">
          <span class="eyebrow">${e.eyebrow} / Print Weekend</span>
          <h1 data-headline>${esc(current.title)}</h1><p data-copy>${esc(current.copy)}</p>
          <a class="primary" href="#read"><span data-cta>${esc(current.cta)}</span>${icon('arrow-down-right', 19)}</a>
        </section>
        <figure>${picture}
         <figcaption><span>Print Weekend / ${sourceLabel(state.wide, state.narrow, (photo) => labels[photo])}</span>
           <span>${sourceLabel(state.wide, state.narrow, (photo) => (photo === 'portrait' ? 'PW_024' : 'Alternate image'))}</span></figcaption></figure>
      </div>
      <section class="story-end" id="read">
        <div><span class="eyebrow">${journal ? 'In the studio' : 'Publication notes'}</span>
          <h2>${journal ? 'The day in ink.' : site === 'school' ? 'A place to learn.' : 'Supporting local print.'}</h2>
          <p>${journal ? 'On Saturday we met at the long table, mixed two inks and made a wall of prints. These are the last pulls of the day.' : 'This fictional page is part of a photo consent demonstration. No applications, payments or personal details are collected here.'}</p>
          ${link(origins.main, 'Open the photo review', 'outline')}</div>
        ${journal ? photo('prints', 'loading="lazy"') : '<aside><strong>About this edition</strong><p>This page belongs to ' + e.name + '. The editor can change the photo independently of the event journal. Switch between a wide screen and a phone to check the published version.</p></aside>'}
      </section>
    </main>
    <footer><div class="wrap footline"><span>Fictional publication · AI-generated photography</span><div>${link('/agent-manifest.json', 'Agent manifest')}${link(origins.main + '/kit/', 'Page checker')}</div></div></footer>
  </div>`;
}
export function page(site, mode, state, origins) {
  const shared = mode === 'shared',
    home = mode === 'home' || shared,
    kit = mode === 'kit',
    main = site === 'main';
  const title = kit
    ? 'Page checker · Keep the Recap'
    : main && home
      ? shared
        ? 'Shared review · Keep the Recap'
        : 'Keep the Recap — A photo consent review'
      : editions[site].name + ' · ' + editions[site].page;
  const desc =
    'Keep a workshop portrait in its original story while asking independent publishers to replace it in ads.';
  const content = kit
    ? nav('kit') + kitHTML() + foot
    : main && home
      ? nav() + `<main id="content">${intro(shared)}</main>` + foot
      : publication(site, state, home, origins);
  // Render the controls visibly pending until their listeners are attached.
  // Only wrap generated page buttons. Native links remain immediately usable.
  const initial =
    home || kit ? content.replaceAll('<button ', '<button disabled data-starting ') : content;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${title}</title><meta name="description" content="${desc}"><meta name="theme-color" content="#faf9f5">
    <meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:image" content="${origins[site]}/images/portrait.webp">
    <link rel="icon" href="/mark.svg"><link rel="preload" href="/fonts/dm.woff2" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="/style.css?v=6">${kit ? '<link rel="stylesheet" href="/kit/kit.css">' : ''}
    ${home ? '<link rel="modulepreload" href="/runtime/engine.js"><script type="module" src="/app.js?v=6"></script>' : kit ? '<script type="module" src="/kit/lab.js?v=5"></script>' : ''}
  </head><body><a class="skip" href="#content">Skip to content</a>${home || kit ? '<noscript><p class="wrap">Enable JavaScript to use the interactive checks.</p></noscript>' : ''}${initial}
    ${home ? assistantUI(main) : ''}
    <dialog id="modal" aria-labelledby="modal-title"></dialog>
    <div role="status" id="toast"></div>
  </body></html>`;
}
