# What was checked

All of the publishers, the photo subject and the scenarios are fictional. These are software tests and small synthetic comparisons. No study with real participants, estimates of time saved or production integrations have been conducted.

## Website behavior

Run `npm test` for the 12 logic tests and `npm run test:browser` for the local Chrome suite. The latter creates three origins with isolated SQLite databases and discards them on exit. Tests cover the following cases.

| Exercise | Observable result |
| --- | --- |
| Withhold the sponsor’s permission | Zero requests to that origin, both before permission and while checking the other pages |
| Approve school and sponsor main image | 2/6 → 4/6 → 5/6. Desktop selects prints. Mobile still selects the portrait. |
| Approve the separate narrow image | 6/6. The read-only journal still selects the portrait. |
| Share a recheck link at 5/6 | An independent browser has no editor controls, asks for its own permission, and sees 6/6 on recheck only after the first editor makes the narrow change. |
| Check the real sponsor page at 601, 600, 390 and 1280 px | At the 5/6 stage, both the source and its accessible description switch with the viewport. |
| Ask for only one publisher, then give a negative instruction | Only that publisher can be enabled on the first turn. The phrase “Don’t contact Inkline” pauses both grants, with no model or publication call for that message. The next selection starts unchecked. |
| Open a report at 5/6, 6/6 and with one publisher withheld | The print layout omits the photo and the controls. A full review has three publication links and one read-only recheck. The partial one omits the withheld URL, combined link and QR code. |
| Open the six published views from a report | Fresh page loads select the expected URLs. No edit capability is present in the file. |
| Refresh, then restart | The first read restores this tab’s edited publications. A new case starts from the original portrait. |
| Decline or switch the copy | A decline leaves the file intact. A retrospective changes the suggestion. Mixed use is deferred. |
| Block a partner’s manifest | No edit. A missing reading stays open until a subsequent successful check. |
| Run a fixture with a visitor-selected router | Tool calls stay on the selected router. The test key is absent from other requests and browser storage. |
| Inspect the same narrow-source example 30 times | After stabilizing the iframe before navigation, all 30 runs matched the wide source and caught the narrow mismatch in one local Chrome run. |
| Test the standalone checker | Both updated files pass. A missing mobile file stays unknown. Invalid inputs are rejected and the frames are removed. |

A cold run on the deployed sites used `npm run test:live`. This creates new synthetic editions, changes them, exercises chat and compares six full-page loads to the report. It does not touch real publications. Hosting can generate its own browser challenge traffic after a user opts in. The suite counts all pre-consent traffic, checks the application’s actual edit requests separately, and rejects other unexpected partner POST requests.

On 27 December 2026 the local and live suites passed in Chrome 159.0.8154.112, Playwright Firefox 162.0.1 and Playwright WebKit 27.2 on Linux. One live run per engine produced the following timings. They include the partner and hosting round trips from a single test machine. They describe those sessions only.

| Engine | First review | After school edit | After sponsor edit | After mobile edit |
| --- | ---: | ---: | ---: | ---: |
| Chrome | 8.25 s | 4.43 s | 4.45 s | 3.94 s |
| Firefox | 7.63 s | 4.65 s | 4.99 s | 3.95 s |
| WebKit | 12.72 s | 9.76 s | 9.23 s | 8.07 s |

Those timings cover desktop browser engines. We also tested high-density touch layouts with Playwright’s Pixel 7 (Chromium) and iPhone 13 (WebKit) profiles. These tests simulate devices on Linux. We have no physical handset results.

```sh
npx playwright install chromium firefox webkit
REVIEW_BROWSER=firefox npm run test:browser
REVIEW_BROWSER=webkit npm run test:browser
REVIEW_BROWSER=firefox npm run test:live
REVIEW_BROWSER=webkit npm run test:live
node tests/touch.mjs
node tests/touch.mjs --live
```

The touch test begins at the first visible button. In a local comparison with a three-second delay on the agent runtime, both profiles initially lost a tap before the handlers attached. The page now keeps generated buttons disabled until the handlers are installed, following [Playwright’s guidance on hydration](https://playwright.dev/docs/navigations#hydration). It preloads the runtime and imports it when needed. The local regression test holds that response until the permission dialog opens. It checks that no partner has been contacted, then releases the response. Both runs exercise independent approvals, the side-by-side phone comparison and a fresh, read-only recheck. The live run uses normal network conditions.

The local suite also checks page overflow at 320, 390, 760, 940, 980 and 1280 CSS pixels. It runs automated axe WCAG A and AA checks on the initial screen, consent, review, sharing dialog, read-only result, checker and published editions. Automated checks do not establish accessibility conformance.

## Purpose comparison

The guide uses small, inspectable sentence prototypes and word and bigram TF-IDF similarity. Conservative checks require relevant wording, handle some past or negative language and defer conflicting cues. The goal is to suggest a review with a quote. An inference cannot grant permission.

The challenge starts with a stale log that labels everything a recap. The second baseline is a single pass over a fixed keyword list. All three approaches see the same English examples with six cases per class. Classes are recap, enrollment, sponsorship and unclear. A correct deferral on a deliberately unclear example counts as an exact match. A deferral on a clear example counts as an error.

| Data | Method | Exact out of 24 | Recaps flagged as ads | Ads treated as recaps | All deferrals | Deferrals on clear uses |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| First set | Stale log | 6 | 0 | 12 | 0 | 0 |
| First set | Keywords | 13 | 2 | 0 | 7 | 5 |
| First set | [First guide](https://github.com/TAOMA-06/keep-the-recap/tree/d41954738836) | 18 | 0 | 0 | 8 | 4 |
| First set | Revised guide | 22 | 0 | 0 | 8 | 2 |
| Second set | Stale log | 6 | 0 | 12 | 0 | 0 |
| Second set | Keywords | 13 | 2 | 0 | 7 | 5 |
| Second set | Revised guide | 20 | 0 | 0 | 10 | 4 |

The [first set](../tests/scenarios.json) exposed two mixed cases where the initial model let a strong call to action drown out a weak, conflicting cue. Those results informed the change to defer conflicts before ranking. The revised 22/24 is a regression result. A [second set](../tests/transfer.json) was written after that revision. All four errors there went to a human, including a past narrative without a recognizable recap phrase and an invitation to buy an ad. Both sets were authored and labeled within this project. The same development process wrote the examples and the model. Neither set is independent field validation.

```sh
npm run evaluate
node tools/eval.mjs tests/transfer.json
```

The evaluation also checks that every quoted line appeared in the input. No paid model call is needed for these comparisons. A deferral costs human attention, and a browser check costs two additional page loads per publication, plus network definitions, actions and inference. The guidance is English-only and handles a narrow domain.

## Optional local language model

The standard UI can call an OpenAI-compatible provider. We separately exercised it with [Qwen3-0.6B Q8_0](https://huggingface.co/Qwen/Qwen3-0.6B-GGUF) using [llama.cpp](https://github.com/ggml-org/llama.cpp/tree/fd36a77cf9f29abaabf0ab43dbd0667110077e15) on CPU. Neither is part of the website download.

Initially the small model copied a chat question instead of using the consented wording. The site declined both partner calls. Constraining the liaison request schema to the single permitted phrase helped the model call all three sites. The runtime still checks the request independently of the model. Model explanations can be wrong, so the UI displays the actual evidence first and keeps generated commentary separate.

In one isolated run, the browser took 51.59 seconds for 12 local inference requests and received verified reads from all three publishers. During a separate run alongside other tests, the provider failed to finish within the [runtime’s 90-second turn limit](../vendor/agentify-website/runtime/engine.js). These observations are machine-specific. The guided review does not require the optional model.

With the model already downloaded, start the server locally. The optional test uses a dummy value in the key field and requires no real credentials. It verifies the three action receipts and the two matching views through the same chat a visitor sees. Other weights, runtimes or sampling choices may lead to different calls.

```sh
llama-server -m Qwen3-0.6B-Q8_0.gguf --alias Qwen3-0.6B \
  --host 127.0.0.1 --port 5444 --parallel 1 --threads 5 --ctx-size 8192 \
  --offline --reasoning off --no-ui --temp 0 --jinja --predict 350 --api-key local-only-no-key-required
# In another terminal
npm run test:router
```

## Open Agentic Web conformance

[Results for the three public sites](proof/conformance.json) record one developer run on 27 December 2026. Each result was PASS with 27 passes and one informational check. P4 found no agent-callable irreversible action. Approval happens separately in the publisher window and the browser suite exercises that flow. The report lists the checker revision, dates, URLs and check statuses. It does not represent a decision from the organizers.

Use a separate checkout of the [organizer’s checker](https://github.com/cognizant-ai-labs/agentic-web/tree/a5efcf59148eebb7f37a97874532f9f6d03637df/conformance) with Node 22 and Chrome. Run the full page check on all three sites. The checker can perform actions, so run it on a test deployment or on these synthetic demo publishers only.

```sh
node conformance/check_site.mjs https://keep-the-recap.taomahj.chatgpt.site/
node conformance/check_site.mjs https://recap-school.taomahj.chatgpt.site/
node conformance/check_site.mjs https://recap-press.taomahj.chatgpt.site/
```

The official checker drives a browser and can stand in for inference without a provider key. That validates the network and browser wiring separately from real-model behavior and cross-publisher editing. From this repository, check the two partner exports directly.

```sh
node vendor/agentify-website/scripts/check_partner.mjs \
  https://recap-school.taomahj.chatgpt.site/northbank \
  --origin https://keep-the-recap.taomahj.chatgpt.site
node vendor/agentify-website/scripts/check_partner.mjs \
  https://recap-press.taomahj.chatgpt.site/inkline \
  --origin https://keep-the-recap.taomahj.chatgpt.site
```
