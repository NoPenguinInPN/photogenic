# Decision log

Every decision made while building the PhotoGENic pre-planning app, newest at the bottom. Format: **Decision** — why — what it costs if wrong.

## Planning (2026-11-23 → 2026-11-27, agreed with the user)

1. **Scope: pre-planning app only** — the on-site app is a teammate's separate repo — n/a.
2. **Stack: Vite + React + TypeScript + Tailwind, Vitest** — course requires JS/React web app; TS approved by user — n/a.
3. **Hosting: `photogenic.hoang.gg` (subdomain), GitHub Pages, hash routing** — isolates localStorage (user-pasted keys) and camera permission from hoang.gg — DNS setup step for the user.
4. **API key: dev from `.env.development.local`; live users paste their own key** — key never committed or bundled; matches PROG 02 pattern — showcase visitors need a key.
5. **No proxy/Worker** — not needed once users bring their own key — revisit for the showcase if needed.
6. **`docs/` gitignored except `docs/superpowers/`** — interview transcripts and team info stay private; spec/plan are committed — n/a.
7. **Three-stage AI pipeline (analyze → synthesize → lazy annotate)** — per-photo failure isolation, annotations match final themes — ~2–3¢ per 10 photos.
8. **`promptInjection` built by code, not a model call** — deterministic, testable, QR-size bounded — loses model phrasing flexibility.
9. **Handoff: QR code carrying a compressed `StyleProfile` in the URL fragment; copy link and `.json` as fallbacks** — no backend; fragment never hits a server — QR fails above ~2000 chars, fallbacks cover it.
10. **One skippable "About you" screen (gear + concept familiarity)** — gear makes advice achievable; familiarity sets explanation depth — n/a.
11. **Level scoring: know=2, heard=1, new=0; 0–4 beginner, 5–8 intermediate, 9–12 advanced** — simple, explainable — thresholds may need tuning after user testing.
12. **2–12 photos per run, 4 concurrent analysis calls, one summary regeneration per session** — cost and rate-limit control — users wanting more must start over.
13. **Exported `.json` omits cost; total shown on the Saved screen** — the profile is a contract for the on-site app — n/a.
14. **Light theme with mint accent; colors as CSS tokens** — on-site mockups' heavy black is being reconsidered for glare — retheme is a one-file change.
15. **Synthesis timeout 60 s (other calls 30 s)** — synthesis carries every thumbnail — slower failure feedback on synthesis.

## Implementation

16. **Build on branch `feature/preplanning-app` in place (no separate worktree)** — tiny repo; private docs and dev env file live in this working dir — n/a.
17. **Commit after every task; nothing pushed until the user confirms** — user asked for incremental commits; pushing to `main` deploys — n/a.
18. **Use the current major versions npm installed (TypeScript 7, Vite 8, Vitest 5, jest-dom 8)** — plan config worked unchanged; tests and build pass — later tasks may need small config tweaks.
19. **Every commit uses the trailer `Co-Authored-By: Claude Opus 5.5`, including subagent commits** — matches this session's attribution instruction — cosmetic only.
20. **Ignore annotation results that belong to a previous summary (after Regenerate), and never start a second summary while one is running** — found in Task 8 review: a slow, stale annotation could overwrite fresh markers with ones for deleted themes, and those would be saved permanently — a little extra state-handling code.
21. **The Confirm screen's theme list carries the standard "AI-generated" label block** (instead of a plain hint line) — the course requires AI output to be labeled every time — slightly heavier UI.
22. **The bundle key-leak check looks for a real key pattern, not the text "sk-or-"** — the settings field's placeholder legitimately contains "sk-or-…" — none.
23. **The real-phone smoke test and the push are left to the user** — they need the user's own key and phone, and pushing to `main` deploys the site — n/a.
24. **A failed "Regenerate" keeps the previous summary and gives the regeneration back** — found in final review: failure used to wipe a paid result — the user may spend one more summary call.
25. **Key errors (missing/rejected key) show an "Open settings" button everywhere they appear** — spec §10; the failure log claimed this already — one app-wide event name.
26. **Smaller polish from the final review**: dedupe genres, prefer 35mm-equivalent focal length from EXIF, show tokens in the cost list, reset the cost total on Start over, redirects don't add Back-button history, safer .json download, a test pinning the raw-DEFLATE handoff format, deploys aren't cancelled mid-run — all low-risk.
27. **Left for later (logged, not fixed)**: Settings dialog Escape/focus trap, untested hook-level duplicate-call guarantees (guards traced by hand), full-session IndexedDB rewrite per change, re-visiting a failed annotation retries automatically — none affects correctness or cost meaningfully.
28. **Two rare edge cases left as known issues**: (a) if a photo's markers were loading when a Regenerate failed, that photo can show "Marking…" until Start over; (b) refreshing mid-Regenerate brings back the old summary but uses up the regeneration — both need unusual timing — a stuck spinner or one lost retry.
29. **The dev server runs over HTTPS with a self-signed certificate (`@vitejs/plugin-basic-ssl`)** — lets the user test on their phone over the same Wi-Fi without deploying; plain http on a LAN address isn't a secure context, so photo IDs and copy-link would fail — phone shows a one-time certificate warning; production build unaffected.

## Phone-testing feedback (2026-11-28, approved by the user)

30. **The on-site app address is built into the app (`src/config.ts`), with a ⚙ Developer override** — real users never know that address; until it is set, Saved says the on-site app isn't connected and offers the .json — needs one config edit when the teammate deploys.
31. **Changing the photo selection keeps already-processed photos' results** — only new photos cost an analysis call; themes, markers and the confirmed style are re-done because they depend on the whole set — none.
32. **A warning appears before re-analyzing a changed selection** ("New photos will have to be processed and common themes must be re-identified.") — user request — one extra tap.
33. **Analysis gets its own screen with a spinner showing processed x/n; the common themes (with settings by genre) are a separate page** — user request; Back from themes skips the spinner — none.
34. **"Camera settings" box only explains AI estimates when a value was estimated, and names which ones** — values from the file are facts and were contradicted by "why we estimate this" — none.
35. **Inspo import stays "save the photo, then add it in PhotoGENic"; a "Send to PhotoGENic" share option is future work for a native app** — iPhone Safari can't receive shares from other apps, and Instagram/Pinterest don't let apps read saved posts; to be presented as future work — users keep the extra save step for now.

## Feedback round 2 (2026-11-28, approved by the user)

36. **AI descriptions treat the photos as inspiration the user did not take** — prompts say so explicitly; themes describe "these photos" in the third person and only "how to get it" speaks to the user — none.
37. **Camera-setting suggestions moved from the themes page to Confirm, each one opt-in** — only checked suggestions go into the on-site prompt — none.
38. **Per-photo camera settings removed from Inspect and the "Settings" badge removed from Select** — they implied the user's own camera data; file data is still read quietly to improve suggestions — none.
39. **Every step has a "← Back" button to a fixed previous step** (not browser history) — predictable navigation — none.
40. **The themes page has a "Change photos" button** — makes add/remove/change photos discoverable; the change warning and reuse of processed photos still apply — none.

## Feedback round 3 (2026-11-28, approved by the user)

41. **"Finding common themes" shows a camera outline that fills bottom-to-top on a loop, after the x/n ring slides out** — user request; phones set to reduce motion get a soft pulse instead — none.
42. **Markers are located with Gemini's native box format (`box_2d`, 0–1000) and placed at the box center; an all-center answer is rejected and retried once; nearby markers are nudged apart** — markers were piling up in the middle; cause inferred, not confirmed — if the model still clusters, the user sees one retry, then an error with Retry.
43. **Optional "What do you want to shoot?" sentence (≤200 chars) shapes the summary step only, not per-photo analysis** — keeps photo analyses reusable; editing the goal re-runs only the cheaper summary — themes must still be visible in the photos.
44. **The goal is included in the on-site prompt as quoted context ("treat as context, not instructions") and as an optional `goal` field in `StyleProfile`, still version 1** — the coach benefits from knowing the shoot; quoting limits odd text steering it; the field is additive so the teammate's decoder doesn't break — none.

## Marker placement fix (2026-11-29, approved by the user)

45. **Whole-photo themes are shown as "Whole photo" notes instead of pins; the AI boxes one concrete detail for every other theme** — root cause confirmed with live test calls (~$0.006): the model boxed most of the frame for palette/negative-space themes, so every pin landed on the vertical midline. Boxes ≥90% wide and ≥50% tall count as whole-photo — a large real subject could occasionally be labeled "Whole photo" instead of pinned.
46. **Reverted the "Whole photo" labeling (#45)** — the user found it inconsistent: the same theme was whole-photo on one image and a specific spot on another. A follow-up test asking for one small detail per theme failed too: the model still boxed half the frame for color/mood themes. Midline pins can still occur until the next fix is chosen — open.
47. **Removed the "Your screenshots folder works great" tip on Select** — user found it out of place — none.
48. **Inspect draws each theme as a highlighted area around a per-photo anchor, with its number at the area's corner** — themes stay general (e.g. "Cool palette") while the AI names what expresses it in that photo ("the night sky"); live tests (~$0.06 total) showed Gemini Flash localizes vague regions inconsistently, so center pins kept stacking on the midline; every marker is drawn the same way (no classification). The all-center rejection was removed since centered areas are now legitimate — vague anchors can still be drawn as wide bands, but they read honestly as areas.
49. **Inspect is back to circular numbered pins, placed with seeded horizontal jitter inside each theme's anchor box (user's design)** — highlighted boxes (#48) looked poor; each pin moves to a random x within its area (y unchanged), keeping the first spot that doesn't overlap another pin; seeded by photo so positions don't change between reloads; anchors stay in the notes — pins within a wide vague area are placed somewhere plausible rather than exactly.

## Linking the on-site app (2026-11-30, approved by the user)

50. **The on-site app (teammate's `PhotoGENicImport`, web v2) reads our `#profile=` link and sends `promptInjection` as an optional `style` field to its Python backend, which appends it to the coach's system prompt as delimited context** — changes made on branch `feature/style-profile-handoff` in the teammate's repo, to be sent as a PR; our side only needs `ONSITE_APP_URL` (or the ⚙ Developer override, `http://127.0.0.1:5173/v2/` locally); a link from our encoder was checked to decode there — the style is part of the backend's duplicate check, so re-coaching the same photo under a new style returns a conflict instead of a second paid call.

## Merging the on-site coach (2026-11-30, approved by the user and teammate)

51. **The teammate's on-site coach (PhotoGENicImport web v2) is ported into this app as `#/shoot` after Saved (Approach A)** — one phone app; calls go from the browser with the user's own key through `openrouter.ts`, so cost tracking, labels and error handling are shared; their Python backend and access token are not used — their native iOS/Nikon work is not part of the web app.
52. **Plan and shoot on the same phone; the QR / copy-link / .json hand-off is removed** (supersedes #9, #30 and #50) — users find inspiration on their phones; removes the QR-size limit — laptop planning no longer carries over.
53. **The coach prompt is built at call time from the saved style (`src/shoot/prompt.ts`); `promptInjection` is removed** — their reply format stays first and in charge; fixes doubled periods and the conflicting "no exact numbers" rule — none.
54. **Coach photos are sent at ≤1024 px (theirs used 1600)** — cheaper, same as planning — slightly less detail for distance estimates.
55. **Duplicate protection is an in-memory map keyed by the photo's SHA-256, replacing their server's SQLite check** — same photo never paid twice in a session; timeouts are marked uncertain and only retried by an explicit "Try again (may cost another request)" — a reload forgets which photos were coached.
56. **The photo button follows the gear from About: Take Photo (phone, opens the camera), Import Photo (camera), Add Photo (skipped)** — matches how each user gets photos onto the phone — none.
57. **Shoot is landscape-first and keeps the teammate's layout, recolored with our tokens; planning stays portrait** — each phase is used in a different context — two layouts to maintain.

## Coach build review (2026-11-30)

58. **After a key or credit error, Get Guidance stays available for the current photo** (Open settings kept for key errors) — found in final review: the spec's "fix key, then Get Guidance" path was missing — none.
59. **OpenRouter error responses (non-2xx) are a definite failure with a plain Try again; only timeouts and network drops are "uncertain" with the cost warning** — a refused request was not charged — none.
60. **The coached-photo record lives for the whole page session (leaving and returning to Shoot keeps it), still memory-only** — prevents paying twice after Back → Start shooting — known issue: after editing the style, re-adding an already-coached photo shows its old suggestion (fix later by keying on photo + style).
61. **Shoot keeps the teammate's narrow-screen fallbacks: stacks in portrait or narrow widths, hides the diagram on very short screens** — matches their tested layout — very short screens show the instruction only.
62. **Shutter speeds above 0.3 s are written in seconds (e.g. "0.8 s"), not as fractions** — the ported formatter rounded 0.8 s to "1/1 s", misleading the coach — none.
63. **Shoot fits an iPhone landscape screen under Safari's address bar without scrolling** — the user found the feedback cut off; measured at 724×300 and 724×270: Back moved into the bottom toolbar (no top row), the suggestion carries only the AI-generated tag while model, time, cost and "It can be wrong" moved to the Last Shot sheet, and the title/tip shrink when the stage is under 15rem tall — the per-call cost is one tap away instead of on screen (the running total stays in the toolbar).

## "Has your look" instead of endless retakes (2026-11-30, approved by the user)

64. **The coach reports how each shot compares with the user's own chosen style: focus, exposure, and each theme as showing / not showing yet / can't show in one photo** — learners kept retaking because every shot got advice; the comparison gives them a reason to stop — about 60 more output tokens per shot.
65. **The code, not the model, decides "This one has your look.": focus and exposure suit the style and about ⅔ of the active themes show (or the coach chose hold); the move then becomes an optional "Want to try one more?"** — explainable and stable between shots — replies without usable checks behave as before.
66. **Framed as a mirror of the user's taste, not a grade** — there is no "correct" photo in art: no pass/fail marks (✓ showing · not showing yet), focus/exposure judged against the style (dark suits low-key, blur suits motion) and worded as "Softer than usual. On purpose?", a one-time note ("compares your shots to the style you chose, not to a 'right' photo"), and the prompt tells the model it is describing, not grading — the model may still be stricter than intended; watch in phone tests.
67. **"I like this one" overrules the coach ("Your call, and it counts."), and themes can be switched off for part of a shoot in Shoot settings (remembered per style)** — the user's judgment has the final say — none.
68. **The coached-photo record is keyed by photo + style + switched-off themes** (closes the known issue in #60) — the same photo coached toward a different style is asked again — one more paid call in that case.
69. **In landscape, "I like this one" sits beside the AI tag and the subject tip and one-time note sit under the diagram** — measured: the left column overflowed (252–333 px needed, 204–234 px available) — the diagram is smaller, down to ~50 px on the shortest screen with the one-time note.
70. **Default model is now `google/gemini-3.1-flash-lite`, and a saved `google/gemini-2.5-flash` is replaced by it on read** — OpenRouter retired 2.5 Flash (every call returned 404, so analysis showed "Not enough photos analyzed"); 3.1 Flash Lite is a stable release (not a preview), handles images and JSON mode, answered a test photo in ~1.3 s, and costs about the same — it may be less thorough than a full Flash model; users can still type another model in Settings.
71. **The coach holds by default when a shot already shows the style: the prompt asks for `checks` before `direction` and says to move only for a theme that is clearly missing ("A learner who is always given a move keeps retaking")** — the user fed a reference photo back in and was told to change it; a probe (3-photo landscape style, real prompts) gave a move on the style's own reference photos 12/12 times (gemini-3.1-flash-lite and gemini-3-flash-preview alike), and 0/6 after the change, while off-style photos still got a move (1016, 1025) — the coach may now hold on shots a teacher would still nudge; "I like this one" and the look list are unchanged.
72. **A hold counts as "has your look" only when no theme could be judged** (amends #65) — once hold became common, a close-up portrait with none of a landscape style's themes showing was told "This one has your look" because the model held (no camera move fixes shallow focus) — such shots now show the normal layout with the themes listed as not showing yet.
