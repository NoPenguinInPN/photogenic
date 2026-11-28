# PhotoGENic Pre-Planning App — Design

**Date:** 2026-11-27
**Status:** Approved in brainstorming; pending spec review
**Course:** CS160 Fall 2026, Group 16 (cs160.js) — Final Project

## 1. Purpose

Novice hobbyist photographers collect inspiration photos but can't articulate what those photos have in common, so they go into a shoot without direction (PROJ 03 needs #2 and #3). This app is the **sit-down pre-planning phase** of PhotoGENic: the user selects reference photos, works with an AI to identify the shared style, inspects how each theme shows up in each photo, confirms the themes they want to pursue, and hands a **StyleProfile** to the separate on-site shooting app (built by a teammate in another repo) via QR code.

**Complete when** (from the storyboard): the user can identify and articulate the defining characteristics of their preferred photographic style, and a confirmed StyleProfile has been handed off.

### Out of scope
- The on-site live-shooting app (teammate's repo). This app only produces its input.
- Importing directly from Instagram/Pinterest (no API access to saved posts); users pick screenshots/files.
- Accounts, server storage, syncing multiple profiles.
- A key-holding proxy. The live site uses user-pasted keys.

## 2. Constraints

| Source | Constraint |
|---|---|
| Final Project spec | Deployed JavaScript/React web app, used in a phone browser |
| Final Project spec | ≥3 distinct, meaningful model calls across ≥2 modalities, all real calls |
| Final Project / PROG 02 | Generated content labeled every time; running cost visible (from `usage.cost`); failure log; design for slow, inconsistent, or wrong output |
| PROG 02 | API key never committed; user pastes the key in-app (localStorage) or uses a gitignored local file |
| Team | Hosted at `photogenic.hoang.gg` (GitHub Pages, repo `hoangchristopher/photogenic`) |
| Team | Incremental commits throughout |
| Research | Specific, checkable feedback (P2, P3); concise output (ChatGPT test); references as a starting point, not a template (P5); IG strips EXIF (P2) |

## 3. Stack

- Vite + React + TypeScript, Tailwind CSS, mobile-first (centered column on desktop)
- Hash routing (`#/select`, …) so a refresh never 404s on GitHub Pages
- OpenRouter called directly from the browser; default model `google/gemini-2.5-flash` (vision-capable, cheap), changeable in settings
- Libraries: `exifr` (EXIF), `idb-keyval` (IndexedDB), `fflate` (compression), `qrcode` (QR rendering)
- Tests: Vitest + React Testing Library

## 4. User flow and screens

| # | Route | Screen | Behavior |
|---|---|---|---|
| 0 | `#/` | Welcome | One-line pitch, Start, "Continue where you left off" when a session exists. Opens settings if no API key is set. |
| 1 | `#/about` | About you (skippable) | **Gear:** phone vs dedicated camera, camera model (free text), lens types (kit zoom, prime, telephoto, wide). **Theory:** 6 concepts, each with a small illustration and a Know it / Heard of it / New to me choice. One Skip button → level `beginner`, gear `null`. |
| 2 | `#/select` | Select inspo | Pick 2–12 photos from the camera roll/files. Grid with selection checkmarks; a badge on photos whose EXIF has settings. Images are downscaled in the browser. "Analyze" starts stage 1. |
| 3 | `#/summary` | Style summary | Per-photo progress ("Analyzed 5/8"), then synthesis: numbered shared themes (summary + how to achieve it, at the user's level) and a settings-per-genre block, each value labeled *From photo data* or *AI estimate*. |
| 4 | `#/inspect/:i` | Inspect | One photo at a time with ← → arrows; numbered markers placed on the image; matching numbered notes below; the photo's genre and settings. Tapping a marker highlights its note and vice versa. |
| 5 | `#/confirm` | Confirm themes | Checkbox per theme (all checked by default), optional profile name. Confirm requires ≥1 theme. |
| 6 | `#/saved` | Saved | "Ready to assist your photoshoot", QR code, Copy link, Download `.json`, Start over. |

**Persistent UI:** top bar with the PhotoGENic wordmark, running session cost (tap for per-call breakdown), and ⚙ settings (API key, model, on-site app URL). Back always works. The session persists, so a refresh resumes.

**Visual style:** light by default (the on-site mockups' heavy black is being reconsidered for glare), mint accent, large headings, carried over from the on-site mockups for brand continuity. All colors are CSS variables in one file so the palette can follow the teammate's later direction.

### Theory concepts and level

Concepts: `ruleOfThirds`, `leadingLines`, `subframing`, `apertureDof`, `shutterMotion`, `iso`.
Score each as know = 2, heard = 1, new = 0 (total 0–12): 0–4 → `beginner`, 5–8 → `intermediate`, 9–12 → `advanced`. Skipping → `beginner` with all concepts `new`.

Level and per-concept familiarity set explanation depth in this app and in `promptInjection`: known concepts may be named directly; unknown ones are explained in plain words or avoided.

## 5. AI pipeline (three stages)

All calls go through `lib/openrouter.ts`, use JSON output (`response_format: json_object`) at temperature 0.2, and are validated before use.

| Stage | Call | Modality | Input | Output | When |
|---|---|---|---|---|---|
| 1 | `analyzePhoto` | image understanding | one 1024px photo, user gear | `{ genre, subject, settingsEstimate: {shutter, aperture, iso, focal, reasoning}, traits: [{name, description}] }` | one per photo, in parallel (max 4 concurrent), on Analyze |
| 2 | `synthesize` | language (+ small thumbnails) | all stage-1 results, ~256px thumbnails, user level, concepts, gear | `{ themes: [{id, name, summary, howTo, lookFor, adjustments, concepts[], photoIds[]}], genreSettings: [{genre, shutter, aperture, iso, focal, source}] }` | once, after stage 1 (≥2 photos succeeded) |
| 3 | `annotate` | image understanding | one photo + the themes | `{ markers: [{themeId, x, y, note}] }` with x, y in 0–1 | lazily per photo on Inspect, prefetching the next |

**EXIF merge:** EXIF values (when present) override `settingsEstimate` field by field; each field records its source (`exif` | `estimate`).

**`promptInjection` is assembled by code** (`buildPromptInjection`) from the confirmed themes, genre settings, gear, and level. It is not an extra model call, which makes it deterministic, testable, and size-bounded.

All prompt templates live in `src/ai/prompts.ts` (they will be cited in the report).

## 6. Data model

### StyleProfile v1 (contract with the on-site app)

Defined in `src/shared/style-profile.ts` (types + `STYLE_PROFILE_VERSION`, no imports) and documented in `src/shared/README.md` for the teammate.

```ts
type Level = 'beginner' | 'intermediate' | 'advanced';
type Familiarity = 'know' | 'heard' | 'new';
type ConceptId = 'ruleOfThirds' | 'leadingLines' | 'subframing' | 'apertureDof' | 'shutterMotion' | 'iso';
type SettingSource = 'exif' | 'estimate' | 'mixed';

interface Gear {
  kind: 'phone' | 'camera';
  model?: string;
  lenses: Array<'kitZoom' | 'prime' | 'telephoto' | 'wide'>;
}

interface StyleProfile {
  version: 1;
  id: string;
  name: string;
  createdAt: string; // ISO 8601
  user: { level: Level; concepts: Record<ConceptId, Familiarity>; gear: Gear | null };
  themes: Array<{ id: string; name: string; summary: string; lookFor: string; adjustments: string[] }>; // confirmed only
  genreSettings: Array<{ genre: string; shutter?: string; aperture?: string; iso?: string; focal?: string; source: SettingSource }>;
  promptInjection: string;
}
```

### Handoff encoding

`${onsiteUrl}#profile=${base64url(deflateRaw(utf8(JSON)))}`. The fragment is never sent to a server. When the link is ≤ 2,000 characters, render a QR code. Otherwise show only Copy link and Download `.json`. The on-site app must: read `#profile=` on load, decode, check `version`, store it, and insert `promptInjection` into its per-shot prompt.

### Local storage

- **IndexedDB** (`idb-keyval`): photo blobs (1024px + thumbnail), current session (about-you answers, selection, stage-1/2/3 results, confirmations).
- **localStorage**: API key, model, on-site URL.
- **sessionStorage**: the cost log.

If storage is unavailable, the app works in memory and shows a "progress won't be saved" note.

### Session state

One `useReducer` in `state/session.tsx` with explicit actions (setAbout, skipAbout, setPhotos, photoAnalyzed, photoFailed, synthesized, annotated, toggleTheme, setProfileName, confirm, reset), persisted after each change.

## 7. Source layout

```
src/
  lib/openrouter.ts   every model call: key, fetch, timeout, timing, cost log, error mapping
  lib/json.ts         parseJSON (strip fences, extract {...}) + per-response validators
  lib/images.ts       downscale to 1024px JPEG, 256px thumbnail, base64
  lib/exif.ts         exifr → normalized settings | null
  lib/store.ts        IndexedDB + localStorage wrappers (try/catch everywhere)
  lib/profile.ts      buildProfile, buildPromptInjection, encode/decode, size check
  lib/level.ts        concept answers → level
  ai/prompts.ts       all prompt templates
  ai/analyzePhoto.ts  ai/synthesize.ts  ai/annotate.ts
  shared/style-profile.ts  shared/README.md
  state/session.tsx
  components/         AiBlock, CostBadge, SettingsSheet, PhotoMarkers, ProgressList, ErrorPanel, …
  screens/            Welcome, About, Select, Summary, Inspect, Confirm, Saved
  styles/theme.css    color/typography tokens
public/CNAME          photogenic.hoang.gg
```

## 8. API key handling

- **Dev:** `VITE_OPENROUTER_KEY` in `.env.development.local` (gitignored; Vite loads it only in development mode). Code reads it only when `import.meta.env.DEV` is true.
- **Live:** user pastes their key in ⚙ settings; stored in that browser's localStorage only. With no key, settings opens automatically with an explanation.
- `.gitignore` covers `.env*`, `*.local`, `config.local.*`.

## 9. Provenance and cost

- Every AI output renders inside `<AiBlock>`: "AI-generated" badge, what it was generated from, model, latency, cost, and "can be wrong" footer. Every time, on every screen.
- Settings values are labeled *From photo data* or *AI estimate* individually.
- Running session cost in the top bar from `usage.cost` (never estimated); tap for a per-call list (operation, model, ms, tokens, cost). The exported profile JSON does not include cost; the Saved screen shows the total spent to create it.

## 10. Failure handling

| Failure | Behavior |
|---|---|
| No key / 401 / 402 / 429 | Plain message plus action: open settings, "out of credit", "wait and retry" |
| Slow | Staged progress text; 30 s timeout per call (60 s for synthesis, which carries every thumbnail) → Retry |
| Malformed JSON / missing fields | One automatic retry with a stricter instruction; then "couldn't read the AI's answer" with the raw text collapsible and Retry |
| One photo fails in stage 1 | Per-photo failed badge with Retry / Exclude; synthesis proceeds with ≥2 successes |
| Implausible values (marker outside 0–1, unknown photo/theme id) | Validator clamps or drops; "some details were discarded" note |
| AI wrong or vague | Labeled estimates; user unchecks themes; one "Regenerate summary" allowed per session |
| Profile too large for QR | Copy link + Download `.json` only |
| Storage unavailable | In-memory session with notice |

Observed model failures during development and testing go into `FAILURE_LOG.md` (what went wrong, the input, how the UI handles it).

## 11. Testing

- Vitest unit tests (TDD) for pure logic: `json.ts` validators, `exif.ts` normalization, `level.ts`, `profile.ts` (prompt injection, encode/decode round trip, size check), session reducer.
- `openrouter.ts` with mocked `fetch`: success, 401/402/429, timeout, cost recording.
- React Testing Library for main screen paths with the `ai/` layer mocked.
- No live API calls in automated tests. One manual smoke test with real photos on a phone before deploy, with results recorded in `FAILURE_LOG.md`.

## 12. Deployment

- `vite.config.ts` with `base: '/'`; `public/CNAME` = `photogenic.hoang.gg`.
- `.github/workflows/deploy.yml`: on push to `main`, install → test → build → deploy to GitHub Pages.
- **Manual steps (user):** DNS CNAME `photogenic` → `hoangchristopher.github.io`; repo Settings → Pages → Source: GitHub Actions; custom domain `photogenic.hoang.gg`; Enforce HTTPS.
- Commits are local and incremental. Pushing waits until the deploy step, when the user approves it.

## 13. Repo docs

`README.md` (run locally, key setup, deploy), `src/shared/README.md` (handoff contract for the on-site app), `FAILURE_LOG.md`, prompt templates in `src/ai/prompts.ts`.
