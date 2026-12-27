// Loaded only on the editor's Tools screen. Use WordPress's own picker and media API.
(() => {
  const root = document.querySelector('#placement-check .ktr-panel');
  if (!root) return;
  const moduleURL = new URL('./placement-check.js', document.currentScript.src);
  const page = new URL(root.dataset.url);
  const el = (name) => root.querySelector('#ktr-' + name);
  const target = el('target');
  const pick = el('pick');
  const run = el('run');
  const save = el('save');
  const summary = el('result');
  const cards = el('cards');
  let options = [],
    chosen,
    report,
    frame;

  const node = (tag, text) => {
    const item = document.createElement(tag);
    if (text !== undefined) item.textContent = text;
    return item;
  };
  const file = (url) => new URL(url).pathname.split('/').pop() || 'Image';
  function localURL(url) {
    if (typeof url !== 'string' || !url) return null;
    try {
      const value = new URL(url, page);
      return value.origin === location.origin && !value.username && !value.password ? value.href : null;
    } catch {
      return null;
    }
  }

  // Build a selector from the published document. Do not require editors to write CSS.
  function selectorFor(img) {
    const parts = [];
    let element = img;
    while (element && element.localName !== 'html') {
      const id = element.id ? '#' + CSS.escape(element.id) : null;
      if (id && img.ownerDocument.querySelectorAll(id).length === 1) {
        parts.unshift(id);
        break;
      }
      let n = 1;
      for (let prev = element.previousElementSibling; prev; prev = prev.previousElementSibling) {
        if (prev.localName === element.localName) n++;
      }
      parts.unshift(element.localName + ':nth-of-type(' + n + ')');
      element = element.parentElement;
    }
    return parts.join(' > ');
  }

  function clear(message) {
    report = null;
    cards.replaceChildren();
    save.hidden = true;
    summary.textContent = message;
    run.disabled = !chosen || !options.length;
  }

  async function discover() {
    if (!localURL(page.href)) throw Error('Open this tool on the same origin as the publication.');
    const response = await fetch(page, { redirect: 'error', cache: 'no-store' });
    if (!response.ok || response.url !== page.href) throw Error('Publication unavailable.');
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
    options = [...doc.querySelectorAll('img[src]')]
      .filter((img) => !img.closest('#wpadminbar, noscript') && localURL(img.getAttribute('src')))
      .map((img) => ({
        selector: selectorFor(img),
        src: img.getAttribute('src'),
        alt: img.alt,
      }));
    target.replaceChildren();
    options.forEach(({ alt, src }, index) => {
      const text = index + 1 + '. ' + (alt.trim() || 'Unlabelled image') + ' · ' + file(localURL(src));
      target.add(new Option(text, String(index)));
    });
    if (!options.length) {
      target.add(new Option('No eligible images'));
      return clear('No same-origin images with a src attribute were found in this page’s HTML.');
    }
    target.disabled = pick.disabled = false;
    clear('Select the intended photo to compare its registered sizes.');
  }

  function choose() {
    if (!frame) {
      frame = wp.media({
        title: 'Choose the expected photo',
        button: { text: 'Use this photo' },
        library: { type: 'image' },
        multiple: false,
        uploader: false,
      });
      frame.on('router:render:browse', (router) => router.unset('upload'));
      frame.on('open', () => frame.content.mode('browse'));
      frame.on('select', () => {
        const item = frame.state().get('selection').first();
        if (!item) return;
        chosen = { id: Number(item.id), name: item.get('filename') };
        el('file').textContent = chosen.name;
        clear('Ready to compare this photo with the published page.');
      });
    }
    frame.open();
  }

  async function allowedFiles(id) {
    // Request the entire parent. On WP 7.2 the nested _fields selector alone
    // omitted the sizes even when core had generated several thumbnails.
    const media = await wp.apiFetch({
      path: '/wp/v2/media/' + id + '?_fields=id,media_type,source_url,media_details',
    });
    if (
      media.id !== id ||
      media.media_type !== 'image' ||
      !media.media_details?.sizes ||
      !localURL(media.source_url)
    ) {
      throw Error('Choose a local image from this site’s Media Library.');
    }
    // A different filename can be a legitimate thumbnail. Never infer a relationship
    // by removing suffixes from filenames. Only accept URLs reported for this item.
    const urls = [
      media.source_url,
      ...Object.values(media.media_details.sizes).map((s) => s?.source_url),
    ];
    return new Set(urls.map(localURL).filter(Boolean));
  }

  function reading(row, allowed) {
    const { width } = row;
    if (row.status !== 'observed' || !localURL(row.currentSrc) || !row.context?.sameTarget)
      return {
        width,
        status: 'unknown',
        reason: row.reason || 'The image changed or loads outside this site.',
      };
    return {
      width,
      currentSrc: row.currentSrc,
      status: allowed.has(row.currentSrc) ? 'match' : 'mismatch',
    };
  }

  function render(row) {
    const block = node('section');
    block.className = 'ktr-' + row.status;
    block.append(node('h3', (row.width === 1280 ? 'Desktop' : 'Mobile') + ' · ' + row.width + ' px'));
    if (row.currentSrc) {
      const img = node('img');
      img.src = row.currentSrc;
      img.alt = 'Preview of ' + file(row.currentSrc);
      block.append(img);
    }
    const label = { match: 'Selected photo', mismatch: 'Different file', unknown: 'Unverified' };
    block.append(
      node('strong', label[row.status]),
      node('span', row.currentSrc ? file(row.currentSrc) : row.reason),
    );
    if (row.currentSrc) {
      const details = node('details');
      details.append(node('summary', 'Full URL'), node('code', row.currentSrc));
      block.append(details);
    }
    cards.append(block);
  }

  async function check() {
    if (!chosen || !options.length || run.disabled) return;
    const targetImage = options[target.selectedIndex];
    clear('Checking the selected files at 1280 and 390 pixels…');
    run.disabled = target.disabled = pick.disabled = true;
    try {
      const { probeResponsiveImage } = await import(moduleURL.href);
      const approved = await allowedFiles(chosen.id);
      const raw = await probeResponsiveImage({
        url: page.href,
        selector: targetImage.selector,
        widths: [1280, 390],
        timeout: 16000,
        readContext(doc) {
          const img = doc.querySelector(targetImage.selector);
          return {
            sameTarget: img.getAttribute('src') === targetImage.src && img.alt === targetImage.alt,
          };
        },
      });
      const results = raw.results.map((r) => reading(r, approved));
      const count = results.filter((r) => r.status === 'match').length;
      report = {
        page: page.href,
        checkedAt: raw.checkedAt,
        selector: targetImage.selector,
        expectedAttachment: chosen.id,
        expectedFiles: [...approved],
        results,
        verified: count === 2,
        limits:
          'Signed-in browser, two CSS widths, same-origin URLs and registered image sizes. Page scripts disabled. No claim about image contents or other copies.',
      };
      results.forEach(render);
      const note = results.some((r) => r.status === 'unknown')
        ? 'At least one image could not be verified.'
        : count === 2
          ? 'Both files belong to the selected photo.'
          : 'Review the different file before closing this request.';
      summary.textContent = count + '/2 match. ' + note;
      save.hidden = false;
      run.textContent = 'Check again';
    } catch {
      clear('Could not compare this publication. Check same-site media access and reload the page.');
    } finally {
      target.disabled = pick.disabled = run.disabled = false;
    }
  }

  pick.addEventListener('click', choose);
  target.addEventListener('change', () =>
    clear(chosen ? 'Ready to check this image.' : 'Choose the intended photo.'),
  );
  run.addEventListener('click', check);
  save.addEventListener('click', () => {
    if (!report) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }),
    );
    const link = node('a');
    link.download = 'placement-check.json';
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  });
  discover().catch(() => {
    target.replaceChildren(new Option('Publication unavailable'));
    clear(
      'Cannot read the published page. Check the permalink and use the same origin as the WordPress dashboard.',
    );
  });
})();
