import { icon, esc, link, printPicture } from '../public/lib/editions.js';
const snippet = `import { probeResponsiveImage } from './placement-check.js';

const check = await probeResponsiveImage({
  url: '/event/story',
  selector: 'picture img[data-photo]',
  expected: '/images/prints.webp',
  widths: [1280, 390]
});

console.table(check.results);
if (!check.verified) console.warn('Review this placement.');`;

export function kitSample(mode) {
  const file = mode === 'fixed' ? 'prints' : mode === 'missing' ? 'absent' : 'portrait';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Responsive print · Sample publication</title><link rel="icon" href="/mark.svg"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/kit/kit.css"></head>
  <body class="sample-page"><main><h1>Print Weekend</h1>${printPicture('prints', file, 'data-photo')}<p>This example uses a separate image at 600 pixels and below.</p></main></body></html>`;
}
export function kitHTML() {
  return `<main class="wrap toolkit" id="content">
   <section class="kit-hero"><div><span class="eyebrow"><span class="dash"></span> Open source · Browser tool</span>
     <h1>Did the image <em>really change?</em></h1>
     <p>Check what a browser actually loads at different widths. A page can keep a separate mobile photo long after the main image changes.</p>
   </div><a class="primary" href="/kit/placement-check.js" download>${icon('download', 18)} Download checker</a></section>
   <section class="lab" aria-label="Responsive image experiment">
     <div class="lab-controls">
       <h2>Try a sample page</h2>
       <p>Every version is meant to show the finished prints at both sizes.</p>
       <div class="options" role="group" aria-label="Choose an example">
       ${[
         ['legacy', 'Old mobile photo', 'A separate source still selects the portrait.'],
         ['fixed', 'Both images updated', 'The two sources now agree.'],
         ['missing', 'Missing file', 'The narrow image returns a 404.'],
       ]
         .map(
           ([id, label, copy]) =>
             `<button class="experiment" aria-pressed="${id === 'legacy'}" data-mode="${id}"><span class="choice-mark"></span><span><strong>${label}</strong><small>${copy}</small></span></button>`,
         )
         .join('')}
       </div>
       <button id="check" class="primary">${icon('scan-eye', 18)} Check this page</button>
     </div>
     <div class="lab-output">
       <div class="row"><div class="eyebrow">Browser results</div><span role="status" id="lab-state">Checking…</span></div>
       <div class="screens" id="examples"></div>
       <div class="row"><a class="text-link" href="/kit/sample/legacy" target="_blank" rel="noreferrer" id="sample-link">Open sample ${icon('arrow-up-right', 16)}</a><button id="raw" class="text-link" aria-expanded="false" aria-controls="sample-json">${icon('braces', 16)} View JSON</button></div>
       <pre id="sample-json" hidden></pre>
     </div>
   </section>
   <section class="editor-trial" aria-labelledby="editor-trial">
     <div><span class="eyebrow"><span class="dash"></span> For WordPress editors</span>
       <h2 id="editor-trial">Check a post without code</h2>
       <p>Open <strong>Check images</strong> under <strong>Inkline mobile gap</strong> and choose <strong>prints</strong> in the Media Library. The plugin recognizes WordPress thumbnails of the same photo.</p>
     </div>
     <div class="trial-actions">${link('https://playground.wordpress.net/?blueprint-url=https%3A%2F%2Fraw.githubusercontent.com%2FTAOMA-06%2Fkeep-the-recap%2F8494fb1092156f95297cc1b9061b7baa56f19f20%2Fintegrations%2Fwordpress%2Flab%2Fplacement-check-playground.zip', 'Try in Playground', 'outline')}
       ${link('https://github.com/TAOMA-06/keep-the-recap/tree/main/integrations/wordpress', 'Plugin and setup', 'text-link')}
     </div>
   </section>
   <section class="install">
     <div><span class="eyebrow"><span class="dash"></span> Integration</span><h2>Use it on your site</h2>
       <ol class="steps">
         <li>Serve <a href="/kit/placement-check.js" download>placement-check.js</a> from your own site. No package install or API key required.</li>
         <li>Choose a trusted page on the same origin, one image selector and the expected file. Run this in a module after the page loads.</li>
         <li>Review all widths. An undecodable image, blocked frame or missing selector stays unverified.</li>
       </ol>
       <div class="compact">${link('https://github.com/TAOMA-06/keep-the-recap/blob/main/docs/checker.md', 'Read the integration guide', 'outline')}</div>
     </div>
     <div class="codebox"><div class="row"><span>example.js</span><button class="text-link" id="copy-example">${icon('copy', 15)} Copy</button></div><pre><code id="snippet">${esc(snippet)}</code></pre></div>
   </section>
   <div class="scope-note">${icon('info', 19)}<p><strong>What it proves.</strong> The checker opens script-disabled, same-origin frames and compares each decoded image’s <code>currentSrc</code> with an expected URL. It checks a layout box, not pixel identity, visibility through overlays, CSS backgrounds, caches elsewhere or copies on other sites. Use versioned asset URLs. JS-rendered pages need a server-rendered equivalent.</p></div>
   <section class="copy-lab"><div>
     <span class="eyebrow"><span class="dash"></span> Optional companion</span><h2>Read the words beside it</h2>
     <p>Try the same English purpose classifier used in this demo. Each line represents one heading, paragraph or button. It runs here in your browser. Unclear or mixed messages go to an editor.</p>
     <a class="text-link" href="/kit/purpose.js" download>${icon('download', 16)} Download classifier</a>
   </div><div class="composer"><label for="copy-test">Page text</label>
     <textarea id="copy-test" maxlength="700" rows="3">Your brand, in print.
Become a sponsor</textarea>
     <div class="compact"><button data-sample="archive">Past event</button><button data-sample="mixed">Mixed use</button><button data-sample="promo">Promotion</button></div>
     <div id="meaning" role="status"></div>
   </div></section>
 </main>`;
}
