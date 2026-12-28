# Recheck the two live examples

An editor saved an image in both of these sponsor editions. The second edition also has a separate update to its mobile source. The portraits are fictional. Both editions are for testing.

| Open a fresh review | School | Sponsor | Observed on 27 December 2026 |
| --- | --- | --- | --- |
| [Main image saved](https://keep-the-recap.taomahj.chatgpt.site/review/8752270d6518fea55fbb37fb33f6fb19.8437d4a0685ec7daf545bc6cc437c774) | [Studio](https://recap-school.taomahj.chatgpt.site/edition/8752270d6518fea55fbb37fb33f6fb19) | [Revision 1](https://recap-press.taomahj.chatgpt.site/edition/8437d4a0685ec7daf545bc6cc437c774) | [5 of 6 match](proof/mobile-gap.json) |
| [Narrow source also updated](https://keep-the-recap.taomahj.chatgpt.site/review/c1dbaffce834f599672ba82443e32097.715c1c4afee5c765ff68cf74f3ce1e6e) | [Studio](https://recap-school.taomahj.chatgpt.site/edition/c1dbaffce834f599672ba82443e32097) | [Revision 2](https://recap-press.taomahj.chatgpt.site/edition/715c1c4afee5c765ff68cf74f3ce1e6e) | [6 of 6 match](proof/corrected.json) |

Choose **Recheck live pages** and approve both publishers. The [event journal](https://keep-the-recap.taomahj.chatgpt.site/edition) keeps the portrait at both sizes. On a phone, **Compare the two images** opens the mismatched files directly. Pick **Open published page** on the sponsor to see its invitation at your own screen width. Resize that page across 600 CSS pixels.

The two examples were made in separate sessions, so both outcomes stay available. To watch one session change, start the [editable demo](https://keep-the-recap.taomahj.chatgpt.site/), approve both main swaps and open **View report**. Use **QR code** or **Copy link** to open the same editions on a second device. Repair the narrow source in the first browser, then choose **Recheck all** in the second one. The second person can see the correction without an editor login or permission to make their own changes.

## Hand a check to an editor

Read the [5/6 snapshot](proof/mobile-gap.pdf) or [6/6 snapshot](proof/corrected.pdf) as a one-page PDF. These printouts use the same public editions as the JSON above. The observations were repeated later, so compare the timestamps too.

In **View report**, select **Print** to use your browser’s print or PDF options. The summary leaves the portrait, chat and activity stream out. Publisher names link to each published edition. The last link starts a new read-only check. The QR code is drawn locally from that same link. A publisher without a reading has no page link, and a partial review has no combined link or code.

We used the [browser print API](https://developer.mozilla.org/en-US/docs/Web/API/Window/print) and a [print stylesheet](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Media_queries/Printing). The code has the [four-module margin](https://www.qrcode.com/en/howto/code.html) around it. In a [developer test](proof/print.json), the two public reports each fit one page in Chrome on A4 and US Letter. We rasterized the files at 110 and 200 dpi and independently read the full-page images with [jsQR](https://github.com/cozmo/jsQR). Each code matched the intended public link. The two 390 px screen captures also decoded. We have not tested a physical camera or printer.

## Compare the report with fresh browser windows

The command-line check opens a new full browser context for each width. It reads the published page directly, independently of the review app, its network, its share link and its JSON report. The review itself uses two frames within each publisher. The extra 601 and 600 px checks below are specific to this experiment.

After `npm ci`, provide a local Chrome or use `npx playwright install chromium`.

```sh
node tools/check-image.mjs \
  https://recap-press.taomahj.chatgpt.site/edition/8437d4a0685ec7daf545bc6cc437c774 \
  'picture img[data-photo]' /images/prints.webp 1280 601 600 390
```

Expect exit code 1 for the two mismatches. Then check the second sponsor edition.

```sh
node tools/check-image.mjs \
  https://recap-press.taomahj.chatgpt.site/edition/715c1c4afee5c765ff68cf74f3ce1e6e \
  'picture img[data-photo]' /images/prints.webp 1280 601 600 390
```

Expect exit code 0 for four matches.

| What Chrome selected | 1280 | 601 | 600 | 390 |
| --- | --- | --- | --- | --- |
| [First sponsor edition, browser output](proof/mobile-gap-browser.json) | prints.webp | prints.webp | portrait.webp | portrait.webp |
| [Corrected edition, browser output](proof/corrected-browser.json) | prints.webp | prints.webp | prints.webp | prints.webp |

## What the link shares

The path contains two public edition IDs. The browser loads each participant’s current evidence after permission. No score, approval, private chat, selected router, editor capability or report history is encoded in the link. A withheld or unavailable site blocks creation of a combined link. Anyone with a link can read the synthetic editions. Use no personal data.

The JSON export records the checks and activity at a specific time. A link can give different results later. This distinction builds on the familiar [Lighthouse report viewer](https://developer.chrome.com/docs/lighthouse/overview) idea of letting someone else inspect a browser report. Here the receiver can also ask each publisher for a fresh observation. That costs another two frame loads per selected publisher and requires the sites to be online.

The browser’s [currentSrc](https://developer.mozilla.org/en-US/docs/Web/API/HTMLImageElement/currentSrc) tells us which file it selected. Both checkers also require a decoded image. These results cover a URL, width, time and browser. They depend on the publisher's response and cannot prove that a file was deleted everywhere or that two files contain the same pixels.
