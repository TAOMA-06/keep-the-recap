/**
 * Placement Check · Apache-2.0 · a dependency-free check for same-origin HTML.
 * Place this file on the site that publishes the page. No cookies or response
 * bodies are forwarded to a coordinator by this module. Scripts in the inspected
 * page are disabled. Only use pages you trust and are authorized to load.
 */
export async function probeResponsiveImage({
  url,
  selector,
  expected,
  widths = [1280, 390],
  timeout = 10000,
  readContext,
}) {
  const page = new URL(url, location.href);
  if (
    page.origin !== location.origin ||
    page.username ||
    page.password ||
    !/^https?:$/.test(page.protocol)
  )
    throw Error('Use a page on this origin.');
  if (
    !selector ||
    !Array.isArray(widths) ||
    !widths.length ||
    widths.length > 8 ||
    !widths.every((w) => Number.isInteger(w) && w >= 240 && w <= 3840)
  )
    throw Error('Supply an image selector and between one and eight widths (240–3840).');
  async function atWidth(width) {
    const frame = document.createElement('iframe');
    frame.title = 'Checking image at ' + width + ' pixels';
    frame.setAttribute('sandbox', 'allow-same-origin');
    frame.setAttribute('aria-hidden', 'true');
    frame.width = String(width);
    frame.height = '960';
    frame.inert = true;
    frame.tabIndex = -1;
    frame.style.cssText = `position:fixed!important;left:-20000px!important;top:0!important;display:block!important;width:${width}px!important;max-width:none!important;height:960px!important;border:0!important;visibility:hidden!important;pointer-events:none!important`;
    const problem = (reason) => ({ width, status: 'unknown', reason });
    let timer;
    try {
      const observed = new Promise((resolve, reject) => {
        timer = setTimeout(() => reject(Error('Page or image timed out.')), timeout);
        frame.addEventListener('error', () => reject(Error('The page did not load.')), { once: true });
        // Establish the browsing context at its measured width before navigation.
        // A preload at the initial zero width can otherwise win a cache race.
        document.body.append(frame);
        if (frame.contentWindow?.innerWidth !== width) return resolve(problem('Viewport unavailable.'));
        frame.addEventListener(
          'load',
          async () => {
            try {
              const doc = frame.contentDocument;
              if (!doc || doc.URL !== page.href || frame.contentWindow.innerWidth !== width)
                return resolve(problem('Blocked, redirected or unexpected width.'));
              const matches = doc.querySelectorAll(selector);
              const image = matches[0];
              if (matches.length !== 1 || image.tagName !== 'IMG')
                return resolve(problem('Expected exactly one image.'));
              if (image.loading === 'lazy') image.loading = 'eager';
              // Picture selection can change after load. Wait for two stable reads
              // across layout cycles. A changing candidate never counts as a pass.
              let decoded = false;
              for (let attempt = 0; attempt < 4; attempt++) {
                image.getBoundingClientRect();
                await new Promise((done) => setTimeout(done, 36));
                const candidate = image.currentSrc;
                try {
                  await image.decode();
                } catch {
                  continue;
                }
                await new Promise((done) => setTimeout(done, 36));
                if (candidate && candidate === image.currentSrc && image.complete) {
                  decoded = true;
                  break;
                }
              }
              if (!decoded) return resolve(problem('Image could not be decoded.'));
              const box = image.getBoundingClientRect();
              const style = frame.contentWindow.getComputedStyle(image);
              if (
                !image.complete ||
                !image.naturalWidth ||
                !image.currentSrc ||
                !box.width ||
                !box.height ||
                style.opacity === '0' ||
                style.display === 'none'
              )
                return resolve(problem('No loaded image with a layout box.'));
              const actual = image.currentSrc;
              const desired = typeof expected === 'function' ? expected(width) : expected;
              const target = desired ? new URL(desired, page.href).href : null;
              const context = readContext ? readContext(doc) : undefined;
              resolve({
                width,
                currentSrc: actual,
                naturalWidth: image.naturalWidth,
                naturalHeight: image.naturalHeight,
                status: target ? (actual === target ? 'match' : 'mismatch') : 'observed',
                ...(target ? { expected: target } : {}),
                ...(readContext ? { context } : {}),
              });
            } catch {
              resolve(problem('The image or its context could not be read.'));
            }
          },
          { once: true },
        );
        frame.src = page.href;
      });
      return await observed;
    } catch (error) {
      return problem(error.message);
    } finally {
      clearTimeout(timer);
      frame.remove();
    }
  }
  const results = await Promise.all(widths.map(atWidth));
  return {
    url: page.href,
    checkedAt: new Date().toISOString(),
    verified: results.every((r) => r.status === 'match'),
    results,
  };
}
