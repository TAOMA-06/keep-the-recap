# Keep the Recap

*Keep me in the recap. Take me out of the ads.*

[Review the photo](https://keep-the-recap.taomahj.chatgpt.site/) · [Try the page checker](https://keep-the-recap.taomahj.chatgpt.site/kit/) · [Read the agent manifest](https://keep-the-recap.taomahj.chatgpt.site/agent-manifest.json)

A workshop attendee says yes to an event story. The same portrait turns up beside **Apply for the next class** and **Become a sponsor**. The event organizer has a distribution list and no editorial access to the other sites.

This browser application lets those sites explain the current use and offer an approved alternative. Each publisher makes its own edit. Then the browser reopens each page at two widths. A successful save can leave a separate mobile image behind.

**See the missed photo in one check.** [Open the shared review](https://keep-the-recap.taomahj.chatgpt.site/review/8752270d6518fea55fbb37fb33f6fb19.8437d4a0685ec7daf545bc6cc437c774), choose **Recheck live pages** and allow both publishers. Switch between Desktop and Mobile on Inkline. You can also [check the corrected example](https://keep-the-recap.taomahj.chatgpt.site/review/c1dbaffce834f599672ba82443e32097.715c1c4afee5c765ff68cf74f3ce1e6e). Both links fetch current readings on separate, read-only sets of demo pages.

[![The journal keeps the portrait, the school shows a studio, and the sponsor's old mobile source leaves one of six views unresolved.](docs/proof/mobile-gap.png)](https://keep-the-recap.taomahj.chatgpt.site/review/8752270d6518fea55fbb37fb33f6fb19.8437d4a0685ec7daf545bc6cc437c774)

[Reproduce the result at four widths](docs/recheck.md) · [Test the full flow](docs/testing.md) · [Integrate the checker](docs/checker.md)

## Try the case

Use a recent desktop Chrome with pop-ups allowed for the review site. No account or model key is needed. This is a sandbox with a fictional adult, original AI-generated photographs and three working sites. You play the participant and both demo editors.

1. Choose **Review photo uses**. Try withholding Inkline first. It stays unverified and receives no requests from the review. Use **Access** to include it later.
2. Read the actual words each site places by the image. All three entries were originally filed as event recaps. Two live invitations now conflict with that choice.
3. Choose **Review edit** at Northbank and approve the empty studio. Approve the print sponsor’s main image in the same way. The readout moves from 2/6 to 4/6 to **5/6**.
4. Toggle **Desktop** and **Mobile** on Inkline. Open the image label to compare the selected files. Its older `picture` source still chooses the portrait at 390 CSS pixels.
5. Choose **Fix mobile image**. Confirm on the publisher’s own origin. Check **6/6**, the preserved story and the two published alternatives. Download the JSON report for the individual readings.

Open **View report** once all three pages have returned readings. Choose **QR code** on a computer to scan the link on a phone, or **Copy link** for a second browser. The new reader chooses which sites to ask. It runs a fresh, read-only check on the same public demo editions. For example, share it at 5/6 and fix the mobile source in the first browser. **Recheck all** in the second browser now reads 6/6. The original JSON remains a dated snapshot. A partial review with a missing publisher has no combined link.

**For an editor or attendee**, choose **Print** to keep a one-page record or save a PDF in the browser. The printout lists the file each width selected, the observed words, time, revision and what still needs attention. It leaves the portrait and conversation out. When there is a share link, a local encoder draws its QR code. The ordinary link also works without the encoder. See the two one-page reports [before the mobile fix](docs/proof/mobile-gap.pdf) and [after it](docs/proof/corrected.pdf).

For another outcome, restart and choose **Change wording** before an edit. A past-event notice leaves the portrait alone. Mixed use needs a person. **Decline** records the editor’s decision without altering the image. Reloading restores access to the same demo editions in this tab after renewed consent. **Restart** creates new editions.

## What runs where

| Site | Published network | Control |
| --- | --- | --- |
| [Print Weekend](https://keep-the-recap.taomahj.chatgpt.site/edition) | [print_weekend](https://keep-the-recap.taomahj.chatgpt.site/print_weekend.network.json) | A read-only recap, a coordinator, one local reader and two partner liaisons |
| [Northbank Print School](https://recap-school.taomahj.chatgpt.site/) | [northbank](https://recap-school.taomahj.chatgpt.site/northbank.network.json) | A course page with an independent database and an empty-studio alternative |
| [Inkline Editions](https://recap-press.taomahj.chatgpt.site/) | [inkline](https://recap-press.taomahj.chatgpt.site/inkline.network.json) | A sponsor page with a second database and a separate narrow image source |

The generic partner home pages start with the original portrait. Use **Live page** or the read-only URLs in a report to see the edition you changed.

The browser loads Cognizant’s [Open Agentic Web runtime](https://github.com/cognizant-ai-labs/agentic-web/tree/a5efcf59148eebb7f37a97874532f9f6d03637df). Each site publishes its own [network definition](tools/networks.mjs), action module and action bridge. A partner’s browser code runs on its own origin. The network runs in the caller’s browser. No coordinator server edits partner databases.

- **Guided mode** is an explicit rules-based tool planner with an OpenAI-compatible streaming interface. It calls the published agents and website actions. A small English TF-IDF classifier with conservative rules reads headings, adjacent copy and buttons. The decision comes with a verbatim quote. The text is synthetic and the classifier is specific to this setting.
- **Ask assistant** supports a visitor-selected OpenAI-compatible router, tool model and key. Use a provider you trust that allows browser requests and streaming tool calls. A key stays in memory during this page visit and goes only to the selected router. The provider receives chat, network instructions and tool results and can charge for inference. The guided review uses the key-free path. English scope hints can limit a turn. Some exclusion words pause both publishers and prompt an explicit site selection. Use **Access** to set permissions. Free text cannot grant access.
- **Publisher approval** is a separate browser action. Models have no edit tool. The top-level bridge checks the requesting origin. The editor reviews the exact edition and revision. Each database accepts only defined operations and applies a conditional update. A tab-local random capability authorizes edits to a fictional edition. It never goes into a prompt or a report. This demo does not authenticate real editors.
- **Verification** opens two script-disabled, same-origin frames inside each publisher. It checks that both readings agree on page context and revision, and that the chosen images decode. A missing peer, failed load, declined edit, unknown asset or conflicting purpose stays open. The evidence depends on participating publishers serving truthful pages.

There is no face search or scan of the wider web. The distribution list is known in advance. The checks cover the selected file URLs on these pages at these widths and times. Treat recheck links like public page links. They contain both public edition IDs and carry no score, chat, approval or edit credentials. They cannot prove pixel identity, deletion, the behavior of other copies, or legal compliance. Anyone with a public edition link can read that synthetic page. Do not enter sensitive information.

## Run locally

Node 22.18 or later and npm are required. Use Node 22 for the upstream conformance checker. Local editions use Node’s SQLite module. Its experimental warning is expected on Node 22. Fonts, demo images and the [icon sprite](NOTICE.md) are already included. No media tools or AI model are needed to build and run the guide.

```sh
npm ci
npm run dev
```

Open [the review](http://127.0.0.1:4173/). The two publishers use ports 4174 and 4175. Use the exact hosts shown by the server. Access and bridge checks use full origins. Set `PORT` to move the three consecutive ports.

```sh
npm test
npm run evaluate
node tools/eval.mjs tests/transfer.json
npm run test:browser
```

The browser test starts isolated sites on ports 5273–5275. Set `REVIEW_BROWSER=firefox` or `REVIEW_BROWSER=webkit` to run the same tests against the corresponding Playwright browser. It uses `CHROME_PATH`, a system Chrome at `/usr/bin/google-chrome`, or a Playwright installation. Use `npx playwright install chromium` when needed. [Testing notes](docs/testing.md) describe the real-browser cases and comparison data.

## Reuse the checker

A publisher can [download one JavaScript file](https://keep-the-recap.taomahj.chatgpt.site/kit/placement-check.js) or run a [local command](docs/checker.md). The checker has no model dependency. The [WordPress plugin](integrations/wordpress/README.md) lets an editor choose a Media Library photo and verify its registered sizes against a published post, without writing selectors. The [example lab](https://keep-the-recap.taomahj.chatgpt.site/kit/) includes a mismatch, a repaired source and an unavailable image.

## Deploy

Build once per origin. Set `MAIN_ORIGIN`, `SCHOOL_ORIGIN` and `PRESS_ORIGIN` to bare HTTPS origins without trailing slashes before **each** build. The defaults point to this demo. The output is a self-contained Worker ES module with public resources embedded.

```sh
OUTPUT=dist/journal npm run build -- main
OUTPUT=dist/northbank npm run build -- school
OUTPUT=dist/inkline npm run build -- press
```

Use each output’s `server/index.js` as its entry point. Bind a different D1 database named `DB` to each publisher and apply [its schema](drizzle/0000_editions.sql) before serving. The journal requires no database. Keep public agent files accessible with CORS and permit the read bridges to load in frames. Preview only synthetic data.

This project was built for the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/). See [credits and licenses](NOTICE.md) for the unmodified runtime, fonts, icons, generated photographs and original application code.
