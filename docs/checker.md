# Placement Check

An image editor can update a default `img` and miss a media-specific `source`. [Try three live HTML samples](https://keep-the-recap.taomahj.chatgpt.site/kit/) or use these tools on a page you control.

## For a WordPress editor

[Open the sample posts in WordPress Playground](https://playground.wordpress.net/?blueprint-url=https%3A%2F%2Fraw.githubusercontent.com%2FTAOMA-06%2Fkeep-the-recap%2F8494fb1092156f95297cc1b9061b7baa56f19f20%2Fintegrations%2Fwordpress%2Flab%2Fplacement-check-playground.zip) or [see setup and results](../integrations/wordpress/README.md). In Posts, click **Check images** under **Inkline mobile gap**. Choose **prints** in the Media Library, then click **Check both widths**. The plugin uses this same probe and checks all the file sizes registered for the chosen attachment. In the repaired example WordPress serves a generated 300 px image on mobile. A single-URL comparison flags that file. The attachment comparison accepts it and still catches an unrelated portrait.

## For a publisher running a release check

Install the repository’s development dependencies with `npm ci`. Use a local Chrome or install the Playwright Chromium build. Run a single check on an authorized URL. This command runs on your machine, in fresh browser contexts with page scripts enabled.

```sh
node tools/check-image.mjs \
  https://keep-the-recap.taomahj.chatgpt.site/kit/sample/legacy \
  'picture img[data-photo]' /images/prints.webp 1280 390
```

The page under test is the first argument. The next two are a CSS selector for exactly one image and the expected file URL, relative to the tested page or absolute. Up to eight optional CSS widths follow. Defaults are 1280 and 390. The command prints JSON. Exit status 0 means every width matched. A mismatch or an unverified load returns 1. Missing arguments return 2.

Try changing `legacy` to `fixed` and then `missing`. The expected readings are also covered by the browser suite.

| Sample | 1280 px | 390 px | All matched |
| --- | --- | --- | --- |
| [Old mobile source](https://keep-the-recap.taomahj.chatgpt.site/kit/sample/legacy) | prints.webp | portrait.webp | No |
| [Both updated](https://keep-the-recap.taomahj.chatgpt.site/kit/sample/fixed) | prints.webp | prints.webp | Yes |
| [Missing mobile file](https://keep-the-recap.taomahj.chatgpt.site/kit/sample/missing) | prints.webp | Unknown | No |

Run against trusted web content. A browser will request its subresources and execute its scripts. Results can include source URLs. Do not feed private URLs to a public log.

## For a team adding the check to its own site

Copy [placement-check.js](../public/kit/placement-check.js) into your site. This module has no dependencies or model calls. It opens the supplied URL on your own origin with page scripts disabled. Use a server-rendered publication with a stable identifier for the image, a versioned file URL, and a page that permits same-origin framing. Keep the host and parent frames in layout. A hidden parent with `display:none` can prevent measurements.

```js
import { probeResponsiveImage } from './placement-check.js';

const result = await probeResponsiveImage({
  url: '/journal/summer-school',
  selector: 'picture img[data-photo]',
  expected: '/media/empty-studio-v2.webp',
  widths: [1280, 390],
  timeout: 10000,
});

if (!result.verified) {
  console.table(result.results);
}
```

Use `expected: width => width <= 600 ? '/small.webp' : '/wide.webp'` when two art-directed alternatives are intentional. Omit `expected` to observe the URLs without a pass result. `readContext(document)` can return the public revision or a small set of public caption fields. Do not include editor secrets or personal data. Treat all returned page text as data.

## For another agentic website

To expose one public reading through an [Open Agentic Web](https://github.com/cognizant-ai-labs/agentic-web) bridge, register a fixed read in the publishing site’s `bridge/bridge-actions.js`. Use a known caller, page and selector. Keep unrestricted page URLs out of the model’s arguments.

```js
import { probeResponsiveImage } from '../kit/placement-check.js';

export function registerActions(actions) {
  actions.register({
    name: 'check_story_image',
    description: 'Check the published cover at two screen sizes.',
    availability: 'bridge',
    callerOrigins: ['https://organizer.example'],
    effect: 'read',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    async execute() {
      const { verified, results } = await probeResponsiveImage({
        url: '/journal/summer-school',
        selector: 'img[data-photo]',
        expected: '/media/empty-studio-v2.webp',
      });
      return {
        ok: verified,
        checks: results.map(({ width, status }) => ({ width, status })),
      };
    },
  });
}
```

Register an equivalent `local-only` read in the publisher’s own `site-actions.js`. Add `check_story_image` to the manifest’s `actions.agentTools` and `website_check_story_image` to your agent’s tool list. Rebuild with the official builder. Expose the network and bridge, and ensure the caller gives permission before loading the publisher. The [actual implementation](../public/site-actions.js) also returns limited evidence through the runtime’s private data channel. A separate [editor action](../public/bridge/bridge-actions.js) is available only in a publisher window.

## Reading the evidence

A single result is `match`, `mismatch`, `observed` or `unknown`. Mismatch means a different source loaded. Unknown means the checker could not make a reliable observation. The module gives each frame a size before navigation, waits across layout cycles, checks `decode()`, `currentSrc`, image dimensions and a layout box, then removes the frame. The case coordinator also requires two observations of the same revision and words before it accepts a publisher’s result.

These checks concern URL selection at specific widths and times. The same URL can serve different bytes. Use versioned immutable assets. The checks do not establish image identity, occlusion, use in backgrounds or other elements, the status of caches, or removal across other sites. The browser module cannot establish an arbitrary host’s honesty. Request paths and any applicable first-party cookies are visible to your site. Use only public, trusted publications you have authority to load. When scripts generate the page or the site cannot be framed, use the local browser command.
