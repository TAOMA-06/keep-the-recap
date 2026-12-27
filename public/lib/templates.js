import { editions, icon, photo, esc, link, keys } from './editions.js';
export const brand = `<a href="/" class="brand"><img src="/mark.svg" alt="" width="33" height="33">Keep the Recap</a>`;
export const badge = (k) =>
  `<span class="badge ${k}" aria-hidden="true">${k === 'school' ? '<span>N</span>' : k === 'main' ? '<i></i><i></i><i></i>' : '<b>ie</b>'}</span>`;
export function masthead(k) {
  return `<span class="masthead">${badge(k)}${editions[k].name}</span>`;
}
export function homePreview(k) {
  const e = editions[k];
  return `<button type="button" class="snapshot ${k}" data-preview="${k}" aria-label="Preview the original ${e.name} placement">
   <span class="preview-top">${masthead(k)}${icon('maximize-2', 15)}</span>
   <span class="composition"><span class="typeprint">${e.title}</span> ${photo('portrait')}</span>
 </button>`;
}
export function intro(shared = false) {
  return `<section class="hero wrap">
    <div class="story">
      <span class="eyebrow"><span class="dash"></span> ${shared ? 'Shared review · Read only' : 'Photo consent review'}</span>
      <h1>Keep me in the recap.<br><em>Take me out of the ads.</em></h1>
      <p>${shared ? 'Someone shared three workshop pages with you. Check what they show now. This link lets you read the pages without editing them.' : 'One photo from Print Weekend ended up on three sites. Check how each site uses it and ask for changes where it counts.'}</p>
      <div class="hero-actions"><button class="primary large" data-act="begin">${shared ? 'Recheck live pages' : 'Review photo uses'} ${icon('arrow-right', 21)}</button>
        ${shared ? `<a class="plain" href="/">${icon('arrow-up-right', 18)} Try the editable demo</a>` : `<button class="plain" data-act="about">${icon('circle-help', 18)} How it works</button>`}</div>
    </div>
    <figure class="print"><div class="mat">${photo('portrait', 'fetchpriority="high" width="1536" height="1024"')}<div class="focus-marks" aria-hidden="true"><i></i><i></i><i></i><i></i></div></div>
      <figcaption><span>Print Weekend <i>/</i> Saturday session</span><span class="code">PW_024</span></figcaption>
    </figure>
  </section>
  <section class="snapshots wrap" aria-labelledby="uses">
    <div class="section-bar"><h2 id="uses">Where the photo went</h2><span>${icon('archive', 16)} All three originally filed as <strong>event recap</strong></span></div>
    <div class="grid-three">${keys.map(homePreview).join('')}</div>
    <div class="snapshot-note">${icon('lock-keyhole', 15)} These are original previews. Partner sites are contacted only with your permission.</div>
  </section>`;
}
export const closeButton = `<button type="button" data-close class="square" aria-label="Close">${icon('x', 20)}</button>`;
export const assistantHead = `<div class="utility"><button class="square" id="settings" data-act="settings" aria-label="AI model settings" title="AI model settings">${icon('sliders-horizontal', 19)}</button>
   <button class="outline assistant-launch" data-act="chat" aria-label="Ask assistant">${icon('message-circle', 18)}<span>Ask assistant</span></button></div>`;
export const foot = `<footer><div class="wrap footline">
  <span>Fictional workshop · AI-generated photography</span>
  <div><a href="/agent-manifest.json" target="_blank" rel="noreferrer">Agent manifest ${icon('arrow-up-right', 14)}</a>${link('https://github.com/TAOMA-06/keep-the-recap', 'Source code')}<a href="/kit/">Page checker</a></div>
</div></footer>`;
export function nav(active = 'home') {
  return `<header class="bar"><div class="wrap top">
   ${brand}<nav aria-label="Main"><a ${active === 'home' ? 'aria-current="page"' : ''} href="/">Photo review</a><a ${active === 'kit' ? 'aria-current="page"' : ''} href="/kit/">Page checker</a></nav>
   ${active === 'kit' ? '<a href="/" class="outline back-home">' + icon('arrow-left', 17) + ' Photo review</a>' : assistantHead}
  </div></header>`;
}
export function assistantUI(main) {
  const examples = main
    ? ['Check the photo on all three sites.', 'Which use should stay?', 'Why does mobile still show me?']
    : ['Check this photo at both widths.', 'What is the photo used for?', 'Can you remove every copy?'];
  return `<dialog id="assistant" aria-labelledby="agent-title" class="drawer"><div class="drawer-body">
    <header><div class="compact"><img src="/mark.svg" alt="" width="26" height="26"><h2 id="agent-title">Photo assistant</h2></div>${closeButton}</header>
    <button class="model-label" data-act="settings">${icon('sliders-horizontal', 16)} <span id="model-name">Guided mode · no key</span> ${icon('chevron-right', 16)}</button>
    <div class="messages" role="log" aria-label="Chat messages">
      <div class="bubble">${main ? 'I can check the journal, ask the two publishers how they use the photo, and tell you what needs review.' : 'I can inspect this publication’s photo and the text around it at two screen widths.'}</div>
      <div class="suggestions">${examples.map((s) => `<button data-query="${esc(s)}">${esc(s)} ${icon('arrow-up-right', 15)}</button>`).join('')}</div>
    </div>
    <form id="ask"><label class="sr" for="question">Message the assistant</label>
       <textarea rows="2" placeholder="Ask about this photo…" id="question" required maxlength="600" data-agent-check="input"></textarea>
       <button type="submit" class="primary square" aria-label="Send message" data-agent-check="send">${icon('arrow-right', 20)}</button></form>
    <small id="privacy-label">A rules-based guide with on-site text analysis. Use only demo data.</small>
  </div></dialog>
  <dialog id="models" aria-labelledby="model-title"><form class="dialog-content" id="choose-model">
    <header><h2 id="model-title">AI model settings</h2>${closeButton}</header>
    <p>Guided mode uses a rules-based planner on this site and a small text classifier in your browser. For open-ended questions, choose an OpenAI-compatible provider that supports tool calls, streaming and browser requests.</p>
    <label>Router base URL<input type="url" id="router" required value="https://api.openai.com/v1" spellcheck="false"></label>
    <label>Model<input type="text" id="model" required value="gpt-4.1-mini" spellcheck="false"></label>
    <label>API key<input type="password" autocomplete="off" id="api-key" data-agent-check="key" placeholder="Paste a temporary provider key" required></label>
    <small>Only use a provider you trust. It receives the key, chat, instructions and tool results and may bill you. The key stays in memory on this page. Guided checks always run without it.</small>
    <div role="alert" id="key-error"></div><div class="row"><button class="outline" type="button" data-act="default-model">Use guided mode</button><button class="primary" data-agent-check="key-save">Save and start</button></div>
  </form></dialog>`;
}
