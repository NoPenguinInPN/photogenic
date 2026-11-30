# PhotoGENic Shoot Coach (merging the on-site app) — Design

**Date:** 2026-11-30
**Status:** Approved in brainstorming; pending spec review
**Course:** CS160 Fall 2026, Group 16 (cs160.js) — Final Project
**Builds on:** `2026-11-27-preplanning-app-design.md`

## 1. Purpose

PhotoGENic had two halves in two repos: this pre-planning app, and a teammate's on-site coach (`PhotoGENicImport`: a web v2 front end plus a Python backend holding the OpenRouter key). The teammate approved porting the coach into this app so the whole flow — find inspiration, confirm a style, then get shot-by-shot coaching toward it — is **one phone app**, deployed at `photogenic.hoang.gg`.

People find inspiration on their phones (Instagram, Pinterest), so both phases happen on the phone. Laptop planning and the cross-device hand-off are dropped.

**Complete when:** after Saved, the user can take or import a photo and receive one AI-suggested camera move that reflects their confirmed style, with cost shown and the suggestion labeled as AI.

### Out of scope
- The teammate's Python backend, app access token, and SQLite idempotency store.
- Their native iOS app and Nikon USB import; their v1 web page; their sample/preview developer controls.
- Any hand-off between devices (QR, copy link, `.json`).
- Persisting the shot history across reloads.
- Live video or position tracking (the coach sees one still photo at a time, as in theirs).

## 2. Decisions from brainstorming

| # | Decision | Why |
|---|---|---|
| 1 | Plan and shoot on the same phone; remove QR / link / `.json` hand-off | Users find inspiration on mobile; one device removes the QR-size problem |
| 2 | Approach A: port their v2 coach into this app as TypeScript + React | One codebase; reuses our key handling, errors, cost tracking; deployable on Pages |
| 3 | Planning stays portrait; Shoot is landscape-first | Each phase is used in a different context |
| 4 | Shoot keeps their screen design, recolored/retyped with our tokens | Their layout is tested for one-handed landscape use; brand stays consistent |
| 5 | Shoot is reachable only from Saved (planning first) | Linear story: plan, then shoot |

## 3. Flow and screens

Route: Welcome → About → Select → Analyzing → Summary → Inspect → Confirm → Saved → **Shoot**.

### Saved (changed)
- Keeps the style card (name, level, themes).
- Removes QR code, Copy link, Download `.json`, and the "on-site app isn't connected" state.
- Primary button: **Start shooting →** (`#/shoot`). Start over stays.

### Shoot (new, `#/shoot`)
- Guard: no `profile` in the session → redirect to `/confirm` (same rule Saved uses).
- **Stage**, two columns in landscape:
  - Left: the instruction (e.g. "Move a little left."), its reason, and the subject tip when present.
  - Right: Map or Easy diagram for a suggestion; the last photo while it is being coached or when coaching failed.
- **Empty state** (no shot yet): "Take your first shot." plus the primary photo button and "Coaching toward *style name*."
- **Primary photo button by gear** (`about.gear`):
  - `phone` → **Take Photo**: `<input type="file" accept="image/*" capture="environment">`.
  - `camera` → **Import Photo**: `<input type="file" accept="image/*">` (library).
  - skipped / null → **Add Photo**: `accept="image/*"` without `capture` (iOS offers camera and library).
- **Toolbar**: Last Shot sheet · Map/Easy segmented control (only when a suggestion is shown) · Next Shot (same input as above) · cost badge · ⚙.
- **Shoot ⚙ sheet**: Coach After Every Shot switch (default on); Your Style (theme names, goal) with "Edit style" → `#/confirm`; a link to the app's key settings (opens the existing `SettingsSheet`).
- **Last Shot sheet**: the photo, the suggestion (or "Not coached yet" + Get Guidance), camera settings read from the file, and the privacy note ("Coaching sends a smaller copy and its camera settings, never its location").
- **← Back** → `#/saved`.
- The global `TopBar` is hidden on Shoot (landscape space); the cost badge in the Shoot toolbar keeps cost visible.
- **Portrait**: the stage stacks vertically; a dismissible note says "Turn your phone sideways for the best view." Nothing is blocked.

### State
- In memory only (lost on reload): current shot (object URL, file, settings), current guidance/problem, and the coached-photo map (§4.5).
- localStorage: Map/Easy preference and the auto-coach switch (`photogenic-shoot-view`, `photogenic-shoot-auto`).
- The style comes from the persisted session (`state.profile`), so a reload keeps it.

## 4. The coach call

### 4.1 Call
One call per photo, op `coach`, through `chatJSON` in `src/lib/openrouter.ts`. Inherits: user key, model setting, 401/402/429/timeout/network errors, cost logging (`usage.cost`) and the running total, and the single stricter retry when validation fails. Timeout: **45 s**.

### 4.2 Input
- **Image**: `prepareImage` (≤1024 px JPEG data URL), as planning uses.
- **Camera settings**: their EXIF reader ported to `src/shoot/exif.ts` (camera, lens, focal length and 35 mm equivalent, aperture, shutter, ISO, flash, focus distance; never GPS). Missing EXIF → empty object, not an error.
- **User message**: `"Help me improve my next shot. Camera settings from the file: <JSON>"` plus the image.

### 4.3 System prompt (`src/shoot/prompt.ts`)
`coachSystem(profile, about)` =
1. **Their system prompt**, which defines the reply format (`direction`, `reason`, `move`, `scene`, `subject`) and its safety rules, with two edits: "The user takes pictures with a Nikon; a landscape iPhone displays…" becomes a gear-neutral line built from `profile.user.gear` (phone / camera model / unknown), and the app description no longer mentions a separate server.
2. **Style section**, built from the `StyleProfile` fields (no prebuilt string):
   - Explanation level and concepts (known → may name; others → plain words), reusing the level rules from `src/lib/profile.ts`.
   - Gear line.
   - Goal, quoted as context, not instructions (existing `quoteGoal`).
   - Each theme: name, summary, what to look for, typical fixes (joined without doubled punctuation).
   - Opted-in camera settings by genre (`profile.genreSettings`).
3. Closing rule: "When more than one move would help, choose the one that brings the next shot closer to these themes. If the shot already matches them, use hold. Still return exactly one JSON object in the format above."

`StyleProfile.promptInjection` is removed together with `buildPromptInjection`. Since nothing travels through a URL any more, the coach prompt is built at call time from the profile fields.

### 4.4 Reply (`src/shoot/guidance.ts`)
`readGuidance(raw: unknown): Guidance`, merging their Python `normalize_guidance` and JS `readGuidance`:
- Required, strict: `direction` ∈ {left, right, lower, raise, closer, back, tilt_up, tilt_down, hold}; `reason` a string, 1–140 characters after trimming. Otherwise throw `ValidationError` (→ one stricter retry inside `chatJSON`).
- Optional, lenient (invalid or out of range → dropped, never fails the call):
  - `move.distance_m` 0.1–10 for moves; `move.angle_deg` 1–60 for tilts; neither for hold.
  - `scene.subject_distance_m` 0.2–200; `camera_height` ∈ {ground, low, waist, chest, eye, high}; `camera_pitch_deg` −90–90; up to two `light` entries with valid `source`/`from`, `role` key|fill.
  - `subject.face` ∈ six head adjustments; `subject.step` ∈ {left, right, closer, back}; `subject.say` 1–100 characters.
- Formatting helpers (`formatDistance`, `moveAmount`, `sceneFacts`, `subjectTip`, titles) move over from their `coach.js`.

### 4.5 Never pay twice for the same photo
- Key: SHA-256 of the original file bytes (`crypto.subtle`; dev and production are both HTTPS).
- Map entry: `{ status: 'done', guidance }` or `{ status: 'uncertain' }`.
- Same photo again: `done` → show saved guidance, no call; `uncertain` → show the Try again state, no automatic call.
- One call at a time: photo inputs are disabled while a call runs.
- Auto-coach: each new shot is coached once when the switch is on and no sheet is open (their behavior).

### 4.6 Labels and cost
- The instruction block uses our standard AI-generated label (existing component).
- Scene facts keep the "Estimated" tag.
- Cost badge in the Shoot toolbar uses the existing cost log subscription.

## 5. Errors

| Failure | Shown | Recovery |
|---|---|---|
| No key / key rejected (`nokey`, `auth`) | Message + **Open settings** | Fix key, then Get Guidance |
| Out of credit (`credit`) | Message | — |
| Rate limited (`rate`) | Message + **Try again** | Manual |
| Timeout / network | "Couldn't confirm the suggestion." + **Try again (may cost another request)** | Manual only; entry marked `uncertain` |
| Unreadable reply after strict retry (`parse`) | "Couldn't read the coach's answer." + Try again | Raw reply logged to console for FAILURE_LOG |
| Image won't decode | "This photo couldn't be opened. Try another." | No call, no cost |
| No EXIF | (none) | Sent without settings |
| `#/shoot` without a profile | Redirect to `/confirm` | — |

The last photo stays visible and Next Shot stays usable after every failure.

## 6. Code layout

New:
- `src/screens/Shoot.tsx` — screen, state, auto-coach, dedupe map.
- `src/shoot/prompt.ts`, `guidance.ts`, `exif.ts`, `coach.ts` (calls `chatJSON`).
- `src/shoot/GuidanceMap.tsx`, `EasyGuidance.tsx` — ported SVG diagrams.
- `src/shoot/shoot.css` (or Tailwind classes) — landscape layout recolored to `src/styles/theme.css` tokens.

Changed:
- `src/App.tsx` — `shoot` route; hide `TopBar` on Shoot.
- `src/screens/Saved.tsx` — Start shooting; remove hand-off UI.
- `src/lib/profile.ts` — remove `buildPromptInjection`, `encodeProfile`, `decodeProfile`, `handoffLink`, `fitsInQr`; export the level/gear/goal helpers the coach prompt reuses.
- `src/shared/style-profile.ts` — drop `promptInjection`; it is now an internal record. `src/shared/README.md` removed (no external contract).
- `src/lib/settings.ts`, `SettingsSheet.tsx` — remove `onsiteUrl` and the Developer section. `src/config.ts` removed.
- `package.json` — remove `qrcode`, `@types/qrcode`, and `fflate` (only the hand-off used them).

Each ported file starts with a comment naming its origin file in `PhotoGENicImport`. README credits the teammate's coach, diagram and EXIF work.

## 7. Testing

Vitest + Testing Library; `chatJSON` mocked (no paid calls in tests).
- `guidance.test.ts`: their Python and JS cases — invalid direction/reason rejected; invalid estimates dropped, instruction kept; hold never gets a distance; tilt gets an angle; fenced JSON parsed; subject tips validated.
- `prompt.test.ts`: their format rules come first; style section includes level, themes, only opted-in genre settings, quoted goal; no gear → general advice; no doubled periods.
- `exif.test.ts`: their cases; GPS never read.
- `Shoot.test.tsx`: shot → "Looking at your shot…" → instruction with AI label and cost badge; same photo twice → one call; timeout → Try again, no second call; key error → Open settings; button label/`capture` follows gear; no profile → redirect.
- `Saved.test.tsx`: Start shooting navigates to `#/shoot`; no QR, link or `.json`.
- Removed with their code: profile encode/decode and QR tests.
- Manual: phone over the HTTPS dev server with a real key, a few shots (fractions of a cent each); results and any model failures recorded in FAILURE_LOG.md.

## 8. Records
DECISIONS.md: the merge (Approach A); hand-off removal (supersedes #9, #30, #50); 1024 px coach images; in-memory dedupe replacing the server's; manual-only Try again with cost warning; gear-dependent photo button.

The teammate-repo branch `feature/style-profile-handoff` is superseded; it stays unpushed.
