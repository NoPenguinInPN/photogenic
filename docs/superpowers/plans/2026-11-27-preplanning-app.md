# PhotoGENic Pre-Planning App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the sit-down pre-planning web app where a novice photographer selects inspiration photos, works with an AI to identify and confirm a target style, and hands a `StyleProfile` to the on-site app by QR code.

**Architecture:** A static Vite + React + TypeScript single-page app with hash routing, deployed to GitHub Pages at `photogenic.hoang.gg`. All model calls go from the browser to OpenRouter through one client module (`src/lib/openrouter.ts`) that logs cost. A three-stage AI pipeline (per-photo analysis → style synthesis → lazy per-photo annotation) feeds a `useReducer` session persisted to IndexedDB. The confirmed themes are turned into a `StyleProfile` by plain code, compressed into a URL fragment, and shown as a QR code.

**Tech Stack:** Vite, React, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`), Vitest + React Testing Library + jsdom, `exifr`, `idb-keyval`, `fflate`, `qrcode`, `fake-indexeddb` (tests).

**Spec:** `docs/superpowers/specs/2026-11-27-preplanning-app-design.md`

## Global Constraints

- Deployed JavaScript/React web app, mobile-first, used in a phone browser; desktop shows a centered column (`max-w-xl`).
- Hosted at `photogenic.hoang.gg`: Vite `base: '/'`, `public/CNAME` = `photogenic.hoang.gg`, hash routing only.
- The OpenRouter key is NEVER committed and NEVER in the production bundle. Dev: `VITE_OPENROUTER_KEY` in `.env.development.local`, read only when `import.meta.env.DEV`. Live: user-pasted key in localStorage.
- Default model `google/gemini-2.5-flash`; every call uses `temperature: 0.2`, `response_format: { type: 'json_object' }`, `usage: { include: true }`.
- Timeout 30 s per call (60 s for synthesis); one automatic retry on unparseable/invalid JSON.
- Every AI output on screen is labeled "AI-generated" (via `AiBlock`), every time. Settings values are labeled *From photo data* or *AI estimate*.
- Running session cost comes only from OpenRouter's `usage.cost`, never estimated.
- 2–12 photos per analysis run; stage 1 runs at most 4 calls concurrently.
- Handoff link: `${onsiteUrl}#profile=${base64url(deflateRaw(JSON))}`; QR shown only when the link is ≤ 2000 characters.
- Theory level: know = 2, heard = 1, new = 0; total 0–4 beginner, 5–8 intermediate, 9–12 advanced; skip → beginner.
- Incremental commits: every task ends with a commit. Every commit message ends with the trailer line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Before each commit run `git diff --cached` and confirm no key or `.env*` file is staged. Do not push until Task 15 says so.
- No live API calls in automated tests.

## File Map

```
index.html                         page shell, fonts, viewport
package.json, tsconfig.json, vite.config.ts
.env.example                       VITE_OPENROUTER_KEY= (empty, committed)
public/CNAME                       photogenic.hoang.gg
.github/workflows/deploy.yml       test + build + deploy to Pages
README.md, FAILURE_LOG.md
src/main.tsx                       React root
src/App.tsx                        shell + route table + guards
src/types.ts                       app-internal types
src/styles/theme.css               Tailwind import, color tokens, component classes
src/shared/style-profile.ts        CONTRACT with the on-site app (types, version, concept ids)
src/shared/README.md               contract docs + decode snippet for the teammate
src/lib/level.ts                   concepts list, computeLevel, defaultConcepts
src/lib/json.ts                    parseJSON + validators for the 3 AI responses
src/lib/settings.ts                localStorage settings (key, model, on-site URL)
src/lib/openrouter.ts              the only fetch to OpenRouter; cost log; errors; chatJSON
src/lib/exif.ts                    EXIF read/normalize/merge
src/lib/images.ts                  downscale + thumbnail
src/lib/profile.ts                 gearLabel, buildPromptInjection, buildProfile, encode/decode, handoffLink
src/lib/store.ts                   IndexedDB session save/load
src/lib/format.ts                  money, secs, genreLabel, SETTING_LABELS
src/lib/router.ts                  hash router
src/ai/prompts.ts                  ALL prompt templates
src/ai/analyzePhoto.ts, src/ai/synthesize.ts, src/ai/annotate.ts
src/state/session.tsx              reducer, provider, persistence
src/state/pipeline.ts              runLimited, usablePhotos, usePipeline (orchestrates AI calls)
src/components/                    TopBar, CostBadge, SettingsSheet, AiBlock, ErrorPanel, SourceTag, Redirect, PhotoMarkers, ConceptIcon
src/screens/                       Welcome, About, Select, Summary, Inspect, Confirm, Saved
src/test/setup.ts, src/test/utils.tsx, src/test/fixtures.ts
```

---

### Task 1: Scaffold the project

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.env.example`, `public/CNAME`, `src/main.tsx`, `src/App.tsx`, `src/vite-env.d.ts`, `src/styles/theme.css`, `src/test/setup.ts`
- Modify: `.gitignore`
- Test: `src/App.test.tsx`

**Interfaces:**
- Produces: `npm test`, `npm run build`, `npm run dev`; Tailwind tokens `bg-bg`, `bg-surface`, `text-ink`, `text-muted`, `border-line`, `bg-accent`, `text-accent-ink`/`bg-accent-ink`, `bg-ai`/`text-ai-ink`, `text-danger`/`bg-danger-soft`, `bg-warn-soft`; component classes `.eyebrow .display .lead .btn-primary .btn-secondary .card .field .hint .chip`.

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "photogenic-preplanning",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "test:watch": "vitest"
  }
}
```

- [ ] **Step 2: Install dependencies**

Run:
```bash
npm install react react-dom exifr idb-keyval fflate qrcode
npm install -D vite @vitejs/plugin-react typescript @types/react @types/react-dom @types/qrcode tailwindcss @tailwindcss/vite vitest jsdom @testing-library/react @testing-library/dom @testing-library/jest-dom @testing-library/user-event fake-indexeddb
```
Expected: both finish without errors; `package-lock.json` created. If a newer major version breaks a config below, adapt the config to that version's documented equivalent and note it in the commit message.

- [ ] **Step 3: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noEmit": true,
    "isolatedModules": true,
    "skipLibCheck": true,
    "resolveJsonModule": true,
    "types": ["vite/client"]
  },
  "include": ["src"],
  "exclude": ["src/**/*.test.ts", "src/**/*.test.tsx", "src/test"]
}
```

- [ ] **Step 4: Create `vite.config.ts`**

```ts
/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: '/',
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
```

- [ ] **Step 5: Create `index.html`**

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#f5f6f2" />
    <title>PhotoGENic</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap" rel="stylesheet" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 6: Create `src/vite-env.d.ts`, `src/main.tsx`, `public/CNAME`, `.env.example`**

`src/vite-env.d.ts`:
```ts
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_OPENROUTER_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
```

`src/main.tsx`:
```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/theme.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

`public/CNAME` (single line, no trailing spaces):
```
photogenic.hoang.gg
```

`.env.example`:
```
# Copy to .env.development.local and paste your OpenRouter key. Never commit the copy.
VITE_OPENROUTER_KEY=
```

- [ ] **Step 7: Allow `.env.example` through `.gitignore`**

Append to `.gitignore` after the `config.local.*` line:
```
!.env.example
```

- [ ] **Step 8: Create `src/styles/theme.css`**

```css
@import "tailwindcss";

@theme {
  --color-bg: #f5f6f2;
  --color-surface: #ffffff;
  --color-ink: #17201b;
  --color-muted: #5b675f;
  --color-line: #dde3dc;
  --color-accent: #b9e4c0;
  --color-accent-ink: #1d5a33;
  --color-ai: #e8eefc;
  --color-ai-ink: #27408b;
  --color-danger: #b3261e;
  --color-danger-soft: #fdecea;
  --color-warn-soft: #fff4d6;
  --font-sans: "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}

@layer base {
  html {
    -webkit-text-size-adjust: 100%;
  }
  body {
    @apply bg-bg text-ink font-sans antialiased;
  }
}

@layer components {
  .eyebrow { @apply text-xs font-semibold uppercase tracking-[0.14em] text-muted; }
  .display { @apply text-3xl font-bold leading-tight tracking-tight sm:text-4xl; }
  .lead { @apply text-base text-muted; }
  .btn-primary { @apply inline-flex min-h-12 items-center justify-center rounded-2xl bg-accent-ink px-5 font-semibold text-white disabled:opacity-40; }
  .btn-secondary { @apply inline-flex min-h-12 items-center justify-center rounded-2xl border border-line bg-surface px-5 font-semibold text-ink disabled:opacity-40; }
  .card { @apply rounded-2xl border border-line bg-surface p-4; }
  .field { @apply mt-4 block text-sm font-semibold; }
  .field input { @apply mt-1 block w-full rounded-xl border border-line bg-bg px-3 py-2 font-normal; }
  .hint { @apply mt-1 text-xs text-muted; }
  .chip { @apply rounded-full border border-line bg-surface px-3 py-1 text-xs; }
}
```

- [ ] **Step 9: Create `src/test/setup.ts`**

```ts
import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

window.scrollTo = () => {};

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  window.location.hash = '';
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
```

- [ ] **Step 10: Write the failing test `src/App.test.tsx`**

```tsx
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import App from './App';

it('renders the PhotoGENic wordmark', () => {
  render(<App />);
  expect(screen.getByText('PhotoGENic')).toBeInTheDocument();
});
```

- [ ] **Step 11: Run it to verify it fails**

Run: `npx vitest run src/App.test.tsx`
Expected: FAIL (cannot resolve `./App`).

- [ ] **Step 12: Create the placeholder `src/App.tsx`**

```tsx
export default function App() {
  return <h1 className="p-6 text-2xl font-bold">PhotoGENic</h1>;
}
```

- [ ] **Step 13: Verify tests and build pass**

Run: `npm test && npm run build`
Expected: 1 test passes; `dist/` is created with `CNAME` inside it.

- [ ] **Step 14: Commit**

```bash
git add package.json package-lock.json tsconfig.json vite.config.ts index.html .env.example .gitignore public src
git diff --cached --name-only   # confirm: no .env.development.local, no keys
git commit -m "chore: scaffold Vite + React + TS + Tailwind + Vitest" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Shared contract and theory levels

**Files:**
- Create: `src/shared/style-profile.ts`, `src/shared/README.md`, `src/lib/level.ts`
- Test: `src/lib/level.test.ts`

**Interfaces:**
- Produces (contract): `STYLE_PROFILE_VERSION = 1`, `CONCEPT_IDS`, types `Level`, `Familiarity`, `ConceptId`, `SettingSource`, `Lens`, `Gear`, `ProfileTheme`, `GenreSetting`, `StyleProfile`.
- Produces (level): `CONCEPTS: Array<{ id: ConceptId; label: string; blurb: string }>`, `computeLevel(c: Record<ConceptId, Familiarity>): Level`, `defaultConcepts(): Record<ConceptId, Familiarity>`.

- [ ] **Step 1: Create `src/shared/style-profile.ts`**

```ts
// CONTRACT between the PhotoGENic pre-planning app and the on-site app.
// Copy this file verbatim into the on-site repo. Bump STYLE_PROFILE_VERSION on any breaking change.
// No imports allowed in this file.

export const STYLE_PROFILE_VERSION = 1 as const;

export const CONCEPT_IDS = [
  'ruleOfThirds',
  'leadingLines',
  'subframing',
  'apertureDof',
  'shutterMotion',
  'iso',
] as const;

export type ConceptId = (typeof CONCEPT_IDS)[number];
export type Level = 'beginner' | 'intermediate' | 'advanced';
export type Familiarity = 'know' | 'heard' | 'new';
export type SettingSource = 'exif' | 'estimate' | 'mixed';
export type Lens = 'kitZoom' | 'prime' | 'telephoto' | 'wide';

export interface Gear {
  kind: 'phone' | 'camera';
  model?: string;
  lenses: Lens[];
}

export interface ProfileTheme {
  id: string;
  name: string;
  summary: string;
  lookFor: string;
  adjustments: string[];
}

export interface GenreSetting {
  genre: string;
  shutter?: string;
  aperture?: string;
  iso?: string;
  focal?: string;
  source: SettingSource;
}

export interface StyleProfile {
  version: typeof STYLE_PROFILE_VERSION;
  id: string;
  name: string;
  createdAt: string;
  user: {
    level: Level;
    concepts: Record<ConceptId, Familiarity>;
    gear: Gear | null;
  };
  themes: ProfileTheme[];
  genreSettings: GenreSetting[];
  promptInjection: string;
}
```

- [ ] **Step 2: Create `src/shared/README.md`**

````markdown
# StyleProfile handoff contract (v1)

The pre-planning app (`photogenic.hoang.gg`) hands a confirmed style to the on-site app by opening:

```
<on-site app URL>#profile=<code>
```

`<code>` = base64url (no padding) of raw-DEFLATE-compressed UTF-8 JSON of a `StyleProfile` (see `style-profile.ts`). The fragment never reaches a server.

## What the on-site app must do

1. On load, read `#profile=` from `location.hash`.
2. Decode it (snippet below), check `version === 1`, store it (e.g. localStorage), then clear the hash.
3. Put `promptInjection` into the system prompt for each per-shot model call. It already says how technical to be, which gear the user has, the chosen themes, and the starting settings by genre.
4. Optionally show `themes[].name` in the UI.

## Decode snippet (no dependencies)

```js
async function readProfileFromHash() {
  const match = location.hash.match(/profile=([^&]+)/);
  if (!match) return null;
  const b64 = match[1].replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const profile = JSON.parse(await new Response(stream).text());
  if (profile.version !== 1) throw new Error('Unsupported StyleProfile version');
  return profile;
}
```

A `.json` download of the same object is also offered as a fallback import path.
````

- [ ] **Step 3: Write the failing test `src/lib/level.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { CONCEPT_IDS, type ConceptId, type Familiarity } from '../shared/style-profile';
import { CONCEPTS, computeLevel, defaultConcepts } from './level';

function answers(know: number, heard = 0): Record<ConceptId, Familiarity> {
  const out = defaultConcepts();
  CONCEPT_IDS.forEach((id, i) => {
    out[id] = i < know ? 'know' : i < know + heard ? 'heard' : 'new';
  });
  return out;
}

describe('level', () => {
  it('defaults every concept to new', () => {
    expect(Object.values(defaultConcepts())).toEqual(CONCEPT_IDS.map(() => 'new'));
  });

  it('describes every concept id exactly once', () => {
    expect(CONCEPTS.map((c) => c.id)).toEqual([...CONCEPT_IDS]);
  });

  it.each([
    [0, 0, 'beginner'],
    [2, 0, 'beginner'],      // 4
    [2, 1, 'intermediate'],  // 5
    [4, 0, 'intermediate'],  // 8
    [4, 1, 'advanced'],      // 9
    [6, 0, 'advanced'],      // 12
  ])('know=%i heard=%i → %s', (know, heard, level) => {
    expect(computeLevel(answers(know, heard))).toBe(level);
  });
});
```

- [ ] **Step 4: Run it to verify it fails**

Run: `npx vitest run src/lib/level.test.ts`
Expected: FAIL (cannot resolve `./level`).

- [ ] **Step 5: Implement `src/lib/level.ts`**

```ts
import { CONCEPT_IDS, type ConceptId, type Familiarity, type Level } from '../shared/style-profile';

export const CONCEPTS: Array<{ id: ConceptId; label: string; blurb: string }> = [
  { id: 'ruleOfThirds', label: 'Rule of thirds', blurb: 'Placing the subject along lines that split the frame into thirds.' },
  { id: 'leadingLines', label: 'Leading lines', blurb: 'Lines in the scene, like roads or rails, that guide the eye to the subject.' },
  { id: 'subframing', label: 'Subframing', blurb: 'Framing the subject inside something in the scene, like a doorway or branches.' },
  { id: 'apertureDof', label: 'Aperture & depth of field', blurb: 'How the lens opening controls how much of the scene is sharp or blurred.' },
  { id: 'shutterMotion', label: 'Shutter speed & motion', blurb: 'How long the shutter stays open, which freezes or blurs movement.' },
  { id: 'iso', label: 'ISO', blurb: "The camera's sensitivity to light, traded against grain." },
];

const SCORE: Record<Familiarity, number> = { know: 2, heard: 1, new: 0 };

export function defaultConcepts(): Record<ConceptId, Familiarity> {
  return Object.fromEntries(CONCEPT_IDS.map((id) => [id, 'new'])) as Record<ConceptId, Familiarity>;
}

export function computeLevel(concepts: Record<ConceptId, Familiarity>): Level {
  const total = CONCEPT_IDS.reduce((sum, id) => sum + SCORE[concepts[id] ?? 'new'], 0);
  if (total <= 4) return 'beginner';
  if (total <= 8) return 'intermediate';
  return 'advanced';
}
```

- [ ] **Step 6: Run tests**

Run: `npx vitest run src/lib/level.test.ts`
Expected: PASS (8 tests).

- [ ] **Step 7: Commit**

```bash
git add src/shared src/lib/level.ts src/lib/level.test.ts
git commit -m "feat: add StyleProfile v1 contract and theory level scoring" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: App types and JSON validators

**Files:**
- Create: `src/types.ts`, `src/lib/json.ts`
- Test: `src/lib/json.test.ts`

**Interfaces:**
- Consumes: contract types from Task 2.
- Produces (`types.ts`): `SETTING_KEYS`, `SettingKey`, `SettingValue`, `PhotoSettings`, `ExifSettings`, `PhotoRecord`, `AboutAnswers`, `Trait`, `PhotoAnalysis`, `Theme`, `GenreSetting` (re-export), `Synthesis`, `Marker`, `CallMeta`, `AiResult<T>`.
- Produces (`json.ts`): `class ValidationError`, `interface Validated<T> { data: T; discarded: number }`, `MAX_THEMES = 6`, `parseJSON(text: string): unknown`, `slugify(s: string): string`, `validateAnalysis(raw: unknown): Validated<PhotoAnalysis>`, `validateSynthesis(raw: unknown, photoIds: string[]): Validated<Synthesis>`, `validateAnnotation(raw: unknown, themeIds: string[]): Validated<Marker[]>`.

- [ ] **Step 1: Create `src/types.ts`**

```ts
import type { ConceptId, Familiarity, Gear, GenreSetting } from './shared/style-profile';

export type { GenreSetting };

export const SETTING_KEYS = ['shutter', 'aperture', 'iso', 'focal'] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];

export interface SettingValue {
  value: string;
  source: 'exif' | 'estimate';
}
export type PhotoSettings = Partial<Record<SettingKey, SettingValue>>;

export interface ExifSettings {
  shutter?: string;
  aperture?: string;
  iso?: string;
  focal?: string;
  lens?: string;
  camera?: string;
}

export interface PhotoRecord {
  id: string;
  name: string;
  full: string;   // data URL, ≤1024px JPEG
  thumb: string;  // data URL, ≤256px JPEG
  width: number;
  height: number;
  exif: ExifSettings | null;
}

export interface AboutAnswers {
  gear: Gear | null;
  concepts: Record<ConceptId, Familiarity>;
  skipped: boolean;
}

export interface Trait {
  name: string;
  description: string;
}

export interface PhotoAnalysis {
  genre: string;
  subject: string;
  settings: PhotoSettings;
  reasoning: string;
  traits: Trait[];
}

export interface Theme {
  id: string;
  name: string;
  summary: string;
  howTo: string;
  lookFor: string;
  adjustments: string[];
  concepts: ConceptId[];
  photoIds: string[];
}

export interface Synthesis {
  themes: Theme[];
  genreSettings: GenreSetting[];
}

export interface Marker {
  themeId: string;
  x: number;
  y: number;
  note: string;
}

export interface CallMeta {
  model: string;
  ms: number;
  cost: number | null;
}

export interface AiResult<T> {
  data: T;
  meta: CallMeta;
  discarded: number;
}
```

- [ ] **Step 2: Write the failing test `src/lib/json.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { parseJSON, slugify, validateAnalysis, validateAnnotation, validateSynthesis, ValidationError } from './json';

describe('parseJSON', () => {
  it('parses plain JSON', () => expect(parseJSON('{"a":1}')).toEqual({ a: 1 }));
  it('strips ```json fences', () => expect(parseJSON('```json\n{"a":1}\n```')).toEqual({ a: 1 }));
  it('extracts an object surrounded by prose', () => expect(parseJSON('Sure! {"a":1} Hope it helps')).toEqual({ a: 1 }));
  it('throws ValidationError on garbage', () => expect(() => parseJSON('nope')).toThrow(ValidationError));
});

describe('slugify', () => {
  it('makes kebab ids', () => expect(slugify('Rule of Thirds!')).toBe('rule-of-thirds'));
  it('falls back to theme', () => expect(slugify('!!!')).toBe('theme'));
});

describe('validateAnalysis', () => {
  it('normalizes a good answer and marks settings as estimates', () => {
    const { data, discarded } = validateAnalysis({
      genre: 'Landscape',
      subject: 'sunset over hills',
      settingsEstimate: { shutter: '1/250s', aperture: 'f/8', reasoning: 'Everything is sharp.' },
      traits: [{ name: 'Sun on a third', description: 'The sun sits upper right.' }, { description: 'no name' }],
    });
    expect(data.genre).toBe('landscape');
    expect(data.settings).toEqual({
      shutter: { value: '1/250s', source: 'estimate' },
      aperture: { value: 'f/8', source: 'estimate' },
    });
    expect(data.reasoning).toBe('Everything is sharp.');
    expect(data.traits).toHaveLength(1);
    expect(discarded).toBe(1);
  });

  it('rejects an answer without a genre', () => {
    expect(() => validateAnalysis({ subject: 'x' })).toThrow(ValidationError);
  });
});

describe('validateSynthesis', () => {
  const good = {
    themes: [
      { id: 'thirds', name: 'Rule of thirds', summary: 'Subjects sit on a third.', howTo: 'Use the grid.', lookFor: 'Subject on a line', adjustments: ['Move left', ''], concepts: ['ruleOfThirds', 'bogus'], photoIds: ['p1', 'p9'] },
      { name: 'No summary' },
    ],
    genreSettings: [{ genre: 'Landscape', aperture: 'f/8', source: 'weird' }, { nope: true }],
  };

  it('keeps valid themes, drops bad ones, filters unknown ids, and counts discards', () => {
    const { data, discarded } = validateSynthesis(good, ['p1', 'p2']);
    expect(data.themes).toHaveLength(1);
    expect(data.themes[0]).toMatchObject({ id: 'thirds', adjustments: ['Move left'], concepts: ['ruleOfThirds'], photoIds: ['p1'] });
    expect(data.genreSettings).toEqual([{ genre: 'landscape', aperture: 'f/8', source: 'estimate' }]);
    expect(discarded).toBe(3); // bad theme, unknown photo id, bad genre setting
  });

  it('makes duplicate ids unique', () => {
    const { data } = validateSynthesis({ themes: [{ name: 'Light', summary: 'a' }, { name: 'Light', summary: 'b' }], genreSettings: [] }, []);
    expect(data.themes.map((t) => t.id)).toEqual(['light', 'light-2']);
  });

  it('throws when no usable theme remains', () => {
    expect(() => validateSynthesis({ themes: [], genreSettings: [] }, [])).toThrow(ValidationError);
  });
});

describe('validateAnnotation', () => {
  it('drops unknown themes and junk, clamps coordinates', () => {
    const { data, discarded } = validateAnnotation(
      { markers: [
        { themeId: 'thirds', x: 0.66, y: 0.33, note: 'Sun on the upper-right third.' },
        { themeId: 'thirds', x: 1.4, y: -0.2, note: 'Clamped.' },
        { themeId: 'unknown', x: 0.5, y: 0.5, note: 'x' },
        { themeId: 'thirds', x: 'left', y: 0.5, note: 'x' },
      ] },
      ['thirds'],
    );
    expect(data).toEqual([
      { themeId: 'thirds', x: 0.66, y: 0.33, note: 'Sun on the upper-right third.' },
      { themeId: 'thirds', x: 1, y: 0, note: 'Clamped.' },
    ]);
    expect(discarded).toBe(3);
  });
});
```

- [ ] **Step 3: Run it to verify it fails**

Run: `npx vitest run src/lib/json.test.ts`
Expected: FAIL (cannot resolve `./json`).

- [ ] **Step 4: Implement `src/lib/json.ts`**

```ts
import { CONCEPT_IDS, type ConceptId, type GenreSetting, type SettingSource } from '../shared/style-profile';
import { SETTING_KEYS, type Marker, type PhotoAnalysis, type PhotoSettings, type Synthesis, type Theme } from '../types';

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export interface Validated<T> {
  data: T;
  discarded: number;
}

export const MAX_THEMES = 6;

export function parseJSON(text: string): unknown {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(cleaned);
  } catch {
    // fall through
  }
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(cleaned.slice(start, end + 1));
    } catch {
      // fall through
    }
  }
  throw new ValidationError('The model did not return valid JSON.');
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function str(v: unknown): string {
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return '';
}

function list(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'theme';
}

export function validateAnalysis(raw: unknown): Validated<PhotoAnalysis> {
  if (!isObj(raw)) throw new ValidationError('The photo analysis was not an object.');
  const genre = str(raw.genre).toLowerCase();
  if (!genre) throw new ValidationError('The photo analysis had no genre.');
  const estimate = isObj(raw.settingsEstimate) ? raw.settingsEstimate : {};
  const settings: PhotoSettings = {};
  for (const key of SETTING_KEYS) {
    const value = str(estimate[key]);
    if (value) settings[key] = { value, source: 'estimate' };
  }
  const rawTraits = list(raw.traits);
  const traits = rawTraits
    .filter(isObj)
    .map((t) => ({ name: str(t.name), description: str(t.description) }))
    .filter((t) => t.name);
  return {
    data: { genre, subject: str(raw.subject), settings, reasoning: str(estimate.reasoning), traits },
    discarded: rawTraits.length - traits.length,
  };
}

const SOURCES: SettingSource[] = ['exif', 'estimate', 'mixed'];

export function validateSynthesis(raw: unknown, photoIds: string[]): Validated<Synthesis> {
  if (!isObj(raw)) throw new ValidationError('The style summary was not an object.');
  let discarded = 0;
  const seen = new Set<string>();
  const themes: Theme[] = [];

  for (const t of list(raw.themes)) {
    if (!isObj(t) || !str(t.name) || !str(t.summary)) {
      discarded++;
      continue;
    }
    const name = str(t.name);
    let id = slugify(str(t.id) || name);
    let n = 2;
    while (seen.has(id)) id = `${slugify(str(t.id) || name)}-${n++}`;
    seen.add(id);

    const rawPhotoIds = list(t.photoIds).map(str);
    const keptPhotoIds = rawPhotoIds.filter((p) => photoIds.includes(p));
    discarded += rawPhotoIds.length - keptPhotoIds.length;

    const concepts = list(t.concepts)
      .map(str)
      .filter((c): c is ConceptId => (CONCEPT_IDS as readonly string[]).includes(c));

    themes.push({
      id,
      name,
      summary: str(t.summary),
      howTo: str(t.howTo),
      lookFor: str(t.lookFor),
      adjustments: list(t.adjustments).map(str).filter(Boolean).slice(0, 4),
      concepts,
      photoIds: keptPhotoIds,
    });
  }

  if (themes.length === 0) throw new ValidationError('The style summary had no usable themes.');
  if (themes.length > MAX_THEMES) {
    discarded += themes.length - MAX_THEMES;
    themes.length = MAX_THEMES;
  }

  const genreSettings: GenreSetting[] = [];
  for (const g of list(raw.genreSettings)) {
    if (!isObj(g) || !str(g.genre)) {
      discarded++;
      continue;
    }
    const source = str(g.source) as SettingSource;
    const entry: GenreSetting = { genre: str(g.genre).toLowerCase(), source: SOURCES.includes(source) ? source : 'estimate' };
    for (const key of SETTING_KEYS) {
      const value = str(g[key]);
      if (value) entry[key] = value;
    }
    genreSettings.push(entry);
  }

  return { data: { themes, genreSettings }, discarded };
}

export function validateAnnotation(raw: unknown, themeIds: string[]): Validated<Marker[]> {
  if (!isObj(raw)) throw new ValidationError('The annotation was not an object.');
  let discarded = 0;
  const markers: Marker[] = [];
  for (const m of list(raw.markers)) {
    if (!isObj(m)) {
      discarded++;
      continue;
    }
    const themeId = str(m.themeId);
    const x = typeof m.x === 'number' ? m.x : Number.NaN;
    const y = typeof m.y === 'number' ? m.y : Number.NaN;
    const note = str(m.note);
    if (!themeIds.includes(themeId) || !Number.isFinite(x) || !Number.isFinite(y) || !note) {
      discarded++;
      continue;
    }
    const cx = Math.min(1, Math.max(0, x));
    const cy = Math.min(1, Math.max(0, y));
    if (cx !== x || cy !== y) discarded++;
    markers.push({ themeId, x: cx, y: cy, note });
  }
  return { data: markers, discarded };
}
```

Note: the clamped marker is kept but counted in `discarded` so the UI's "some details were adjusted or discarded" note appears. The test expects `discarded` 3 = clamp (1) + unknown theme (1) + non-numeric x (1).

- [ ] **Step 5: Run tests**

Run: `npx vitest run src/lib/json.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/types.ts src/lib/json.ts src/lib/json.test.ts
git commit -m "feat: add app types and validators for AI responses" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Settings and the OpenRouter client

**Files:**
- Create: `src/lib/settings.ts`, `src/lib/openrouter.ts`
- Test: `src/lib/settings.test.ts`, `src/lib/openrouter.test.ts`

**Interfaces:**
- Consumes: `parseJSON`, `ValidationError` (Task 3); `CallMeta` (Task 3).
- Produces (`settings.ts`): `DEFAULT_MODEL = 'google/gemini-2.5-flash'`, `interface Settings { apiKey: string; model: string; onsiteUrl: string }`, `getSettings(): Settings`, `saveSettings(patch: Partial<Settings>): Settings`.
- Produces (`openrouter.ts`): `TIMEOUT_MS = 30000`, `STRICT_RETRY: string`, `type ApiErrorKind`, `class ApiError { kind: ApiErrorKind; raw?: string }`, `interface CostEntry`, `getCostLog(): CostEntry[]`, `sessionTotal(entries?: CostEntry[]): number`, `subscribeCost(fn: () => void): () => void`, `resetCostLog(): void`, `getKey(): string`, `hasKey(): boolean`, `type ContentPart`, `interface ChatRequest { op: string; system: string; user: string | ContentPart[]; timeoutMs?: number }`, `chatJSON<T>(req: ChatRequest, validate: (raw: unknown) => T): Promise<{ value: T; meta: CallMeta }>`, `errorMessage(err: unknown): string`.

- [ ] **Step 1: Write the failing test `src/lib/settings.test.ts`**

```ts
import { expect, it } from 'vitest';
import { DEFAULT_MODEL, getSettings, saveSettings } from './settings';

it('returns defaults when nothing is stored', () => {
  expect(getSettings()).toEqual({ apiKey: '', model: DEFAULT_MODEL, onsiteUrl: '' });
});

it('merges and persists patches', () => {
  saveSettings({ apiKey: 'sk-1' });
  saveSettings({ onsiteUrl: 'https://onsite.example/' });
  expect(getSettings()).toEqual({ apiKey: 'sk-1', model: DEFAULT_MODEL, onsiteUrl: 'https://onsite.example/' });
});

it('survives corrupted storage', () => {
  localStorage.setItem('photogenic.settings', '{not json');
  expect(getSettings().model).toBe(DEFAULT_MODEL);
});
```

- [ ] **Step 2: Write the failing test `src/lib/openrouter.test.ts`**

```ts
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ValidationError } from './json';
import { chatJSON, getCostLog, resetCostLog, sessionTotal, STRICT_RETRY } from './openrouter';
import { saveSettings } from './settings';

function reply(body: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, statusText: 'status', json: async () => body } as unknown as Response;
}
const okBody = (content: string, cost = 0.001) => ({
  model: 'google/gemini-2.5-flash',
  choices: [{ message: { content } }],
  usage: { cost, prompt_tokens: 10, completion_tokens: 5 },
});
const req = { op: 'test', system: 'SYS', user: 'hello' };
const passthrough = (raw: unknown) => raw as { a: number };

beforeEach(() => {
  resetCostLog();
  saveSettings({ apiKey: 'sk-test' });
});

describe('chatJSON', () => {
  it('fails with kind nokey when no key is available', async () => {
    saveSettings({ apiKey: '' });
    vi.stubEnv('VITE_OPENROUTER_KEY', '');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(chatJSON(req, passthrough)).rejects.toMatchObject({ kind: 'nokey' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns validated JSON, sends auth/model/json mode, and records cost', async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(okBody('{"a":1}', 0.002)));
    vi.stubGlobal('fetch', fetchMock);
    const res = await chatJSON(req, passthrough);
    expect(res.value).toEqual({ a: 1 });
    expect(res.meta).toMatchObject({ model: 'google/gemini-2.5-flash', cost: 0.002 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect(init.headers.Authorization).toBe('Bearer sk-test');
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ model: 'google/gemini-2.5-flash', temperature: 0.2, response_format: { type: 'json_object' }, usage: { include: true } });
    expect(body.messages).toEqual([{ role: 'system', content: 'SYS' }, { role: 'user', content: 'hello' }]);
    expect(getCostLog()).toHaveLength(1);
    expect(sessionTotal()).toBeCloseTo(0.002);
  });

  it.each([
    [401, 'auth'],
    [402, 'credit'],
    [429, 'rate'],
    [500, 'server'],
  ])('maps HTTP %i to kind %s', async (status, kind) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply({ error: { message: 'nope' } }, status)));
    await expect(chatJSON(req, passthrough)).rejects.toMatchObject({ kind });
  });

  it('retries once with a stricter instruction when the JSON is unusable', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(reply(okBody('not json')))
      .mockResolvedValueOnce(reply(okBody('{"a":2}')));
    vi.stubGlobal('fetch', fetchMock);
    const res = await chatJSON(req, passthrough);
    expect(res.value).toEqual({ a: 2 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const second = JSON.parse(fetchMock.mock.calls[1][1].body);
    expect(second.messages[0].content).toBe(`SYS${STRICT_RETRY}`);
    expect(getCostLog()).toHaveLength(2);
  });

  it('treats a validator ValidationError like bad JSON', async () => {
    const strict = (raw: unknown) => {
      if (!(raw as { a?: number }).a) throw new ValidationError('missing a');
      return raw as { a: number };
    };
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(reply(okBody('{"b":1}')))
      .mockResolvedValueOnce(reply(okBody('{"a":3}'))));
    await expect(chatJSON(req, strict)).resolves.toMatchObject({ value: { a: 3 } });
  });

  it('gives up after the retry with kind parse and the raw text', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(reply(okBody('still bad'))));
    await expect(chatJSON(req, passthrough)).rejects.toMatchObject({ kind: 'parse', raw: 'still bad' });
  });

  it('times out with kind timeout', async () => {
    vi.stubGlobal('fetch', vi.fn((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    })));
    await expect(chatJSON({ ...req, timeoutMs: 20 }, passthrough)).rejects.toMatchObject({ kind: 'timeout' });
  });

  it('reports network failures with kind network', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(chatJSON(req, passthrough)).rejects.toMatchObject({ kind: 'network' });
  });
});
```

- [ ] **Step 3: Run them to verify they fail**

Run: `npx vitest run src/lib/settings.test.ts src/lib/openrouter.test.ts`
Expected: FAIL (modules not found).

- [ ] **Step 4: Implement `src/lib/settings.ts`**

```ts
export const DEFAULT_MODEL = 'google/gemini-2.5-flash';

export interface Settings {
  apiKey: string;
  model: string;
  onsiteUrl: string;
}

const KEY = 'photogenic.settings';
const DEFAULTS: Settings = { apiKey: '', model: DEFAULT_MODEL, onsiteUrl: '' };

export function getSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) };
  } catch {
    // storage blocked or corrupted: use defaults
  }
  return { ...DEFAULTS };
}

export function saveSettings(patch: Partial<Settings>): Settings {
  const next = { ...getSettings(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage blocked: settings last only for this page load
  }
  return next;
}
```

- [ ] **Step 5: Implement `src/lib/openrouter.ts`**

```ts
// Every model call goes through this file, so every call is timed, costed and logged.
import type { CallMeta } from '../types';
import { parseJSON, ValidationError } from './json';
import { getSettings } from './settings';

const BASE = 'https://openrouter.ai/api/v1';
export const TIMEOUT_MS = 30_000;
export const STRICT_RETRY =
  '\n\nIMPORTANT: Your previous answer could not be used. Reply with ONLY one JSON object that matches the schema exactly. No markdown, no commentary.';

export type ApiErrorKind = 'nokey' | 'auth' | 'credit' | 'rate' | 'timeout' | 'network' | 'server' | 'parse';

export class ApiError extends Error {
  kind: ApiErrorKind;
  raw?: string;
  constructor(message: string, kind: ApiErrorKind, raw?: string) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.raw = raw;
  }
}

// ---- Cost log (sessionStorage so a refresh keeps the session total) ----------
export interface CostEntry {
  op: string;
  model: string;
  ms: number;
  cost: number | null;
  tokensIn: number | null;
  tokensOut: number | null;
  at: number;
}

const LOG_KEY = 'photogenic.costLog';
let log: CostEntry[] = loadLog();
const listeners = new Set<() => void>();

function loadLog(): CostEntry[] {
  try {
    return JSON.parse(sessionStorage.getItem(LOG_KEY) ?? '[]') as CostEntry[];
  } catch {
    return [];
  }
}

function emit() {
  listeners.forEach((fn) => fn());
}

function record(entry: CostEntry) {
  log = [...log, entry];
  try {
    sessionStorage.setItem(LOG_KEY, JSON.stringify(log));
  } catch {
    // ignore: in-memory log still works
  }
  emit();
}

export function getCostLog(): CostEntry[] {
  return log;
}

export function sessionTotal(entries: CostEntry[] = log): number {
  return entries.reduce((sum, e) => sum + (e.cost ?? 0), 0);
}

export function subscribeCost(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function resetCostLog() {
  log = [];
  try {
    sessionStorage.removeItem(LOG_KEY);
  } catch {
    // ignore
  }
  emit();
}

// ---- Key -------------------------------------------------------------------------
export function getKey(): string {
  const stored = getSettings().apiKey.trim();
  if (stored) return stored;
  if (import.meta.env.DEV) return (import.meta.env.VITE_OPENROUTER_KEY ?? '').trim();
  return '';
}

export function hasKey(): boolean {
  return getKey() !== '';
}

// ---- Requests --------------------------------------------------------------------
export type ContentPart = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };

export interface ChatRequest {
  op: string;
  system: string;
  user: string | ContentPart[];
  timeoutMs?: number;
}

interface OpenRouterReply {
  model?: string;
  error?: { message?: string };
  usage?: { cost?: number; prompt_tokens?: number; completion_tokens?: number };
  choices?: Array<{ message?: { content?: string | null } }>;
}

async function chatOnce(req: ChatRequest, extraSystem: string): Promise<{ text: string; meta: CallMeta }> {
  const key = getKey();
  if (!key) throw new ApiError('No OpenRouter key yet. Open ⚙ Settings and paste your key.', 'nokey');
  const { model } = getSettings();
  const controller = new AbortController();
  const timeoutMs = req.timeoutMs ?? TIMEOUT_MS;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = performance.now();

  let response: Response;
  let data: OpenRouterReply;
  try {
    response = await fetch(`${BASE}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        usage: { include: true },
        messages: [
          { role: 'system', content: req.system + extraSystem },
          { role: 'user', content: req.user },
        ],
      }),
    });
    data = (await response.json().catch(() => ({}))) as OpenRouterReply;
  } catch {
    if (controller.signal.aborted) {
      throw new ApiError(`The AI took too long to answer (over ${Math.round(timeoutMs / 1000)} seconds).`, 'timeout');
    }
    throw new ApiError('Could not reach OpenRouter. Check your connection and try again.', 'network');
  } finally {
    clearTimeout(timer);
  }

  const ms = Math.round(performance.now() - started);
  if (!response.ok) {
    const msg = data.error?.message || response.statusText || `HTTP ${response.status}`;
    if (response.status === 401) throw new ApiError(`OpenRouter rejected the key (${msg}). Check it in ⚙ Settings.`, 'auth');
    if (response.status === 402) throw new ApiError(`This key is out of credit (${msg}).`, 'credit');
    if (response.status === 429) throw new ApiError(`Too many requests right now (${msg}). Wait a moment and retry.`, 'rate');
    throw new ApiError(`OpenRouter error: ${msg}`, 'server');
  }

  const usage = data.usage ?? {};
  const usedModel = data.model || model;
  const cost = typeof usage.cost === 'number' ? usage.cost : null;
  record({
    op: req.op,
    model: usedModel,
    ms,
    cost,
    tokensIn: usage.prompt_tokens ?? null,
    tokensOut: usage.completion_tokens ?? null,
    at: Date.now(),
  });
  return { text: data.choices?.[0]?.message?.content ?? '', meta: { model: usedModel, ms, cost } };
}

/** JSON call with one automatic stricter retry. `validate` may throw ValidationError to trigger the retry. */
export async function chatJSON<T>(req: ChatRequest, validate: (raw: unknown) => T): Promise<{ value: T; meta: CallMeta }> {
  let lastText = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    const reply = await chatOnce(req, attempt === 0 ? '' : STRICT_RETRY);
    lastText = reply.text;
    try {
      return { value: validate(parseJSON(reply.text)), meta: reply.meta };
    } catch (err) {
      if (!(err instanceof ValidationError)) throw err;
    }
  }
  throw new ApiError("Couldn't read the AI's answer.", 'parse', lastText);
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
```

- [ ] **Step 6: Run tests**

Run: `npx vitest run src/lib/settings.test.ts src/lib/openrouter.test.ts`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/lib/settings.ts src/lib/settings.test.ts src/lib/openrouter.ts src/lib/openrouter.test.ts
git commit -m "feat: add settings store and OpenRouter client with cost log and retries" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: EXIF reading and image preparation

**Files:**
- Create: `src/lib/exif.ts`, `src/lib/images.ts`
- Test: `src/lib/exif.test.ts`, `src/lib/images.test.ts`

**Interfaces:**
- Consumes: `ExifSettings`, `PhotoSettings`, `SETTING_KEYS` (Task 3).
- Produces: `formatShutter(seconds: number): string`, `normalizeExif(raw: Record<string, unknown> | null | undefined): ExifSettings | null`, `readExif(file: Blob): Promise<ExifSettings | null>`, `mergeSettings(estimate: PhotoSettings, exif: ExifSettings | null): PhotoSettings`; `FULL_MAX = 1024`, `THUMB_MAX = 256`, `fitWithin(w: number, h: number, max: number): { width: number; height: number }`, `prepareImage(file: Blob): Promise<{ full: string; thumb: string; width: number; height: number }>`.

- [ ] **Step 1: Write the failing tests**

`src/lib/exif.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { formatShutter, mergeSettings, normalizeExif } from './exif';

describe('formatShutter', () => {
  it.each([
    [0.001, '1/1000s'],
    [1 / 3, '1/3s'],
    [2, '2s'],
    [1.5, '1.5s'],
    [0, ''],
  ])('%f → %s', (input, out) => expect(formatShutter(input)).toBe(out));
});

describe('normalizeExif', () => {
  it('maps camera tags to display strings', () => {
    expect(normalizeExif({
      ExposureTime: 0.001, FNumber: 2.8, ISO: 400, FocalLength: 50,
      LensModel: 'NIKKOR Z 50mm f/1.8 S', Make: 'NIKON CORPORATION', Model: 'NIKON Z 6_2',
    })).toEqual({
      shutter: '1/1000s', aperture: 'f/2.8', iso: '400', focal: '50mm',
      lens: 'NIKKOR Z 50mm f/1.8 S', camera: 'NIKON CORPORATION NIKON Z 6_2',
    });
  });

  it('reads ISOSpeedRatings arrays', () => {
    expect(normalizeExif({ ISOSpeedRatings: [800] })).toEqual({ iso: '800' });
  });

  it('returns null without any exposure setting', () => {
    expect(normalizeExif({ Make: 'Apple' })).toBeNull();
    expect(normalizeExif(undefined)).toBeNull();
  });
});

describe('mergeSettings', () => {
  it('lets photo data override estimates field by field', () => {
    expect(mergeSettings(
      { shutter: { value: '1/500s', source: 'estimate' }, aperture: { value: 'f/4', source: 'estimate' } },
      { aperture: 'f/2.8', iso: '400' },
    )).toEqual({
      shutter: { value: '1/500s', source: 'estimate' },
      aperture: { value: 'f/2.8', source: 'exif' },
      iso: { value: '400', source: 'exif' },
    });
  });
});
```

`src/lib/images.test.ts`:
```ts
import { expect, it } from 'vitest';
import { fitWithin } from './images';

it.each([
  [4000, 3000, 1024, { width: 1024, height: 768 }],
  [3000, 4000, 256, { width: 192, height: 256 }],
  [800, 600, 1024, { width: 800, height: 600 }],
])('fitWithin(%i, %i, %i)', (w, h, max, out) => {
  expect(fitWithin(w, h, max)).toEqual(out);
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run src/lib/exif.test.ts src/lib/images.test.ts`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `src/lib/exif.ts`**

```ts
import exifr from 'exifr';
import { SETTING_KEYS, type ExifSettings, type PhotoSettings } from '../types';

const TAGS = ['ExposureTime', 'FNumber', 'ISO', 'ISOSpeedRatings', 'FocalLength', 'LensModel', 'Make', 'Model'];

function num(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined;
}

export function formatShutter(seconds: number): string {
  if (!(seconds > 0)) return '';
  if (seconds >= 1) return `${Number(seconds.toFixed(1))}s`;
  return `1/${Math.round(1 / seconds)}s`;
}

export function normalizeExif(raw: Record<string, unknown> | null | undefined): ExifSettings | null {
  if (!raw) return null;
  const out: ExifSettings = {};
  const exposure = num(raw.ExposureTime);
  if (exposure) out.shutter = formatShutter(exposure);
  const f = num(raw.FNumber);
  if (f) out.aperture = `f/${Number(f.toFixed(1))}`;
  const iso = num(raw.ISO) ?? (Array.isArray(raw.ISOSpeedRatings) ? num(raw.ISOSpeedRatings[0]) : num(raw.ISOSpeedRatings));
  if (iso) out.iso = String(Math.round(iso));
  const focal = num(raw.FocalLength);
  if (focal) out.focal = `${Math.round(focal)}mm`;
  if (typeof raw.LensModel === 'string' && raw.LensModel.trim()) out.lens = raw.LensModel.trim();
  const camera = [raw.Make, raw.Model]
    .filter((s): s is string => typeof s === 'string' && s.trim() !== '')
    .map((s) => s.trim())
    .join(' ');
  if (camera) out.camera = camera;
  return out.shutter || out.aperture || out.iso || out.focal ? out : null;
}

export async function readExif(file: Blob): Promise<ExifSettings | null> {
  try {
    return normalizeExif(await exifr.parse(file, TAGS));
  } catch {
    return null;
  }
}

export function mergeSettings(estimate: PhotoSettings, exif: ExifSettings | null): PhotoSettings {
  const out: PhotoSettings = { ...estimate };
  if (exif) {
    for (const key of SETTING_KEYS) {
      const value = exif[key];
      if (value) out[key] = { value, source: 'exif' };
    }
  }
  return out;
}
```

- [ ] **Step 4: Implement `src/lib/images.ts`**

```ts
export const FULL_MAX = 1024;
export const THUMB_MAX = 256;

export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

type Source = ImageBitmap | HTMLImageElement;

async function decode(file: Blob): Promise<Source> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      // fall back to <img>
    }
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not open this image.'));
    };
    img.src = url;
  });
}

function render(src: Source, w: number, h: number, max: number, quality: number) {
  const size = fitWithin(w, h, max);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot resize images.');
  ctx.drawImage(src, 0, 0, size.width, size.height);
  return { dataUrl: canvas.toDataURL('image/jpeg', quality), ...size };
}

export async function prepareImage(file: Blob): Promise<{ full: string; thumb: string; width: number; height: number }> {
  const src = await decode(file);
  const w = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
  const h = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
  const full = render(src, w, h, FULL_MAX, 0.85);
  const thumb = render(src, w, h, THUMB_MAX, 0.7);
  if (!(src instanceof HTMLImageElement)) src.close();
  return { full: full.dataUrl, thumb: thumb.dataUrl, width: full.width, height: full.height };
}
```

- [ ] **Step 5: Run tests**

Run: `npx vitest run src/lib/exif.test.ts src/lib/images.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/lib/exif.ts src/lib/exif.test.ts src/lib/images.ts src/lib/images.test.ts
git commit -m "feat: read EXIF settings and downscale photos in the browser" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Style profile building and handoff encoding

**Files:**
- Create: `src/lib/profile.ts`
- Test: `src/lib/profile.test.ts`

**Interfaces:**
- Consumes: contract (Task 2), `CONCEPTS`, `computeLevel`, `defaultConcepts` (Task 2), `AboutAnswers`, `GenreSetting`, `Synthesis`, `Theme` (Task 3).
- Produces: `QR_MAX_LINK = 2000`, `LENS_LABELS: Record<Lens, string>`, `gearLabel(gear: Gear | null): string`, `interface InjectionInput { themes: Theme[]; genreSettings: GenreSetting[]; level: Level; concepts: Record<ConceptId, Familiarity>; gear: Gear | null }`, `buildPromptInjection(i: InjectionInput): string`, `interface BuildProfileArgs { name: string; about: AboutAnswers | null; synthesis: Synthesis; selectedThemeIds: string[]; id?: string; now?: Date }`, `buildProfile(a: BuildProfileArgs): StyleProfile`, `encodeProfile(p: StyleProfile): string`, `decodeProfile(code: string): StyleProfile`, `handoffLink(onsiteUrl: string, p: StyleProfile): string`, `fitsInQr(link: string): boolean`, `profileFileName(p: StyleProfile): string`.

- [ ] **Step 1: Write the failing test `src/lib/profile.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { CONCEPT_IDS } from '../shared/style-profile';
import type { AboutAnswers, Synthesis } from '../types';
import { defaultConcepts } from './level';
import { buildProfile, buildPromptInjection, decodeProfile, encodeProfile, fitsInQr, gearLabel, handoffLink, profileFileName } from './profile';

const synthesis: Synthesis = {
  themes: [
    { id: 'thirds', name: 'Rule of thirds', summary: 'Subjects sit on a third.', howTo: 'Use the grid.', lookFor: 'Subject on a grid line', adjustments: ['Move the subject off center'], concepts: ['ruleOfThirds'], photoIds: ['p1'] },
    { id: 'deep-focus', name: 'Deep focus', summary: 'Everything is sharp.', howTo: 'Use f/8.', lookFor: 'Sharp near and far', adjustments: ['Narrow the aperture'], concepts: ['apertureDof'], photoIds: ['p1'] },
  ],
  genreSettings: [{ genre: 'landscape', aperture: 'f/8', shutter: '1/250s', source: 'estimate' }],
};

const advanced: AboutAnswers = {
  gear: { kind: 'camera', model: 'Nikon Z6II', lenses: ['prime', 'telephoto'] },
  concepts: Object.fromEntries(CONCEPT_IDS.map((id) => [id, 'know'])) as AboutAnswers['concepts'],
  skipped: false,
};

describe('gearLabel', () => {
  it('describes cameras, phones, and unknown gear', () => {
    expect(gearLabel(advanced.gear)).toBe('a dedicated camera (Nikon Z6II) with prime, telephoto lenses');
    expect(gearLabel({ kind: 'phone', lenses: [] })).toBe('a phone camera');
    expect(gearLabel(null)).toBe('unknown');
  });
});

describe('buildPromptInjection', () => {
  it('writes plain-language rules for beginners with unknown gear', () => {
    const text = buildPromptInjection({ themes: synthesis.themes, genreSettings: synthesis.genreSettings, level: 'beginner', concepts: defaultConcepts(), gear: null });
    expect(text).toContain('beginner');
    expect(text).toContain('plain, everyday words');
    expect(text).toContain('Gear: unknown');
    expect(text).toContain('1. Rule of thirds: Subjects sit on a third.');
    expect(text).toContain('- landscape: shutter 1/250s, aperture f/8 (estimated)');
    expect(text).not.toMatch(/\n\n\n/);
  });

  it('allows technical language and names known concepts for advanced users', () => {
    const text = buildPromptInjection({ themes: synthesis.themes, genreSettings: [], level: 'advanced', concepts: advanced.concepts, gear: advanced.gear });
    expect(text).toContain('exact settings');
    expect(text).toContain('Concepts they know (OK to name): Rule of thirds');
    expect(text).toContain('Nikon Z6II');
    expect(text).not.toContain('Starting settings by genre');
  });
});

describe('buildProfile', () => {
  it('keeps only selected themes and derives the level', () => {
    const p = buildProfile({ name: '  Sunset hikes ', about: advanced, synthesis, selectedThemeIds: ['deep-focus'], id: 'abc', now: new Date('2026-11-27T12:00:00Z') });
    expect(p).toMatchObject({ version: 1, id: 'abc', name: 'Sunset hikes', createdAt: '2026-11-27T12:00:00.000Z' });
    expect(p.user.level).toBe('advanced');
    expect(p.themes).toEqual([{ id: 'deep-focus', name: 'Deep focus', summary: 'Everything is sharp.', lookFor: 'Sharp near and far', adjustments: ['Narrow the aperture'] }]);
    expect(p.promptInjection).toContain('Deep focus');
    expect(p.promptInjection).not.toContain('Rule of thirds:');
  });

  it('defaults to beginner, unknown gear, and "My style" when About was skipped', () => {
    const p = buildProfile({ name: '', about: null, synthesis, selectedThemeIds: ['thirds'] });
    expect(p.name).toBe('My style');
    expect(p.user).toEqual({ level: 'beginner', concepts: defaultConcepts(), gear: null });
  });
});

describe('handoff encoding', () => {
  const profile = buildProfile({ name: 'Test', about: advanced, synthesis, selectedThemeIds: ['thirds', 'deep-focus'], id: 'id1' });

  it('round-trips through encode/decode', () => {
    expect(decodeProfile(encodeProfile(profile))).toEqual(profile);
  });

  it('uses URL-safe characters only', () => {
    expect(encodeProfile(profile)).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('builds the link and replaces any existing fragment', () => {
    const link = handoffLink('https://onsite.example/app#old', profile);
    expect(link.startsWith('https://onsite.example/app#profile=')).toBe(true);
  });

  it('keeps a typical profile small enough for a QR code', () => {
    expect(fitsInQr(handoffLink('https://onsite.example/', profile))).toBe(true);
    expect(fitsInQr('x'.repeat(2001))).toBe(false);
  });

  it('rejects damaged codes', () => {
    expect(() => decodeProfile('not-a-real-code')).toThrow();
  });

  it('names the download after the profile', () => {
    expect(profileFileName({ ...profile, name: 'Sunset Hikes!' })).toBe('photogenic-sunset-hikes.json');
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/lib/profile.test.ts`
Expected: FAIL (cannot resolve `./profile`).

- [ ] **Step 3: Implement `src/lib/profile.ts`**

```ts
import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';
import {
  STYLE_PROFILE_VERSION,
  type ConceptId,
  type Familiarity,
  type Gear,
  type Lens,
  type Level,
  type StyleProfile,
} from '../shared/style-profile';
import type { AboutAnswers, GenreSetting, Synthesis, Theme } from '../types';
import { CONCEPTS, computeLevel, defaultConcepts } from './level';

export const QR_MAX_LINK = 2000;

export const LENS_LABELS: Record<Lens, string> = {
  kitZoom: 'kit zoom',
  prime: 'prime',
  telephoto: 'telephoto',
  wide: 'wide-angle',
};

export function gearLabel(gear: Gear | null): string {
  if (!gear) return 'unknown';
  const model = gear.model ? ` (${gear.model})` : '';
  if (gear.kind === 'phone') return `a phone camera${model}`;
  const lenses = gear.lenses.length
    ? ` with ${gear.lenses.map((l) => LENS_LABELS[l]).join(', ')} lens${gear.lenses.length > 1 ? 'es' : ''}`
    : '';
  return `a dedicated camera${model}${lenses}`;
}

const LEVEL_RULES: Record<Level, string> = {
  beginner:
    'The photographer is a beginner. Use plain, everyday words and no jargon. Describe physical actions ("step left", "get lower", "wait for them to look up"). Do not give exact camera numbers.',
  intermediate:
    'The photographer is intermediate. Use the concept names they know (listed below) and explain any other technical term in a few words. Give camera changes as simple directions ("use a faster shutter").',
  advanced: 'The photographer is advanced. Technical terms and exact settings (for example 1/1000s or f/2.8) are fine.',
};

function gearRule(gear: Gear | null): string {
  if (!gear) return 'Gear: unknown. Give settings as ranges and do not assume specific lenses.';
  if (gear.kind === 'phone') {
    return `Gear: ${gearLabel(gear)}. Favor framing, position, timing and light; avoid manual aperture or shutter advice.`;
  }
  return `Gear: ${gearLabel(gear)}. Only suggest what this gear can do.`;
}

function settingLine(g: GenreSetting): string {
  const parts = [
    g.shutter && `shutter ${g.shutter}`,
    g.aperture && `aperture ${g.aperture}`,
    g.iso && `ISO ${g.iso}`,
    g.focal && `focal length ${g.focal}`,
  ].filter(Boolean);
  const source =
    g.source === 'exif' ? "from the reference photos' data" : g.source === 'mixed' ? 'partly from photo data, partly estimated' : 'estimated';
  return `- ${g.genre}: ${parts.length ? parts.join(', ') : 'no specific settings'} (${source})`;
}

export interface InjectionInput {
  themes: Theme[];
  genreSettings: GenreSetting[];
  level: Level;
  concepts: Record<ConceptId, Familiarity>;
  gear: Gear | null;
}

export function buildPromptInjection(i: InjectionInput): string {
  const known = CONCEPTS.filter((c) => i.concepts[c.id] === 'know').map((c) => c.label);
  const unknown = CONCEPTS.filter((c) => i.concepts[c.id] !== 'know').map((c) => c.label);
  const lines: string[] = [
    'You are PhotoGENic, coaching a photographer during a live shoot. After each photo, give ONE short, specific suggestion that moves the next shot toward their chosen style.',
    LEVEL_RULES[i.level],
    known.length ? `Concepts they know (OK to name): ${known.join(', ')}.` : 'They are not familiar with photography terms yet.',
  ];
  if (unknown.length) lines.push(`Explain in plain words, or avoid: ${unknown.join(', ')}.`);
  lines.push(gearRule(i.gear), '', 'Their chosen style themes:');
  i.themes.forEach((t, n) => {
    const fixes = t.adjustments.length ? ` Typical fixes: ${t.adjustments.join('; ')}.` : '';
    lines.push(`${n + 1}. ${t.name}: ${t.summary} Look for: ${t.lookFor || 'n/a'}.${fixes}`);
  });
  if (i.genreSettings.length) {
    lines.push('', 'Starting settings by genre:', ...i.genreSettings.map(settingLine));
  }
  lines.push(
    '',
    'Rules: one suggestion at a time; point at something visible in the photo; if the shot already matches the style, say to keep it; never invent details you cannot see.',
  );
  return lines.join('\n');
}

export interface BuildProfileArgs {
  name: string;
  about: AboutAnswers | null;
  synthesis: Synthesis;
  selectedThemeIds: string[];
  id?: string;
  now?: Date;
}

export function buildProfile(a: BuildProfileArgs): StyleProfile {
  const concepts = a.about?.concepts ?? defaultConcepts();
  const level = computeLevel(concepts);
  const gear = a.about?.gear ?? null;
  const themes = a.synthesis.themes.filter((t) => a.selectedThemeIds.includes(t.id));
  const genreSettings = a.synthesis.genreSettings.map((g) => ({ ...g }));
  return {
    version: STYLE_PROFILE_VERSION,
    id: a.id ?? crypto.randomUUID(),
    name: a.name.trim() || 'My style',
    createdAt: (a.now ?? new Date()).toISOString(),
    user: { level, concepts, gear },
    themes: themes.map((t) => ({ id: t.id, name: t.name, summary: t.summary, lookFor: t.lookFor, adjustments: t.adjustments })),
    genreSettings,
    promptInjection: buildPromptInjection({ themes, genreSettings, level, concepts, gear }),
  };
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(code: string): Uint8Array {
  const b64 = code.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function encodeProfile(p: StyleProfile): string {
  return toBase64Url(deflateSync(strToU8(JSON.stringify(p)), { level: 9 }));
}

export function decodeProfile(code: string): StyleProfile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(strFromU8(inflateSync(fromBase64Url(code))));
  } catch {
    throw new Error('This profile code is damaged or incomplete.');
  }
  if (typeof parsed !== 'object' || parsed === null || (parsed as { version?: unknown }).version !== STYLE_PROFILE_VERSION) {
    throw new Error('Unsupported profile version.');
  }
  return parsed as StyleProfile;
}

export function handoffLink(onsiteUrl: string, p: StyleProfile): string {
  return `${onsiteUrl.trim().replace(/#.*$/, '')}#profile=${encodeProfile(p)}`;
}

export function fitsInQr(link: string): boolean {
  return link.length <= QR_MAX_LINK;
}

export function profileFileName(p: StyleProfile): string {
  const slug = p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'style';
  return `photogenic-${slug}.json`;
}
```

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/lib/profile.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/profile.ts src/lib/profile.test.ts
git commit -m "feat: build StyleProfile, prompt injection, and QR handoff encoding" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: AI calls and prompt templates

**Files:**
- Create: `src/ai/prompts.ts`, `src/ai/analyzePhoto.ts`, `src/ai/synthesize.ts`, `src/ai/annotate.ts`
- Test: `src/ai/ai.test.ts`

**Interfaces:**
- Consumes: `chatJSON`, `ContentPart`, `ChatRequest` (Task 4); validators (Task 3); `mergeSettings` (Task 5); `gearLabel` (Task 6); `CONCEPTS`, `computeLevel`, `defaultConcepts` (Task 2).
- Produces: `GENRES`, `audience(about: AboutAnswers | null): string`, `ANALYZE_SYSTEM`, `analyzeUser(gear)`, `synthesizeSystem(about)`, `synthesizeUser(photos, analyses)`, `annotateSystem(about)`, `annotateUser(photo, themes)`; `analyzePhoto(photo: PhotoRecord, gear: Gear | null): Promise<AiResult<PhotoAnalysis>>`; `SYNTH_TIMEOUT_MS = 60000`; `synthesize(photos: PhotoRecord[], analyses: Record<string, PhotoAnalysis>, about: AboutAnswers | null): Promise<AiResult<Synthesis>>`; `annotate(photo: PhotoRecord, themes: Theme[], about: AboutAnswers | null): Promise<AiResult<Marker[]>>`.

- [ ] **Step 1: Write the failing test `src/ai/ai.test.ts`**

```ts
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chatJSON, type ChatRequest } from '../lib/openrouter';
import type { PhotoRecord, Theme } from '../types';
import { analyzePhoto } from './analyzePhoto';
import { annotate } from './annotate';
import { synthesize } from './synthesize';

vi.mock('../lib/openrouter', () => ({ chatJSON: vi.fn() }));

const meta = { model: 'google/gemini-2.5-flash', ms: 900, cost: 0.0003 };
let lastReq: ChatRequest | null = null;

function respondWith(raw: unknown) {
  vi.mocked(chatJSON).mockImplementation((async (req: ChatRequest, validate: (r: unknown) => unknown) => {
    lastReq = req;
    return { value: validate(raw), meta };
  }) as unknown as typeof chatJSON);
}

const photo = (id: string, exif: PhotoRecord['exif'] = null): PhotoRecord => ({
  id, name: `${id}.jpg`, full: `data:image/jpeg;base64,FULL${id}`, thumb: `data:image/jpeg;base64,THUMB${id}`, width: 1024, height: 768, exif,
});

beforeEach(() => {
  vi.resetAllMocks();
  lastReq = null;
});

describe('analyzePhoto', () => {
  it('sends the full image and lets EXIF override estimates', async () => {
    respondWith({ genre: 'Action', subject: 'cyclist', settingsEstimate: { shutter: '1/500s', aperture: 'f/4', reasoning: 'Frozen wheels.' }, traits: [{ name: 'Frozen motion', description: 'Wheels are sharp.' }] });
    const res = await analyzePhoto(photo('p1', { shutter: '1/1000s' }), null);
    expect(res.data.genre).toBe('action');
    expect(res.data.settings.shutter).toEqual({ value: '1/1000s', source: 'exif' });
    expect(res.data.settings.aperture).toEqual({ value: 'f/4', source: 'estimate' });
    expect(res.meta).toEqual(meta);
    expect(lastReq?.op).toBe('analyze');
    expect(JSON.stringify(lastReq?.user)).toContain('FULLp1');
  });
});

describe('synthesize', () => {
  it('sends thumbnails and drops unknown photo ids', async () => {
    respondWith({
      themes: [{ id: 'thirds', name: 'Rule of thirds', summary: 'On a third.', photoIds: ['p1', 'zzz'] }],
      genreSettings: [{ genre: 'action', shutter: '1/1000s', source: 'exif' }],
    });
    const analyses = { p1: { genre: 'action', subject: 'a', settings: {}, reasoning: '', traits: [] }, p2: { genre: 'action', subject: 'b', settings: {}, reasoning: '', traits: [] } };
    const res = await synthesize([photo('p1'), photo('p2')], analyses, null);
    expect(res.data.themes[0].photoIds).toEqual(['p1']);
    expect(res.discarded).toBe(1);
    expect(lastReq?.op).toBe('synthesize');
    expect(lastReq?.timeoutMs).toBe(60_000);
    const user = JSON.stringify(lastReq?.user);
    expect(user).toContain('THUMBp1');
    expect(user).toContain('THUMBp2');
    expect(lastReq?.system).toContain('beginner');
  });
});

describe('annotate', () => {
  it('keeps markers only for known themes', async () => {
    respondWith({ markers: [
      { themeId: 'thirds', x: 0.7, y: 0.3, note: 'Sun on the upper-right third.' },
      { themeId: 'other', x: 0.5, y: 0.5, note: 'Unknown theme.' },
    ] });
    const themes: Theme[] = [{ id: 'thirds', name: 'Rule of thirds', summary: 's', howTo: '', lookFor: '', adjustments: [], concepts: [], photoIds: [] }];
    const res = await annotate(photo('p1'), themes, null);
    expect(res.data).toEqual([{ themeId: 'thirds', x: 0.7, y: 0.3, note: 'Sun on the upper-right third.' }]);
    expect(res.discarded).toBe(1);
    expect(lastReq?.op).toBe('annotate');
    expect(JSON.stringify(lastReq?.user)).toContain('FULLp1');
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/ai/ai.test.ts`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `src/ai/prompts.ts`**

```ts
// All prompt templates live here so they can be quoted in the report.
import { CONCEPTS, computeLevel, defaultConcepts } from '../lib/level';
import type { ContentPart } from '../lib/openrouter';
import { gearLabel } from '../lib/profile';
import { CONCEPT_IDS, type Gear, type Level } from '../shared/style-profile';
import type { AboutAnswers, PhotoAnalysis, PhotoRecord, Theme } from '../types';

export const GENRES = ['action', 'landscape', 'nature', 'portrait', 'street', 'architecture', 'event', 'pet', 'food', 'night', 'other'] as const;

const WRITING: Record<Level, string> = {
  beginner: 'Write for a beginner: plain everyday words, no jargon, short sentences.',
  intermediate: 'Write for an intermediate hobbyist: name the concepts they know, briefly explain any others.',
  advanced: 'Write for an advanced photographer: technical terms and exact settings are fine.',
};

export function audience(about: AboutAnswers | null): string {
  const concepts = about?.concepts ?? defaultConcepts();
  const level = computeLevel(concepts);
  const known = CONCEPTS.filter((c) => concepts[c.id] === 'know').map((c) => c.label);
  return [
    `Reader level: ${level}. ${WRITING[level]}`,
    known.length
      ? `Concepts the reader already knows (fine to name): ${known.join(', ')}.`
      : 'The reader does not know photography terms yet; explain any term you use in a few words.',
    `The reader's gear: ${gearLabel(about?.gear ?? null)}.`,
  ].join('\n');
}

export const ANALYZE_SYSTEM = `You analyze ONE reference photo for a photography learning app. The user saved this photo because they like its style.
Describe only what is visible. If the image is a screenshot, ignore app interface elements (buttons, captions, usernames).

Return ONLY a JSON object with exactly these keys:
{
  "genre": one of ${GENRES.map((g) => `"${g}"`).join(', ')},
  "subject": a short phrase naming the main subject,
  "settingsEstimate": {
    "shutter": a typical value such as "1/1000s",
    "aperture": such as "f/2.8",
    "iso": such as "200",
    "focal": a full-frame-equivalent focal length such as "85mm",
    "reasoning": one or two sentences citing visible evidence (frozen or blurred motion, background blur, grain, perspective compression)
  },
  "traits": 3 to 6 items of {"name": a 2-5 word label, "description": one sentence pointing at something visible in THIS photo}, covering composition, light, color, depth and timing
}
Settings are educated guesses from visible evidence. Give one typical value per field, not a range.`;

export function analyzeUser(gear: Gear | null): string {
  return `Analyze this reference photo.${gear ? ` For context only, the user shoots with ${gearLabel(gear)}.` : ''}`;
}

export function synthesizeSystem(about: AboutAnswers | null): string {
  return `You help a photographer understand the style they keep being drawn to. You receive a JSON list of per-photo analyses and a small thumbnail of each reference photo.

Find 2 to 5 themes shared by at least two photos. Prefer specific, checkable themes ("subject placed on a third, facing into open space") over generic praise ("great composition"). Treat the references as a starting point for the user's own style, not a template to copy.

${audience(about)}
"howTo" must be achievable with the reader's gear.

Return ONLY a JSON object:
{
  "themes": [{
    "id": a short kebab-case id,
    "name": 2 to 5 words,
    "summary": one sentence,
    "howTo": one or two sentences on how to get this look while shooting,
    "lookFor": what to check in the frame while shooting,
    "adjustments": 2 to 4 short imperative fixes (e.g. "Step left to clear the background"),
    "concepts": the related ids from [${CONCEPT_IDS.map((c) => `"${c}"`).join(', ')}] (may be empty),
    "photoIds": the photoIds that clearly show this theme
  }],
  "genreSettings": [{
    "genre": a genre present in the photos,
    "shutter", "aperture", "iso", "focal": typical values for this user's photos of that genre (omit unknown ones),
    "source": "exif" if all values come from photo data, "estimate" if none do, "mixed" otherwise
  }]
}
Give exactly one genreSettings entry per genre present.`;
}

export function synthesizeUser(photos: PhotoRecord[], analyses: Record<string, PhotoAnalysis>): ContentPart[] {
  const summary = photos.map((p) => {
    const a = analyses[p.id];
    const settings = Object.fromEntries(
      Object.entries(a.settings).map(([k, v]) => [k, `${v.value} (${v.source === 'exif' ? 'photo data' : 'estimate'})`]),
    );
    return { photoId: p.id, genre: a.genre, subject: a.subject, settings, traits: a.traits };
  });
  return [
    { type: 'text', text: `Per-photo analyses:\n${JSON.stringify(summary, null, 1)}` },
    ...photos.flatMap((p): ContentPart[] => [
      { type: 'text', text: `Thumbnail of photoId ${p.id}:` },
      { type: 'image_url', image_url: { url: p.thumb } },
    ]),
  ];
}

export function annotateSystem(about: AboutAnswers | null): string {
  return `You mark where style themes appear in ONE photo. You receive the photo and a list of themes with ids.

For each theme that is clearly visible in this photo, add one marker at the spot that best shows it. Skip themes that do not appear. At most 6 markers.
x and y are fractions of the image width and height measured from the top-left corner (0 to 1).
"note" is one short sentence that points at something visible, e.g. "The sun sits on the upper-right third."

${audience(about)}

Return ONLY a JSON object:
{"markers": [{"themeId": an id from the list, "x": number, "y": number, "note": string}]}`;
}

export function annotateUser(photo: PhotoRecord, themes: Theme[]): ContentPart[] {
  const list = themes.map((t) => ({ id: t.id, name: t.name, summary: t.summary, lookFor: t.lookFor }));
  return [
    { type: 'text', text: `Themes:\n${JSON.stringify(list, null, 1)}` },
    { type: 'image_url', image_url: { url: photo.full } },
  ];
}
```

- [ ] **Step 4: Implement the three call modules**

`src/ai/analyzePhoto.ts`:
```ts
import { mergeSettings } from '../lib/exif';
import { validateAnalysis } from '../lib/json';
import { chatJSON } from '../lib/openrouter';
import type { Gear } from '../shared/style-profile';
import type { AiResult, PhotoAnalysis, PhotoRecord } from '../types';
import { ANALYZE_SYSTEM, analyzeUser } from './prompts';

export async function analyzePhoto(photo: PhotoRecord, gear: Gear | null): Promise<AiResult<PhotoAnalysis>> {
  const { value, meta } = await chatJSON(
    {
      op: 'analyze',
      system: ANALYZE_SYSTEM,
      user: [
        { type: 'text', text: analyzeUser(gear) },
        { type: 'image_url', image_url: { url: photo.full } },
      ],
    },
    validateAnalysis,
  );
  return {
    data: { ...value.data, settings: mergeSettings(value.data.settings, photo.exif) },
    meta,
    discarded: value.discarded,
  };
}
```

`src/ai/synthesize.ts`:
```ts
import { validateSynthesis } from '../lib/json';
import { chatJSON } from '../lib/openrouter';
import type { AboutAnswers, AiResult, PhotoAnalysis, PhotoRecord, Synthesis } from '../types';
import { synthesizeSystem, synthesizeUser } from './prompts';

export const SYNTH_TIMEOUT_MS = 60_000;

export async function synthesize(
  photos: PhotoRecord[],
  analyses: Record<string, PhotoAnalysis>,
  about: AboutAnswers | null,
): Promise<AiResult<Synthesis>> {
  const ids = photos.map((p) => p.id);
  const { value, meta } = await chatJSON(
    { op: 'synthesize', system: synthesizeSystem(about), user: synthesizeUser(photos, analyses), timeoutMs: SYNTH_TIMEOUT_MS },
    (raw) => validateSynthesis(raw, ids),
  );
  return { data: value.data, meta, discarded: value.discarded };
}
```

`src/ai/annotate.ts`:
```ts
import { validateAnnotation } from '../lib/json';
import { chatJSON } from '../lib/openrouter';
import type { AboutAnswers, AiResult, Marker, PhotoRecord, Theme } from '../types';
import { annotateSystem, annotateUser } from './prompts';

export async function annotate(photo: PhotoRecord, themes: Theme[], about: AboutAnswers | null): Promise<AiResult<Marker[]>> {
  const ids = themes.map((t) => t.id);
  const { value, meta } = await chatJSON(
    { op: 'annotate', system: annotateSystem(about), user: annotateUser(photo, themes) },
    (raw) => validateAnnotation(raw, ids),
  );
  return { data: value.data, meta, discarded: value.discarded };
}
```

- [ ] **Step 5: Run tests**

Run: `npx vitest run src/ai/ai.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/ai
git commit -m "feat: add analyze, synthesize, and annotate model calls with prompt templates" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Session state, persistence, and the AI pipeline

**Files:**
- Create: `src/lib/store.ts`, `src/state/session.tsx`, `src/state/pipeline.ts`, `src/test/fixtures.ts`, `src/test/utils.tsx`
- Test: `src/state/session.test.tsx`, `src/state/pipeline.test.ts`

**Interfaces:**
- Consumes: types (Task 3), `StyleProfile` (Task 2), AI calls (Task 7), `ApiError`, `errorMessage` (Task 4).
- Produces (`store.ts`): `loadSession<T>(): Promise<T | null>`, `saveSession<T>(state: T): Promise<boolean>`, `clearSession(): Promise<void>`.
- Produces (`session.tsx`): types `PhotoStatus`, `SynthesisStatus`, `AnnotationStatus`, `SessionState`, `Action`; `initialState`; `sessionReducer(state, action)`; `rehydrate(saved: SessionState): SessionState`; `SessionProvider({ children, initial? })`; `useSession(): { state; dispatch; ready: boolean; persistent: boolean }`.
- Produces (`pipeline.ts`): `ANALYZE_CONCURRENCY = 4`, `runLimited<T>(items: T[], limit: number, fn: (item: T) => Promise<void>): Promise<void>`, `usablePhotos(s: SessionState): PhotoRecord[]`, `usePipeline(): { analyzeAll(): Promise<void>; analyzeOne(p: PhotoRecord): Promise<void>; runSynthesis(): Promise<void>; ensureAnnotation(photoId: string): Promise<void> }`.
- Produces (tests): `makePhoto(id, exif?)`, `analysisFixture`, `metaFixture`, `synthesisFixture`, `analyzedState()`, `synthesizedState()`; `renderWithSession(ui, initial?) → RenderResult & { state(): SessionState }`.

- [ ] **Step 1: Implement `src/lib/store.ts`**

```ts
import { del, get, set } from 'idb-keyval';

const SESSION_KEY = 'photogenic.session.v1';

export async function loadSession<T>(): Promise<T | null> {
  try {
    return ((await get(SESSION_KEY)) as T | undefined) ?? null;
  } catch {
    return null;
  }
}

export async function saveSession<T>(state: T): Promise<boolean> {
  try {
    await set(SESSION_KEY, state);
    return true;
  } catch {
    return false;
  }
}

export async function clearSession(): Promise<void> {
  try {
    await del(SESSION_KEY);
  } catch {
    // ignore
  }
}
```

- [ ] **Step 2: Create `src/test/fixtures.ts`**

```ts
import { initialState, type SessionState } from '../state/session';
import type { CallMeta, ExifSettings, PhotoAnalysis, PhotoRecord, Synthesis } from '../types';

export function makePhoto(id: string, exif: ExifSettings | null = null): PhotoRecord {
  return { id, name: `${id}.jpg`, full: `data:image/jpeg;base64,FULL${id}`, thumb: `data:image/jpeg;base64,THUMB${id}`, width: 1024, height: 768, exif };
}

export const metaFixture: CallMeta = { model: 'google/gemini-2.5-flash', ms: 1200, cost: 0.0004 };

export const analysisFixture: PhotoAnalysis = {
  genre: 'landscape',
  subject: 'sunset over hills',
  settings: { aperture: { value: 'f/8', source: 'estimate' }, shutter: { value: '1/250s', source: 'exif' } },
  reasoning: 'Everything from the grass to the hills is sharp.',
  traits: [{ name: 'Sun on a third', description: 'The sun sits upper right.' }],
};

export const synthesisFixture: Synthesis = {
  themes: [
    { id: 'rule-of-thirds', name: 'Rule of thirds', summary: 'Subjects sit on a third of the frame.', howTo: 'Place the subject on a grid line.', lookFor: 'Subject on a grid line', adjustments: ['Move the subject off center'], concepts: ['ruleOfThirds'], photoIds: ['p1', 'p2'] },
    { id: 'deep-focus', name: 'Deep focus', summary: 'Everything is sharp.', howTo: 'Use f/8 or narrower.', lookFor: 'Sharp foreground and background', adjustments: ['Narrow the aperture'], concepts: ['apertureDof'], photoIds: ['p1'] },
  ],
  genreSettings: [{ genre: 'landscape', aperture: 'f/8', shutter: '1/250s', source: 'mixed' }],
};

export function analyzedState(): SessionState {
  return {
    ...initialState,
    photos: [makePhoto('p1'), makePhoto('p2')],
    analyses: {
      p1: { state: 'done', analysis: analysisFixture, meta: metaFixture },
      p2: { state: 'done', analysis: { ...analysisFixture, subject: 'ridge line' }, meta: metaFixture },
    },
  };
}

export function synthesizedState(): SessionState {
  return {
    ...analyzedState(),
    synthesis: { status: 'done', data: synthesisFixture, meta: metaFixture, discarded: 0 },
    selectedThemeIds: synthesisFixture.themes.map((t) => t.id),
  };
}
```

- [ ] **Step 3: Create `src/test/utils.tsx`**

```tsx
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { initialState, SessionProvider, useSession, type SessionState } from '../state/session';

export function renderWithSession(ui: ReactElement, initial: SessionState = initialState) {
  const latest = { current: initial };
  function Probe() {
    latest.current = useSession().state;
    return null;
  }
  const result = render(
    <SessionProvider initial={initial}>
      <Probe />
      {ui}
    </SessionProvider>,
  );
  return { ...result, state: () => latest.current };
}
```

- [ ] **Step 4: Write the failing test `src/state/session.test.tsx`**

```tsx
import { render, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { describe, expect, it } from 'vitest';
import { defaultConcepts } from '../lib/level';
import { loadSession } from '../lib/store';
import { analyzedState, makePhoto, metaFixture, synthesisFixture, synthesizedState } from '../test/fixtures';
import { initialState, rehydrate, sessionReducer, SessionProvider, useSession, type SessionState } from './session';

describe('sessionReducer', () => {
  it('setPhotos keeps About answers but resets everything downstream', () => {
    const start: SessionState = { ...synthesizedState(), about: { gear: null, concepts: defaultConcepts(), skipped: true } };
    const next = sessionReducer(start, { type: 'setPhotos', photos: [makePhoto('p9')] });
    expect(next.about).toEqual(start.about);
    expect(next.photos.map((p) => p.id)).toEqual(['p9']);
    expect(next.analyses).toEqual({});
    expect(next.synthesis).toEqual({ status: 'idle' });
    expect(next.selectedThemeIds).toEqual([]);
  });

  it('synthesized selects every theme and clears annotations and profile', () => {
    const start = { ...analyzedState(), annotations: { p1: { status: 'error' as const, message: 'x' } } };
    const next = sessionReducer(start, { type: 'synthesized', data: synthesisFixture, meta: metaFixture, discarded: 2 });
    expect(next.selectedThemeIds).toEqual(['rule-of-thirds', 'deep-focus']);
    expect(next.annotations).toEqual({});
    expect(next.synthesis).toMatchObject({ status: 'done', discarded: 2 });
  });

  it('toggleTheme adds and removes ids', () => {
    let s = synthesizedState();
    s = sessionReducer(s, { type: 'toggleTheme', id: 'deep-focus' });
    expect(s.selectedThemeIds).toEqual(['rule-of-thirds']);
    s = sessionReducer(s, { type: 'toggleTheme', id: 'deep-focus' });
    expect(s.selectedThemeIds).toEqual(['rule-of-thirds', 'deep-focus']);
  });

  it('tracks photo analysis status', () => {
    let s = { ...initialState, photos: [makePhoto('p1')] };
    s = sessionReducer(s, { type: 'photoPending', id: 'p1' });
    expect(s.analyses.p1).toEqual({ state: 'pending' });
    s = sessionReducer(s, { type: 'photoFailed', id: 'p1', message: 'boom' });
    expect(s.analyses.p1).toEqual({ state: 'error', message: 'boom' });
    s = sessionReducer(s, { type: 'excludePhoto', id: 'p1' });
    expect(s.excluded).toEqual(['p1']);
  });

  it('reset returns the initial state', () => {
    expect(sessionReducer(synthesizedState(), { type: 'reset' })).toEqual(initialState);
  });
});

describe('rehydrate', () => {
  it('turns interrupted work back into idle work', () => {
    const saved: SessionState = {
      ...analyzedState(),
      analyses: { p1: { state: 'pending' }, p2: analyzedState().analyses.p2 },
      synthesis: { status: 'pending' },
      annotations: { p1: { status: 'pending' } },
    };
    const s = rehydrate(saved);
    expect(s.analyses.p1).toEqual({ state: 'idle' });
    expect(s.analyses.p2.state).toBe('done');
    expect(s.synthesis).toEqual({ status: 'idle' });
    expect(s.annotations).toEqual({});
  });
});

describe('SessionProvider', () => {
  it('persists state to IndexedDB after changes', async () => {
    function Adder() {
      const { dispatch, ready } = useSession();
      useEffect(() => {
        if (ready) dispatch({ type: 'setProfileName', name: 'Saved name' });
      }, [ready, dispatch]);
      return null;
    }
    render(<SessionProvider><Adder /></SessionProvider>);
    await waitFor(async () => {
      const saved = await loadSession<SessionState>();
      expect(saved?.profileName).toBe('Saved name');
    }, { timeout: 2000 });
  });
});
```

- [ ] **Step 5: Write the failing test `src/state/pipeline.test.ts`**

```ts
import { expect, it } from 'vitest';
import { analyzedState } from '../test/fixtures';
import { runLimited, usablePhotos } from './pipeline';

it('runLimited never exceeds the limit and processes every item', async () => {
  let active = 0;
  let peak = 0;
  const seen: number[] = [];
  await runLimited([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
    active++;
    peak = Math.max(peak, active);
    await new Promise((r) => setTimeout(r, 5));
    seen.push(n);
    active--;
  });
  expect(peak).toBeLessThanOrEqual(3);
  expect(seen.sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
});

it('usablePhotos skips excluded photos', () => {
  const s = { ...analyzedState(), excluded: ['p1'] };
  expect(usablePhotos(s).map((p) => p.id)).toEqual(['p2']);
});
```

- [ ] **Step 6: Run them to verify they fail**

Run: `npx vitest run src/state`
Expected: FAIL (modules not found).

- [ ] **Step 7: Implement `src/state/session.tsx`**

```tsx
import { createContext, useContext, useEffect, useReducer, useState, type Dispatch, type ReactNode } from 'react';
import { loadSession, saveSession } from '../lib/store';
import type { StyleProfile } from '../shared/style-profile';
import type { AboutAnswers, CallMeta, Marker, PhotoAnalysis, PhotoRecord, Synthesis } from '../types';

export type PhotoStatus =
  | { state: 'idle' }
  | { state: 'pending' }
  | { state: 'done'; analysis: PhotoAnalysis; meta: CallMeta }
  | { state: 'error'; message: string };

export type SynthesisStatus =
  | { status: 'idle' }
  | { status: 'pending' }
  | { status: 'done'; data: Synthesis; meta: CallMeta; discarded: number }
  | { status: 'error'; message: string; raw?: string };

export type AnnotationStatus =
  | { status: 'pending' }
  | { status: 'done'; markers: Marker[]; meta: CallMeta; discarded: number }
  | { status: 'error'; message: string };

export interface SessionState {
  about: AboutAnswers | null;
  photos: PhotoRecord[];
  excluded: string[];
  analyses: Record<string, PhotoStatus>;
  synthesis: SynthesisStatus;
  regenerated: boolean;
  annotations: Record<string, AnnotationStatus>;
  selectedThemeIds: string[];
  profileName: string;
  profile: StyleProfile | null;
}

export const initialState: SessionState = {
  about: null,
  photos: [],
  excluded: [],
  analyses: {},
  synthesis: { status: 'idle' },
  regenerated: false,
  annotations: {},
  selectedThemeIds: [],
  profileName: '',
  profile: null,
};

export type Action =
  | { type: 'hydrate'; state: SessionState }
  | { type: 'reset' }
  | { type: 'setAbout'; about: AboutAnswers }
  | { type: 'setPhotos'; photos: PhotoRecord[] }
  | { type: 'photoPending'; id: string }
  | { type: 'photoAnalyzed'; id: string; analysis: PhotoAnalysis; meta: CallMeta }
  | { type: 'photoFailed'; id: string; message: string }
  | { type: 'excludePhoto'; id: string }
  | { type: 'synthesisPending' }
  | { type: 'synthesized'; data: Synthesis; meta: CallMeta; discarded: number }
  | { type: 'synthesisFailed'; message: string; raw?: string }
  | { type: 'markRegenerated' }
  | { type: 'annotationPending'; id: string }
  | { type: 'annotated'; id: string; markers: Marker[]; meta: CallMeta; discarded: number }
  | { type: 'annotationFailed'; id: string; message: string }
  | { type: 'toggleTheme'; id: string }
  | { type: 'setProfileName'; name: string }
  | { type: 'confirmed'; profile: StyleProfile };

export function rehydrate(saved: SessionState): SessionState {
  const analyses: Record<string, PhotoStatus> = {};
  for (const [id, s] of Object.entries(saved.analyses ?? {})) analyses[id] = s.state === 'pending' ? { state: 'idle' } : s;
  const annotations: Record<string, AnnotationStatus> = {};
  for (const [id, a] of Object.entries(saved.annotations ?? {})) if (a.status !== 'pending') annotations[id] = a;
  const synthesis: SynthesisStatus = saved.synthesis?.status === 'pending' ? { status: 'idle' } : saved.synthesis ?? { status: 'idle' };
  return { ...initialState, ...saved, analyses, annotations, synthesis };
}

export function sessionReducer(state: SessionState, action: Action): SessionState {
  switch (action.type) {
    case 'hydrate':
      return rehydrate(action.state);
    case 'reset':
      return initialState;
    case 'setAbout':
      return { ...state, about: action.about, profile: null };
    case 'setPhotos':
      return { ...initialState, about: state.about, photos: action.photos };
    case 'photoPending':
      return { ...state, analyses: { ...state.analyses, [action.id]: { state: 'pending' } } };
    case 'photoAnalyzed':
      return { ...state, analyses: { ...state.analyses, [action.id]: { state: 'done', analysis: action.analysis, meta: action.meta } } };
    case 'photoFailed':
      return { ...state, analyses: { ...state.analyses, [action.id]: { state: 'error', message: action.message } } };
    case 'excludePhoto':
      return state.excluded.includes(action.id) ? state : { ...state, excluded: [...state.excluded, action.id] };
    case 'synthesisPending':
      return { ...state, synthesis: { status: 'pending' } };
    case 'synthesized':
      return {
        ...state,
        synthesis: { status: 'done', data: action.data, meta: action.meta, discarded: action.discarded },
        selectedThemeIds: action.data.themes.map((t) => t.id),
        annotations: {},
        profile: null,
      };
    case 'synthesisFailed':
      return { ...state, synthesis: { status: 'error', message: action.message, raw: action.raw } };
    case 'markRegenerated':
      return { ...state, regenerated: true };
    case 'annotationPending':
      return { ...state, annotations: { ...state.annotations, [action.id]: { status: 'pending' } } };
    case 'annotated':
      return {
        ...state,
        annotations: { ...state.annotations, [action.id]: { status: 'done', markers: action.markers, meta: action.meta, discarded: action.discarded } },
      };
    case 'annotationFailed':
      return { ...state, annotations: { ...state.annotations, [action.id]: { status: 'error', message: action.message } } };
    case 'toggleTheme': {
      const on = state.selectedThemeIds.includes(action.id);
      const order = state.synthesis.status === 'done' ? state.synthesis.data.themes.map((t) => t.id) : [];
      const next = on ? state.selectedThemeIds.filter((id) => id !== action.id) : [...state.selectedThemeIds, action.id];
      next.sort((a, b) => order.indexOf(a) - order.indexOf(b));
      return { ...state, selectedThemeIds: next, profile: null };
    }
    case 'setProfileName':
      return { ...state, profileName: action.name };
    case 'confirmed':
      return { ...state, profile: action.profile };
  }
}

interface SessionContext {
  state: SessionState;
  dispatch: Dispatch<Action>;
  ready: boolean;
  persistent: boolean;
}

const Ctx = createContext<SessionContext | null>(null);

export function SessionProvider({ children, initial }: { children: ReactNode; initial?: SessionState }) {
  const [state, dispatch] = useReducer(sessionReducer, initial ?? initialState);
  const [ready, setReady] = useState(Boolean(initial));
  const [persistent, setPersistent] = useState(true);

  useEffect(() => {
    if (initial) return;
    let alive = true;
    void loadSession<SessionState>().then((saved) => {
      if (!alive) return;
      if (saved) dispatch({ type: 'hydrate', state: saved });
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [initial]);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      void saveSession(state).then(setPersistent);
    }, 300);
    return () => clearTimeout(timer);
  }, [state, ready]);

  return <Ctx.Provider value={{ state, dispatch, ready, persistent }}>{children}</Ctx.Provider>;
}

export function useSession(): SessionContext {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>');
  return ctx;
}
```

- [ ] **Step 8: Implement `src/state/pipeline.ts`**

```ts
import { useCallback, useRef } from 'react';
import { analyzePhoto } from '../ai/analyzePhoto';
import { annotate } from '../ai/annotate';
import { synthesize } from '../ai/synthesize';
import { ApiError, errorMessage } from '../lib/openrouter';
import type { PhotoAnalysis, PhotoRecord } from '../types';
import { useSession, type SessionState } from './session';

export const ANALYZE_CONCURRENCY = 4;

export async function runLimited<T>(items: T[], limit: number, fn: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const item = items[next++];
      await fn(item);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

export function usablePhotos(s: SessionState): PhotoRecord[] {
  return s.photos.filter((p) => !s.excluded.includes(p.id));
}

async function guarded(set: Set<string>, key: string, fn: () => Promise<void>) {
  if (set.has(key)) return;
  set.add(key);
  try {
    await fn();
  } finally {
    set.delete(key);
  }
}

/** Orchestrates every AI call. Guards make repeated calls (StrictMode, re-renders) safe. */
export function usePipeline() {
  const { state, dispatch } = useSession();
  const ref = useRef(state);
  ref.current = state;
  const inflight = useRef(new Set<string>());
  const queued = useRef(new Set<string>());

  const analyzeOne = useCallback(
    (photo: PhotoRecord) =>
      guarded(inflight.current, `analyze:${photo.id}`, async () => {
        dispatch({ type: 'photoPending', id: photo.id });
        try {
          const r = await analyzePhoto(photo, ref.current.about?.gear ?? null);
          dispatch({ type: 'photoAnalyzed', id: photo.id, analysis: r.data, meta: r.meta });
        } catch (err) {
          dispatch({ type: 'photoFailed', id: photo.id, message: errorMessage(err) });
        }
      }),
    [dispatch],
  );

  const analyzeAll = useCallback(async () => {
    const s = ref.current;
    const todo = usablePhotos(s).filter((p) => (s.analyses[p.id]?.state ?? 'idle') === 'idle' && !queued.current.has(p.id));
    todo.forEach((p) => {
      queued.current.add(p.id);
      dispatch({ type: 'photoPending', id: p.id });
    });
    await runLimited(todo, ANALYZE_CONCURRENCY, async (p) => {
      try {
        await analyzeOne(p);
      } finally {
        queued.current.delete(p.id);
      }
    });
  }, [dispatch, analyzeOne]);

  const runSynthesis = useCallback(
    () =>
      guarded(inflight.current, 'synthesize', async () => {
        const s = ref.current;
        const photos = usablePhotos(s).filter((p) => s.analyses[p.id]?.state === 'done');
        const analyses: Record<string, PhotoAnalysis> = {};
        for (const p of photos) {
          const a = s.analyses[p.id];
          if (a?.state === 'done') analyses[p.id] = a.analysis;
        }
        dispatch({ type: 'synthesisPending' });
        try {
          const r = await synthesize(photos, analyses, s.about);
          dispatch({ type: 'synthesized', data: r.data, meta: r.meta, discarded: r.discarded });
        } catch (err) {
          dispatch({ type: 'synthesisFailed', message: errorMessage(err), raw: err instanceof ApiError ? err.raw : undefined });
        }
      }),
    [dispatch],
  );

  const ensureAnnotation = useCallback(
    (photoId: string) =>
      guarded(inflight.current, `annotate:${photoId}`, async () => {
        const s = ref.current;
        if (s.synthesis.status !== 'done') return;
        const existing = s.annotations[photoId];
        if (existing && existing.status !== 'error') return;
        const photo = s.photos.find((p) => p.id === photoId);
        if (!photo) return;
        dispatch({ type: 'annotationPending', id: photoId });
        try {
          const r = await annotate(photo, s.synthesis.data.themes, s.about);
          dispatch({ type: 'annotated', id: photoId, markers: r.data, meta: r.meta, discarded: r.discarded });
        } catch (err) {
          dispatch({ type: 'annotationFailed', id: photoId, message: errorMessage(err) });
        }
      }),
    [dispatch],
  );

  return { analyzeAll, analyzeOne, runSynthesis, ensureAnnotation };
}
```

- [ ] **Step 9: Run tests**

Run: `npx vitest run src/state`
Expected: PASS.

- [ ] **Step 10: Commit**

```bash
git add src/lib/store.ts src/state src/test/fixtures.ts src/test/utils.tsx
git commit -m "feat: add persisted session reducer and AI pipeline orchestration" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: App shell, routing, and shared components

**Files:**
- Create: `src/lib/router.ts`, `src/lib/format.ts`, `src/components/TopBar.tsx`, `src/components/CostBadge.tsx`, `src/components/SettingsSheet.tsx`, `src/components/AiBlock.tsx`, `src/components/ErrorPanel.tsx`, `src/components/SourceTag.tsx`, `src/components/Redirect.tsx`, stub screens `src/screens/{Welcome,About,Select,Summary,Inspect,Confirm,Saved}.tsx`
- Modify: `src/App.tsx` (replace placeholder), `src/App.test.tsx` (replace)
- Test: `src/App.test.tsx`, `src/lib/format.test.ts`, `src/components/AiBlock.test.tsx`

**Interfaces:**
- Consumes: settings + cost log (Task 4), session (Task 8).
- Produces: `parseHash(hash: string): { path: string; segments: string[] }`, `navigate(path: string): void`, `useHashRoute()`; `money(n: number | null): string`, `secs(ms: number): string`, `genreLabel(g: string): string`, `SETTING_LABELS: Record<SettingKey, string>`; components `TopBar({ onSettings })`, `CostBadge()`, `SettingsSheet({ reason: 'manual' | 'nokey'; onClose })`, `AiBlock({ title, source, meta?, discarded?, children })`, `ErrorPanel({ title?, message, raw?, onRetry?, children? })`, `SourceTag({ source: 'exif' | 'estimate' | 'mixed' })`, `Redirect({ to })`; screen exports `Welcome`, `About`, `Select`, `Summary`, `Inspect({ index: number })`, `Confirm`, `Saved`.

- [ ] **Step 1: Write the failing tests**

`src/lib/format.test.ts`:
```ts
import { expect, it } from 'vitest';
import { genreLabel, money, secs } from './format';

it('formats money', () => {
  expect(money(null)).toBe('—');
  expect(money(0)).toBe('$0.00');
  expect(money(0.00042)).toBe('$0.00042');
  expect(money(0.0123)).toBe('$0.0123');
});
it('formats seconds', () => expect(secs(1234)).toBe('1.2s'));
it('labels genres', () => expect(genreLabel('landscape')).toBe('Landscape'));
```

`src/components/AiBlock.test.tsx`:
```tsx
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { AiBlock } from './AiBlock';

it('always labels content as AI-generated with model, time, cost, and discards', () => {
  render(
    <AiBlock title="Common themes" source="3 reference photos" meta={{ model: 'google/gemini-2.5-flash', ms: 2100, cost: 0.0012 }} discarded={2}>
      <p>Body</p>
    </AiBlock>,
  );
  expect(screen.getByText('AI-generated')).toBeInTheDocument();
  expect(screen.getByText('From: 3 reference photos')).toBeInTheDocument();
  expect(screen.getByText(/google\/gemini-2.5-flash/)).toBeInTheDocument();
  expect(screen.getByText(/2.1s · \$0.0012/)).toBeInTheDocument();
  expect(screen.getByText(/were adjusted or discarded \(2\)/)).toBeInTheDocument();
});
```

Replace `src/App.test.tsx`:
```tsx
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import App from './App';
import { getSettings, saveSettings } from './lib/settings';

it('opens settings when there is no key, and saving a key closes it', async () => {
  vi.stubEnv('VITE_OPENROUTER_KEY', '');
  const user = userEvent.setup();
  render(<App />);
  const dialog = await screen.findByRole('dialog', { name: 'Settings' });
  expect(within(dialog).getByText(/needs an OpenRouter key/i)).toBeInTheDocument();
  await user.type(within(dialog).getByLabelText(/OpenRouter API key/i), 'sk-or-abc');
  await user.click(within(dialog).getByRole('button', { name: 'Save' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(getSettings().apiKey).toBe('sk-or-abc');
});

it('shows the wordmark and cost, and redirects unknown routes home', async () => {
  saveSettings({ apiKey: 'sk-test' });
  window.location.hash = '#/nowhere';
  render(<App />);
  expect(await screen.findByText('PhotoGENic')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /spent \$0\.00/i })).toBeInTheDocument();
  await waitFor(() => expect(window.location.hash).toBe('#/'));
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run src/App.test.tsx src/lib/format.test.ts src/components/AiBlock.test.tsx`
Expected: FAIL (modules not found / placeholder App lacks dialog).

- [ ] **Step 3: Implement `src/lib/router.ts` and `src/lib/format.ts`**

`src/lib/router.ts`:
```ts
import { useEffect, useState } from 'react';

export function parseHash(hash: string): { path: string; segments: string[] } {
  const path = hash.replace(/^#/, '') || '/';
  return { path, segments: path.split('/').filter(Boolean) };
}

export function navigate(path: string): void {
  window.location.hash = path;
}

export function useHashRoute() {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
```

`src/lib/format.ts`:
```ts
import type { SettingKey } from '../types';

export function money(n: number | null): string {
  if (n == null) return '—';
  if (n === 0) return '$0.00';
  return `$${n.toFixed(n < 0.01 ? 5 : 4)}`;
}

export function secs(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

export function genreLabel(genre: string): string {
  return genre ? genre[0].toUpperCase() + genre.slice(1) : 'Other';
}

export const SETTING_LABELS: Record<SettingKey, string> = {
  shutter: 'Shutter',
  aperture: 'Aperture',
  iso: 'ISO',
  focal: 'Focal length',
};
```

- [ ] **Step 4: Implement the shared components**

`src/components/AiBlock.tsx`:
```tsx
import type { ReactNode } from 'react';
import { money, secs } from '../lib/format';
import type { CallMeta } from '../types';

interface Props {
  title: string;
  source: string;
  meta?: CallMeta;
  discarded?: number;
  children: ReactNode;
}

export function AiBlock({ title, source, meta, discarded = 0, children }: Props) {
  return (
    <section className="card" aria-label={title}>
      <header className="mb-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-ai px-2 py-0.5 font-semibold text-ai-ink">AI-generated</span>
        <span className="font-semibold text-ink">{title}</span>
        <span className="text-muted">From: {source}</span>
      </header>
      <div>{children}</div>
      {discarded > 0 && (
        <p className="mt-3 text-xs text-muted">Some details the AI returned didn't make sense and were adjusted or discarded ({discarded}).</p>
      )}
      <footer className="mt-3 flex flex-wrap justify-between gap-2 border-t border-line pt-2 text-xs text-muted">
        <span>Written by AI{meta ? ` (${meta.model})` : ''}. It can be wrong.</span>
        {meta && <span className="tabular-nums">{secs(meta.ms)} · {money(meta.cost)}</span>}
      </footer>
    </section>
  );
}
```

`src/components/ErrorPanel.tsx`:
```tsx
import type { ReactNode } from 'react';

interface Props {
  title?: string;
  message: string;
  raw?: string;
  onRetry?: () => void;
  children?: ReactNode;
}

export function ErrorPanel({ title = 'Something went wrong', message, raw, onRetry, children }: Props) {
  return (
    <div role="alert" className="rounded-2xl border border-danger/40 bg-danger-soft p-4 text-sm">
      <p className="font-semibold text-danger">{title}</p>
      <p className="mt-1">{message}</p>
      {raw && (
        <details className="mt-2">
          <summary className="cursor-pointer text-muted">Show the AI's raw answer</summary>
          <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap text-xs">{raw}</pre>
        </details>
      )}
      {(onRetry || children) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {onRetry && <button type="button" className="btn-secondary" onClick={onRetry}>Retry</button>}
          {children}
        </div>
      )}
    </div>
  );
}
```

`src/components/SourceTag.tsx`:
```tsx
export function SourceTag({ source }: { source: 'exif' | 'estimate' | 'mixed' }) {
  const label = source === 'exif' ? 'From photo data' : source === 'mixed' ? 'Photo data + AI estimate' : 'AI estimate';
  const tone = source === 'exif' ? 'bg-accent text-accent-ink' : 'bg-ai text-ai-ink';
  return <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone}`}>{label}</span>;
}
```

`src/components/Redirect.tsx`:
```tsx
import { useEffect } from 'react';
import { navigate } from '../lib/router';

export function Redirect({ to }: { to: string }) {
  useEffect(() => {
    navigate(to);
  }, [to]);
  return null;
}
```

`src/components/CostBadge.tsx`:
```tsx
import { useState, useSyncExternalStore } from 'react';
import { money, secs } from '../lib/format';
import { getCostLog, sessionTotal, subscribeCost } from '../lib/openrouter';

export function CostBadge() {
  const log = useSyncExternalStore(subscribeCost, getCostLog);
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="chip tabular-nums">
        Spent {money(sessionTotal(log))}
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-72 rounded-xl border border-line bg-surface p-3 text-xs shadow-lg">
          <p className="mb-2 font-semibold">AI calls this session ({log.length})</p>
          {log.length === 0 ? (
            <p className="text-muted">No calls yet.</p>
          ) : (
            <ul className="max-h-64 space-y-1 overflow-auto">
              {log.map((e, i) => (
                <li key={i} className="flex justify-between gap-2">
                  <span>{e.op} · {e.model.split('/').pop()}</span>
                  <span className="tabular-nums">{secs(e.ms)} · {money(e.cost)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-muted">Costs are reported by OpenRouter for each call.</p>
        </div>
      )}
    </div>
  );
}
```

`src/components/TopBar.tsx`:
```tsx
import { CostBadge } from './CostBadge';

export function TopBar({ onSettings }: { onSettings: () => void }) {
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-bg/90 backdrop-blur">
      <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-3">
        <a href="#/" className="text-lg font-bold tracking-tight">PhotoGENic</a>
        <div className="flex items-center gap-2">
          <CostBadge />
          <button type="button" aria-label="Settings" onClick={onSettings} className="grid h-9 w-9 place-items-center rounded-full border border-line bg-surface">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12" />
              <circle cx="16" cy="6" r="2" />
              <circle cx="10" cy="12" r="2" />
              <circle cx="18" cy="18" r="2" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
```

`src/components/SettingsSheet.tsx`:
```tsx
import { useState, type FormEvent } from 'react';
import { hasKey } from '../lib/openrouter';
import { DEFAULT_MODEL, getSettings, saveSettings } from '../lib/settings';

interface Props {
  reason: 'manual' | 'nokey';
  onClose: () => void;
}

export function SettingsSheet({ reason, onClose }: Props) {
  const initial = getSettings();
  const [apiKey, setApiKey] = useState(initial.apiKey);
  const [model, setModel] = useState(initial.model);
  const [onsiteUrl, setOnsiteUrl] = useState(initial.onsiteUrl);
  const usingDevKey = !initial.apiKey && hasKey();

  const save = (e: FormEvent) => {
    e.preventDefault();
    saveSettings({ apiKey: apiKey.trim(), model: model.trim() || DEFAULT_MODEL, onsiteUrl: onsiteUrl.trim() });
    onClose();
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Settings" className="fixed inset-0 z-20 flex items-end justify-center bg-black/30 sm:items-center" onClick={onClose}>
      <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="max-h-[90dvh] w-full max-w-md overflow-auto rounded-t-3xl bg-surface p-5 sm:rounded-3xl">
        <h2 className="text-xl font-bold">Settings</h2>
        {reason === 'nokey' && (
          <p className="mt-2 rounded-xl bg-warn-soft p-3 text-sm">PhotoGENic needs an OpenRouter key to analyze photos. Paste yours below.</p>
        )}
        <label className="field">
          OpenRouter API key
          <input type="password" autoComplete="off" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder={usingDevKey ? 'Using the development key' : 'sk-or-…'} />
        </label>
        <p className="hint">Saved only in this browser and sent only to OpenRouter.</p>
        <label className="field">
          Model
          <input value={model} onChange={(e) => setModel(e.target.value)} />
        </label>
        <p className="hint">Must accept images. Default: {DEFAULT_MODEL}.</p>
        <label className="field">
          On-site app URL
          <input type="url" value={onsiteUrl} onChange={(e) => setOnsiteUrl(e.target.value)} placeholder="https://…" />
        </label>
        <p className="hint">Where the QR code sends your style profile.</p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary">Save</button>
        </div>
      </form>
    </div>
  );
}
```

- [ ] **Step 5: Create stub screens (replaced in Tasks 10–14)**

Create each file with exactly this shape, changing the name and heading:
```tsx
// src/screens/Welcome.tsx
export function Welcome() {
  return <h1 className="display">Welcome</h1>;
}
```
`About.tsx` → `export function About()` / "About you"; `Select.tsx` → `Select` / "Select inspo"; `Summary.tsx` → `Summary` / "Style summary"; `Confirm.tsx` → `Confirm` / "Confirm themes"; `Saved.tsx` → `Saved` / "Saved"; and:
```tsx
// src/screens/Inspect.tsx
export function Inspect({ index }: { index: number }) {
  return <h1 className="display">Inspect {index}</h1>;
}
```

- [ ] **Step 6: Replace `src/App.tsx`**

```tsx
import { useEffect, useState, type ReactNode } from 'react';
import { Redirect } from './components/Redirect';
import { SettingsSheet } from './components/SettingsSheet';
import { TopBar } from './components/TopBar';
import { hasKey } from './lib/openrouter';
import { useHashRoute } from './lib/router';
import { About } from './screens/About';
import { Confirm } from './screens/Confirm';
import { Inspect } from './screens/Inspect';
import { Saved } from './screens/Saved';
import { Select } from './screens/Select';
import { Summary } from './screens/Summary';
import { Welcome } from './screens/Welcome';
import { SessionProvider, useSession, type SessionState } from './state/session';

export default function App() {
  return (
    <SessionProvider>
      <Shell />
    </SessionProvider>
  );
}

function screenFor(segments: string[], s: SessionState): ReactNode {
  const [head, arg] = segments;
  switch (head) {
    case undefined:
      return <Welcome />;
    case 'about':
      return <About />;
    case 'select':
      return <Select />;
    case 'summary':
      return s.photos.length ? <Summary /> : <Redirect to="/select" />;
    case 'inspect':
      return s.synthesis.status === 'done' ? <Inspect index={Number(arg) || 0} /> : <Redirect to="/summary" />;
    case 'confirm':
      return s.synthesis.status === 'done' ? <Confirm /> : <Redirect to="/summary" />;
    case 'saved':
      return s.profile ? <Saved /> : <Redirect to="/confirm" />;
    default:
      return <Redirect to="/" />;
  }
}

function Shell() {
  const { segments, path } = useHashRoute();
  const { state, ready, persistent } = useSession();
  const [settings, setSettings] = useState<null | 'manual' | 'nokey'>(() => (hasKey() ? null : 'nokey'));

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [path]);

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <TopBar onSettings={() => setSettings('manual')} />
      {!persistent && (
        <p className="bg-warn-soft px-4 py-2 text-center text-xs">This browser isn't saving progress. Keep this tab open until you're done.</p>
      )}
      <main className="mx-auto max-w-xl px-4 pb-28 pt-6">
        {ready ? screenFor(segments, state) : <p className="text-center text-muted">Loading…</p>}
      </main>
      {settings && <SettingsSheet reason={settings} onClose={() => setSettings(null)} />}
    </div>
  );
}
```

- [ ] **Step 7: Run all tests**

Run: `npm test`
Expected: PASS (all suites so far).

- [ ] **Step 8: Commit**

```bash
git add src
git commit -m "feat: add app shell with hash routing, cost badge, settings, and AI labels" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Welcome and About-you screens

**Files:**
- Create: `src/components/ConceptIcon.tsx`
- Modify: `src/screens/Welcome.tsx`, `src/screens/About.tsx` (replace stubs)
- Test: `src/screens/Welcome.test.tsx`, `src/screens/About.test.tsx`

**Interfaces:**
- Consumes: `useSession` (Task 8), `navigate` (Task 9), `CONCEPTS`, `defaultConcepts` (Task 2).
- Produces: `resumeRoute(s: SessionState): string | null` (exported from `Welcome.tsx`), `ConceptIcon({ id })`.

- [ ] **Step 1: Write the failing tests**

`src/screens/Welcome.test.tsx`:
```tsx
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { initialState } from '../state/session';
import { analyzedState, synthesizedState } from '../test/fixtures';
import { renderWithSession } from '../test/utils';
import { resumeRoute, Welcome } from './Welcome';

describe('resumeRoute', () => {
  it('picks the furthest step reached', () => {
    expect(resumeRoute(initialState)).toBeNull();
    expect(resumeRoute({ ...initialState, about: { gear: null, concepts: {} as never, skipped: true } })).toBe('/select');
    expect(resumeRoute(analyzedState())).toBe('/summary');
    expect(resumeRoute(synthesizedState())).toBe('/summary');
  });
});

describe('Welcome', () => {
  it('starts a new session at About you', async () => {
    renderWithSession(<Welcome />);
    await userEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(window.location.hash).toBe('#/about');
  });

  it('offers to continue an existing session', async () => {
    renderWithSession(<Welcome />, analyzedState());
    await userEvent.click(screen.getByRole('button', { name: /continue where you left off/i }));
    expect(window.location.hash).toBe('#/summary');
  });
});
```

`src/screens/About.test.tsx`:
```tsx
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { renderWithSession } from '../test/utils';
import { About } from './About';

it('Skip stores beginner defaults and moves on', async () => {
  const { state } = renderWithSession(<About />);
  await userEvent.click(screen.getByRole('button', { name: 'Skip' }));
  expect(state().about).toMatchObject({ gear: null, skipped: true });
  expect(Object.values(state().about!.concepts).every((v) => v === 'new')).toBe(true);
  expect(window.location.hash).toBe('#/select');
});

it('Continue stores gear and concept answers', async () => {
  const user = userEvent.setup();
  const { state } = renderWithSession(<About />);
  await user.click(screen.getByRole('button', { name: 'Dedicated camera' }));
  await user.type(screen.getByLabelText(/camera model/i), 'Nikon Z6II');
  await user.click(screen.getByLabelText('Prime'));
  await user.click(within(screen.getByRole('group', { name: 'Rule of thirds' })).getByLabelText('Know it'));
  await user.click(screen.getByRole('button', { name: 'Continue' }));
  expect(state().about).toEqual({
    gear: { kind: 'camera', model: 'Nikon Z6II', lenses: ['prime'] },
    concepts: expect.objectContaining({ ruleOfThirds: 'know', iso: 'new' }),
    skipped: false,
  });
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run src/screens/Welcome.test.tsx src/screens/About.test.tsx`
Expected: FAIL (stubs lack buttons; `resumeRoute` not exported).

- [ ] **Step 3: Implement `src/components/ConceptIcon.tsx`**

```tsx
import type { ConceptId } from '../shared/style-profile';

export function ConceptIcon({ id }: { id: ConceptId }) {
  const props = {
    width: 44,
    height: 44,
    viewBox: '0 0 44 44',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    className: 'shrink-0 text-accent-ink',
    'aria-hidden': true,
  } as const;
  const frame = <rect x="3" y="7" width="38" height="30" rx="3" />;
  switch (id) {
    case 'ruleOfThirds':
      return <svg {...props}>{frame}<path d="M15.7 7v30M28.3 7v30M3 17h38M3 27h38" /><circle cx="28.3" cy="17" r="2.5" fill="currentColor" /></svg>;
    case 'leadingLines':
      return <svg {...props}>{frame}<path d="M7 37 22 15 37 37" /><circle cx="22" cy="13" r="2.5" fill="currentColor" /></svg>;
    case 'subframing':
      return <svg {...props}>{frame}<rect x="12" y="13" width="20" height="18" rx="2" /><circle cx="22" cy="22" r="3" fill="currentColor" /></svg>;
    case 'apertureDof':
      return <svg {...props}><circle cx="22" cy="22" r="15" /><circle cx="22" cy="22" r="6" /><path d="M22 7v9M37 22h-9M22 37v-9M7 22h9" /></svg>;
    case 'shutterMotion':
      return <svg {...props}><circle cx="29" cy="22" r="7" fill="currentColor" /><path d="M5 15h14M3 22h15M5 29h14" /></svg>;
    case 'iso':
      return <svg {...props}>{frame}<text x="22" y="27" textAnchor="middle" fontSize="12" fontWeight="700" fill="currentColor" stroke="none">ISO</text></svg>;
  }
}
```

- [ ] **Step 4: Implement `src/screens/Welcome.tsx`**

```tsx
import { navigate } from '../lib/router';
import { useSession, type SessionState } from '../state/session';

export function resumeRoute(s: SessionState): string | null {
  if (s.profile) return '/saved';
  if (s.photos.length) return '/summary';
  if (s.about) return '/select';
  return null;
}

const STEPS = [
  'Tell us a little about how you shoot (optional).',
  'Pick photos you keep saving.',
  'See the themes they share, marked on each photo.',
  'Keep the themes you want and send them to your shoot.',
];

export function Welcome() {
  const { state, dispatch } = useSession();
  const resume = resumeRoute(state);
  const start = () => {
    dispatch({ type: 'reset' });
    navigate('/about');
  };
  return (
    <div className="space-y-6">
      <p className="eyebrow">Before your shoot</p>
      <h1 className="display">Find the style you keep saving.</h1>
      <p className="lead">
        Pick photos you admire. PhotoGENic points out what they have in common, shows you where it appears, and turns the parts you choose into advice for your next shoot.
      </p>
      <ol className="space-y-2">
        {STEPS.map((s, i) => (
          <li key={s} className="flex gap-3 text-sm">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-bold text-accent-ink">{i + 1}</span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
      <div className="flex flex-col gap-3">
        {resume && (
          <button type="button" className="btn-primary" onClick={() => navigate(resume)}>
            Continue where you left off
          </button>
        )}
        <button type="button" className={resume ? 'btn-secondary' : 'btn-primary'} onClick={start}>
          {resume ? 'Start over' : 'Start'}
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Implement `src/screens/About.tsx`**

```tsx
import { useState } from 'react';
import { ConceptIcon } from '../components/ConceptIcon';
import { CONCEPTS, defaultConcepts } from '../lib/level';
import { navigate } from '../lib/router';
import type { ConceptId, Familiarity, Gear, Lens } from '../shared/style-profile';
import { useSession } from '../state/session';
import type { AboutAnswers } from '../types';

const LENSES: Array<[Lens, string]> = [
  ['kitZoom', 'Kit zoom'],
  ['prime', 'Prime'],
  ['telephoto', 'Telephoto'],
  ['wide', 'Wide-angle'],
];
const CHOICES: Array<[Familiarity, string]> = [
  ['know', 'Know it'],
  ['heard', 'Heard of it'],
  ['new', 'New to me'],
];

export function About() {
  const { state, dispatch } = useSession();
  const prev = state.about;
  const [kind, setKind] = useState<Gear['kind'] | null>(prev?.gear?.kind ?? null);
  const [model, setModel] = useState(prev?.gear?.model ?? '');
  const [lenses, setLenses] = useState<Lens[]>(prev?.gear?.lenses ?? []);
  const [concepts, setConcepts] = useState<Record<ConceptId, Familiarity>>(prev?.concepts ?? defaultConcepts());

  const finish = (about: AboutAnswers) => {
    dispatch({ type: 'setAbout', about });
    navigate('/select');
  };
  const toggleLens = (lens: Lens) => setLenses((ls) => (ls.includes(lens) ? ls.filter((l) => l !== lens) : [...ls, lens]));
  const gear: Gear | null = kind
    ? { kind, ...(model.trim() ? { model: model.trim() } : {}), lenses: kind === 'camera' ? lenses : [] }
    : null;

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="eyebrow">About you · optional</p>
        <h1 className="display">Tell us how you shoot.</h1>
        <p className="lead">This helps PhotoGENic explain things at the right level and only suggest what your gear can do.</p>
      </header>

      <section className="space-y-3" aria-labelledby="gear-heading">
        <h2 id="gear-heading" className="text-lg font-bold">Your gear</h2>
        <div className="grid grid-cols-2 gap-2">
          {(['phone', 'camera'] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => setKind(kind === k ? null : k)}
              className={`card text-left font-semibold ${kind === k ? 'border-accent-ink ring-2 ring-accent' : ''}`}
            >
              {k === 'phone' ? 'Phone' : 'Dedicated camera'}
            </button>
          ))}
        </div>
        {kind && (
          <label className="field">
            {kind === 'phone' ? 'Phone model (optional)' : 'Camera model (optional)'}
            <input value={model} onChange={(e) => setModel(e.target.value)} placeholder={kind === 'phone' ? 'iPhone 13 mini' : 'Nikon Z6II'} />
          </label>
        )}
        {kind === 'camera' && (
          <fieldset>
            <legend className="text-sm font-semibold">Lenses you have</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {LENSES.map(([id, label]) => (
                <label key={id} className={`chip cursor-pointer ${lenses.includes(id) ? 'border-accent-ink bg-accent font-semibold' : ''}`}>
                  <input type="checkbox" className="sr-only" checked={lenses.includes(id)} onChange={() => toggleLens(id)} />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </section>

      <section className="space-y-3" aria-labelledby="concepts-heading">
        <h2 id="concepts-heading" className="text-lg font-bold">Photo concepts</h2>
        <p className="hint">How familiar are these? There are no wrong answers.</p>
        {CONCEPTS.map((c) => (
          <div key={c.id} className="card">
            <fieldset>
              <legend className="font-semibold">{c.label}</legend>
              <div className="mt-2 flex gap-3">
                <ConceptIcon id={c.id} />
                <p className="text-sm text-muted">{c.blurb}</p>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {CHOICES.map(([value, label]) => (
                  <label key={value} className={`chip cursor-pointer text-center ${concepts[c.id] === value ? 'border-accent-ink bg-accent font-semibold' : ''}`}>
                    <input
                      type="radio"
                      className="sr-only"
                      name={c.id}
                      value={value}
                      checked={concepts[c.id] === value}
                      onChange={() => setConcepts((cur) => ({ ...cur, [c.id]: value }))}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        ))}
      </section>

      <div className="sticky bottom-0 -mx-4 flex gap-3 border-t border-line bg-bg/95 px-4 py-3 backdrop-blur">
        <button type="button" className="btn-secondary flex-1" onClick={() => finish({ gear: null, concepts: defaultConcepts(), skipped: true })}>
          Skip
        </button>
        <button type="button" className="btn-primary flex-1" onClick={() => finish({ gear, concepts, skipped: false })}>
          Continue
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Run tests**

Run: `npx vitest run src/screens`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/components/ConceptIcon.tsx src/screens/Welcome.tsx src/screens/Welcome.test.tsx src/screens/About.tsx src/screens/About.test.tsx
git commit -m "feat: add Welcome and optional About-you screens" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Select-inspo screen

**Files:**
- Modify: `src/screens/Select.tsx` (replace stub)
- Test: `src/screens/Select.test.tsx`

**Interfaces:**
- Consumes: `prepareImage` (Task 5), `readExif` (Task 5), `useSession` (Task 8), `navigate` (Task 9).
- Produces: `MIN_PICK = 2`, `MAX_PICK = 12`, `MAX_LIBRARY = 30` (exported from `Select.tsx`).

- [ ] **Step 1: Write the failing test `src/screens/Select.test.tsx`**

```tsx
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { readExif } from '../lib/exif';
import { prepareImage } from '../lib/images';
import { renderWithSession } from '../test/utils';
import { Select } from './Select';

vi.mock('../lib/images', () => ({ prepareImage: vi.fn() }));
vi.mock('../lib/exif', () => ({ readExif: vi.fn() }));

beforeEach(() => {
  vi.mocked(prepareImage).mockImplementation(async (file) => ({
    full: `data:full-${(file as File).name}`,
    thumb: `data:thumb-${(file as File).name}`,
    width: 1024,
    height: 768,
  }));
  vi.mocked(readExif).mockImplementation(async (file) => ((file as File).name === 'a.jpg' ? { aperture: 'f/2.8' } : null));
});

const file = (name: string) => new File(['x'], name, { type: 'image/jpeg' });

it('adds photos, selects them, and needs at least two to analyze', async () => {
  const user = userEvent.setup();
  const { state } = renderWithSession(<Select />);
  const analyze = screen.getByRole('button', { name: 'Analyze' });
  expect(analyze).toBeDisabled();

  await user.upload(screen.getByLabelText(/add photos/i), [file('a.jpg'), file('b.jpg'), file('c.jpg')]);
  expect(await screen.findByRole('button', { name: 'Deselect a.jpg' })).toBeInTheDocument();
  expect(screen.getByText('Settings')).toBeInTheDocument(); // EXIF badge only on a.jpg

  await user.click(screen.getByRole('button', { name: 'Deselect c.jpg' }));
  expect(screen.getByRole('button', { name: 'Select c.jpg' })).toBeInTheDocument();
  await user.click(analyze);

  expect(state().photos.map((p) => p.name)).toEqual(['a.jpg', 'b.jpg']);
  expect(state().photos[0].exif).toEqual({ aperture: 'f/2.8' });
  expect(window.location.hash).toBe('#/summary');
});

it('reports files that cannot be opened', async () => {
  vi.mocked(prepareImage).mockRejectedValueOnce(new Error('bad'));
  renderWithSession(<Select />);
  await userEvent.upload(screen.getByLabelText(/add photos/i), [file('broken.heic')]);
  expect(await screen.findByRole('alert')).toHaveTextContent("1 file couldn't be opened");
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/screens/Select.test.tsx`
Expected: FAIL (stub has no Analyze button).

- [ ] **Step 3: Implement `src/screens/Select.tsx`**

```tsx
import { useState } from 'react';
import { readExif } from '../lib/exif';
import { prepareImage } from '../lib/images';
import { navigate } from '../lib/router';
import { useSession } from '../state/session';
import type { PhotoRecord } from '../types';

export const MIN_PICK = 2;
export const MAX_PICK = 12;
export const MAX_LIBRARY = 30;

export function Select() {
  const { state, dispatch } = useSession();
  const [library, setLibrary] = useState<PhotoRecord[]>(state.photos);
  const [selected, setSelected] = useState<string[]>(state.photos.map((p) => p.id));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onFiles = async (files: File[]) => {
    if (!files.length) return;
    setBusy(true);
    setError(null);
    const room = Math.max(0, MAX_LIBRARY - library.length);
    const batch = files.slice(0, room);
    const added: PhotoRecord[] = [];
    let failed = 0;
    for (const f of batch) {
      try {
        const [img, exif] = await Promise.all([prepareImage(f), readExif(f)]);
        added.push({ id: crypto.randomUUID(), name: f.name, exif, ...img });
      } catch {
        failed++;
      }
    }
    setLibrary((l) => [...l, ...added]);
    setSelected((sel) => [...sel, ...added.map((p) => p.id)].slice(0, MAX_PICK));
    const problems: string[] = [];
    if (failed) problems.push(`${failed} file${failed > 1 ? 's' : ''} couldn't be opened as an image.`);
    if (files.length > batch.length) problems.push(`You can add up to ${MAX_LIBRARY} photos here.`);
    setError(problems.length ? problems.join(' ') : null);
    setBusy(false);
  };

  const toggle = (id: string) =>
    setSelected((sel) => (sel.includes(id) ? sel.filter((x) => x !== id) : sel.length >= MAX_PICK ? sel : [...sel, id]));

  const analyze = () => {
    const photos = library.filter((p) => selected.includes(p.id));
    const unchanged = photos.length === state.photos.length && photos.every((p, i) => p.id === state.photos[i]?.id);
    if (!unchanged) dispatch({ type: 'setPhotos', photos });
    navigate('/summary');
  };

  const canAnalyze = selected.length >= MIN_PICK && selected.length <= MAX_PICK && !busy;

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="eyebrow">Select inspo</p>
        <h1 className="display">Pick the photos you keep coming back to.</h1>
        <p className="lead">Add screenshots or saved photos, then select {MIN_PICK}–{MAX_PICK} that feel like the style you want.</p>
      </header>

      <label className="btn-secondary w-full cursor-pointer">
        {busy ? 'Adding…' : 'Add photos'}
        <input
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          disabled={busy}
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = '';
            void onFiles(files);
          }}
        />
      </label>

      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      {library.length === 0 ? (
        <p className="card text-center text-sm text-muted">No photos yet. Your screenshots folder works great.</p>
      ) : (
        <ul className="grid grid-cols-3 gap-2">
          {library.map((p) => {
            const on = selected.includes(p.id);
            return (
              <li key={p.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  aria-label={`${on ? 'Deselect' : 'Select'} ${p.name}`}
                  onClick={() => toggle(p.id)}
                  className={`relative block aspect-square w-full overflow-hidden rounded-xl ${on ? 'ring-4 ring-accent-ink' : 'opacity-70'}`}
                >
                  <img src={p.thumb} alt="" className="h-full w-full object-cover" />
                  {on && <span className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-accent-ink text-xs font-bold text-white">✓</span>}
                  {p.exif && <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">Settings</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="hint">Photos marked “Settings” include camera settings we can read exactly. Most screenshots don't.</p>

      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-bg/95 backdrop-blur">
        <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-3">
          <p className="flex-1 text-sm">
            {selected.length} selected <span className="text-muted">· pick {MIN_PICK}–{MAX_PICK}</span>
          </p>
          <button type="button" className="btn-primary" disabled={!canAnalyze} onClick={analyze}>
            Analyze
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/screens/Select.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/screens/Select.tsx src/screens/Select.test.tsx
git commit -m "feat: add Select-inspo screen with EXIF badges and selection limits" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 12: Style-summary screen

**Files:**
- Modify: `src/screens/Summary.tsx` (replace stub)
- Test: `src/screens/Summary.test.tsx`

**Interfaces:**
- Consumes: `usePipeline`, `usablePhotos` (Task 8); `AiBlock`, `ErrorPanel`, `SourceTag` (Task 9); `genreLabel`, `SETTING_LABELS` (Task 9); `SETTING_KEYS` (Task 3).

- [ ] **Step 1: Write the failing test `src/screens/Summary.test.tsx`**

```tsx
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { analyzePhoto } from '../ai/analyzePhoto';
import { synthesize } from '../ai/synthesize';
import { ApiError } from '../lib/openrouter';
import { initialState } from '../state/session';
import { analysisFixture, makePhoto, metaFixture, synthesisFixture, synthesizedState } from '../test/fixtures';
import { renderWithSession } from '../test/utils';
import { Summary } from './Summary';

vi.mock('../ai/analyzePhoto', () => ({ analyzePhoto: vi.fn() }));
vi.mock('../ai/synthesize', () => ({ synthesize: vi.fn() }));
vi.mock('../ai/annotate', () => ({ annotate: vi.fn() }));

beforeEach(() => vi.resetAllMocks());

const twoPhotos = () => ({ ...initialState, photos: [makePhoto('p1'), makePhoto('p2')] });

it('analyzes every photo, then shows labeled themes and genre settings', async () => {
  vi.mocked(analyzePhoto).mockResolvedValue({ data: analysisFixture, meta: metaFixture, discarded: 0 });
  vi.mocked(synthesize).mockResolvedValue({ data: synthesisFixture, meta: metaFixture, discarded: 0 });
  const { state } = renderWithSession(<Summary />, twoPhotos());

  expect(await screen.findByText('Rule of thirds')).toBeInTheDocument();
  expect(analyzePhoto).toHaveBeenCalledTimes(2);
  expect(synthesize).toHaveBeenCalledTimes(1);
  expect(state().selectedThemeIds).toEqual(['rule-of-thirds', 'deep-focus']);
  expect(screen.getAllByText('AI-generated').length).toBeGreaterThanOrEqual(2);
  expect(screen.getByText('Photo data + AI estimate')).toBeInTheDocument();
  expect(screen.getByText('Analyzed 2/2')).toBeInTheDocument();
});

it('lets the user retry or exclude a failed photo and waits for two successes', async () => {
  vi.mocked(analyzePhoto).mockImplementation(async (photo) => {
    if (photo.id === 'p2') throw new Error('boom');
    return { data: analysisFixture, meta: metaFixture, discarded: 0 };
  });
  renderWithSession(<Summary />, twoPhotos());
  expect(await screen.findByText('Failed: boom')).toBeInTheDocument();
  expect(screen.getByText(/needs at least 2 analyzed photos/i)).toBeInTheDocument();
  expect(synthesize).not.toHaveBeenCalled();

  vi.mocked(analyzePhoto).mockResolvedValue({ data: analysisFixture, meta: metaFixture, discarded: 0 });
  vi.mocked(synthesize).mockResolvedValue({ data: synthesisFixture, meta: metaFixture, discarded: 0 });
  await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('Rule of thirds')).toBeInTheDocument();
});

it('shows the raw answer and a retry when synthesis cannot be read', async () => {
  vi.mocked(analyzePhoto).mockResolvedValue({ data: analysisFixture, meta: metaFixture, discarded: 0 });
  vi.mocked(synthesize).mockRejectedValue(new ApiError("Couldn't read the AI's answer.", 'parse', 'garbled text'));
  renderWithSession(<Summary />, twoPhotos());
  expect(await screen.findByText("Couldn't read the AI's answer.")).toBeInTheDocument();
  expect(screen.getByText('garbled text')).toBeInTheDocument();
});

it('allows exactly one regeneration', async () => {
  vi.mocked(synthesize).mockResolvedValue({ data: synthesisFixture, meta: metaFixture, discarded: 0 });
  const { state } = renderWithSession(<Summary />, synthesizedState());
  await userEvent.click(screen.getByRole('button', { name: /regenerate/i }));
  await waitFor(() => expect(synthesize).toHaveBeenCalledTimes(1));
  expect(state().regenerated).toBe(true);
  expect(screen.queryByRole('button', { name: /regenerate/i })).not.toBeInTheDocument();
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/screens/Summary.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `src/screens/Summary.tsx`**

```tsx
import { useEffect } from 'react';
import { AiBlock } from '../components/AiBlock';
import { ErrorPanel } from '../components/ErrorPanel';
import { SourceTag } from '../components/SourceTag';
import { genreLabel, SETTING_LABELS } from '../lib/format';
import { navigate } from '../lib/router';
import { usablePhotos, usePipeline } from '../state/pipeline';
import { useSession, type PhotoStatus } from '../state/session';
import { SETTING_KEYS } from '../types';

export function Summary() {
  const { state, dispatch } = useSession();
  const { analyzeAll, analyzeOne, runSynthesis } = usePipeline();
  const photos = usablePhotos(state);
  const statusOf = (id: string): PhotoStatus => state.analyses[id] ?? { state: 'idle' };
  const counts = { idle: 0, pending: 0, done: 0, error: 0 };
  photos.forEach((p) => {
    counts[statusOf(p.id).state]++;
  });
  const settled = counts.idle === 0 && counts.pending === 0;
  const synthesis = state.synthesis;

  useEffect(() => {
    if (counts.idle > 0) void analyzeAll();
  }, [counts.idle, analyzeAll]);

  useEffect(() => {
    if (settled && counts.done >= 2 && synthesis.status === 'idle') void runSynthesis();
  }, [settled, counts.done, synthesis.status, runSynthesis]);

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="eyebrow">Style summary</p>
        <h1 className="display">{synthesis.status === 'done' ? 'Here’s what your photos share.' : 'Looking at your photos…'}</h1>
      </header>

      <section aria-label="Photo analysis progress" className="card">
        <p className="text-sm font-semibold">Analyzed {counts.done}/{photos.length}</p>
        <p className="hint">Genres and subjects below are AI-generated.</p>
        <ul className="mt-3 space-y-2">
          {photos.map((p) => {
            const s = statusOf(p.id);
            return (
              <li key={p.id} className="flex items-center gap-3 text-sm">
                <img src={p.thumb} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                <span className="min-w-0 flex-1 truncate">
                  {s.state === 'done' ? `${genreLabel(s.analysis.genre)} · ${s.analysis.subject}` : s.state === 'error' ? `Failed: ${s.message}` : 'Analyzing…'}
                </span>
                {s.state === 'error' && (
                  <>
                    <button type="button" className="chip" onClick={() => void analyzeOne(p)}>Retry</button>
                    <button type="button" className="chip" onClick={() => dispatch({ type: 'excludePhoto', id: p.id })}>Exclude</button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {settled && counts.done < 2 && (
        <ErrorPanel title="Not enough photos analyzed" message="PhotoGENic needs at least 2 analyzed photos to find shared themes. Retry the failed ones or pick different photos.">
          <button type="button" className="btn-secondary" onClick={() => navigate('/select')}>Pick photos</button>
        </ErrorPanel>
      )}

      {synthesis.status === 'pending' && (
        <p className="card text-sm" role="status">Finding what your photos have in common… this can take up to a minute.</p>
      )}

      {synthesis.status === 'error' && <ErrorPanel message={synthesis.message} raw={synthesis.raw} onRetry={() => void runSynthesis()} />}

      {synthesis.status === 'done' && (
        <>
          <AiBlock title="Common themes" source={`${counts.done} reference photos`} meta={synthesis.meta} discarded={synthesis.discarded}>
            <ol className="space-y-4">
              {synthesis.data.themes.map((t, n) => (
                <li key={t.id} className="flex gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent text-sm font-bold text-accent-ink">{n + 1}</span>
                  <div>
                    <p className="font-semibold">{t.name}</p>
                    <p className="text-sm">{t.summary}</p>
                    {t.howTo && (
                      <p className="mt-1 text-sm text-muted">
                        <span className="font-semibold text-ink">How to get it: </span>
                        {t.howTo}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-muted">Seen in {t.photoIds.length} of {counts.done} photos</p>
                  </div>
                </li>
              ))}
            </ol>
          </AiBlock>

          {synthesis.data.genreSettings.length > 0 && (
            <AiBlock title="Settings by genre" source="Photo data and AI estimates" meta={synthesis.meta}>
              <ul className="space-y-3">
                {synthesis.data.genreSettings.map((g) => (
                  <li key={g.genre}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{genreLabel(g.genre)}</span>
                      <SourceTag source={g.source} />
                    </div>
                    <p className="text-sm text-muted">
                      {SETTING_KEYS.filter((k) => g[k]).map((k) => `${SETTING_LABELS[k]} ${g[k]}`).join(' · ') || 'No specific settings'}
                    </p>
                  </li>
                ))}
              </ul>
            </AiBlock>
          )}

          <div className="flex flex-col gap-3">
            <button type="button" className="btn-primary" onClick={() => navigate('/inspect/0')}>Inspect each photo</button>
            <button type="button" className="btn-secondary" onClick={() => navigate('/confirm')}>Skip to confirming themes</button>
            {!state.regenerated && (
              <button
                type="button"
                className="text-sm font-semibold text-accent-ink underline"
                onClick={() => {
                  dispatch({ type: 'markRegenerated' });
                  void runSynthesis();
                }}
              >
                Not right? Regenerate the summary (once)
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Run tests**

Run: `npx vitest run src/screens/Summary.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/screens/Summary.tsx src/screens/Summary.test.tsx
git commit -m "feat: add Style-summary screen with progress, failures, and regeneration" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 13: Inspect screen with photo markers

**Files:**
- Create: `src/components/PhotoMarkers.tsx`
- Modify: `src/screens/Inspect.tsx` (replace stub)
- Test: `src/screens/Inspect.test.tsx`

**Interfaces:**
- Consumes: `usePipeline().ensureAnnotation`, `usablePhotos` (Task 8); `AiBlock`, `ErrorPanel`, `SourceTag`, `Redirect` (Task 9); `genreLabel`, `SETTING_LABELS` (Task 9).
- Produces: `PhotoMarkers({ src, alt, markers: Array<{ n: number; x: number; y: number }>, active: number | null, onSelect(idx: number) })`.

- [ ] **Step 1: Write the failing test `src/screens/Inspect.test.tsx`**

```tsx
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { annotate } from '../ai/annotate';
import { metaFixture, synthesizedState } from '../test/fixtures';
import { renderWithSession } from '../test/utils';
import { Inspect } from './Inspect';

vi.mock('../ai/analyzePhoto', () => ({ analyzePhoto: vi.fn() }));
vi.mock('../ai/synthesize', () => ({ synthesize: vi.fn() }));
vi.mock('../ai/annotate', () => ({ annotate: vi.fn() }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(annotate).mockResolvedValue({
    data: [{ themeId: 'rule-of-thirds', x: 0.66, y: 0.33, note: 'The sun sits on the upper-right third.' }],
    meta: metaFixture,
    discarded: 0,
  });
});

it('annotates the current photo, prefetches the next, and links markers to notes', async () => {
  const user = userEvent.setup();
  renderWithSession(<Inspect index={0} />, synthesizedState());

  expect(await screen.findByText('The sun sits on the upper-right third.')).toBeInTheDocument();
  await waitFor(() => expect(annotate).toHaveBeenCalledTimes(2));

  const marker = screen.getByRole('button', { name: 'Marker 1' });
  await user.click(marker);
  expect(marker).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: /Rule of thirds.*upper-right third/ })).toHaveAttribute('aria-pressed', 'true');

  expect(screen.getByText('From photo data')).toBeInTheDocument();
  expect(screen.getByText('AI estimate')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Next photo' }));
  expect(window.location.hash).toBe('#/inspect/1');
});

it('offers a retry when annotation fails', async () => {
  vi.mocked(annotate).mockRejectedValue(new Error('timeout'));
  renderWithSession(<Inspect index={1} />, synthesizedState());
  expect(await screen.findByText('timeout')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Next photo' })).toBeDisabled();
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/screens/Inspect.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `src/components/PhotoMarkers.tsx`**

```tsx
interface Props {
  src: string;
  alt: string;
  markers: Array<{ n: number; x: number; y: number }>;
  active: number | null;
  onSelect: (idx: number) => void;
}

export function PhotoMarkers({ src, alt, markers, active, onSelect }: Props) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-line">
      <img src={src} alt={alt} className="block w-full" />
      {markers.map((m, idx) => (
        <button
          key={idx}
          type="button"
          aria-label={`Marker ${m.n}`}
          aria-pressed={active === idx}
          onClick={() => onSelect(idx)}
          style={{ left: `${m.x * 100}%`, top: `${m.y * 100}%` }}
          className={`absolute grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white text-sm font-bold shadow-md transition ${
            active === idx ? 'scale-125 bg-accent-ink text-white' : 'bg-accent text-accent-ink'
          }`}
        >
          {m.n}
        </button>
      ))}
    </div>
  );
}
```

- [ ] **Step 4: Implement `src/screens/Inspect.tsx`**

```tsx
import { useEffect, useState } from 'react';
import { AiBlock } from '../components/AiBlock';
import { ErrorPanel } from '../components/ErrorPanel';
import { PhotoMarkers } from '../components/PhotoMarkers';
import { Redirect } from '../components/Redirect';
import { SourceTag } from '../components/SourceTag';
import { genreLabel, SETTING_LABELS } from '../lib/format';
import { navigate } from '../lib/router';
import { usablePhotos, usePipeline } from '../state/pipeline';
import { useSession } from '../state/session';
import { SETTING_KEYS } from '../types';

export function Inspect({ index }: { index: number }) {
  const { state } = useSession();
  const { ensureAnnotation } = usePipeline();
  const [active, setActive] = useState<number | null>(null);

  const photos = usablePhotos(state).filter((p) => state.analyses[p.id]?.state === 'done');
  const i = Math.min(Math.max(index, 0), Math.max(photos.length - 1, 0));
  const photo = photos[i];
  const next = photos[i + 1];
  const themes = state.synthesis.status === 'done' ? state.synthesis.data.themes : [];

  useEffect(() => {
    setActive(null);
    if (photo) void ensureAnnotation(photo.id);
    if (next) void ensureAnnotation(next.id);
  }, [photo?.id, next?.id, ensureAnnotation]);

  if (!photo) return <Redirect to="/summary" />;

  const analysis = state.analyses[photo.id];
  const ann = state.annotations[photo.id];
  const numbered =
    ann?.status === 'done'
      ? ann.markers
          .map((m) => ({ ...m, n: themes.findIndex((t) => t.id === m.themeId) + 1 }))
          .filter((m) => m.n > 0)
          .sort((a, b) => a.n - b.n)
      : [];

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <p className="eyebrow">Inspect · photo {i + 1} of {photos.length}</p>
        <h1 className="text-2xl font-bold">Where your themes show up</h1>
      </header>

      <PhotoMarkers src={photo.full} alt={`Reference photo ${i + 1}`} markers={numbered} active={active} onSelect={setActive} />

      <nav className="flex items-center justify-between">
        <button type="button" aria-label="Previous photo" className="btn-secondary" disabled={i === 0} onClick={() => navigate(`/inspect/${i - 1}`)}>←</button>
        <span className="text-sm text-muted">{i + 1} / {photos.length}</span>
        <button type="button" aria-label="Next photo" className="btn-secondary" disabled={i >= photos.length - 1} onClick={() => navigate(`/inspect/${i + 1}`)}>→</button>
      </nav>

      {(!ann || ann.status === 'pending') && <p className="card text-sm" role="status">Marking where each theme appears…</p>}
      {ann?.status === 'error' && <ErrorPanel message={ann.message} onRetry={() => void ensureAnnotation(photo.id)} />}
      {ann?.status === 'done' && (
        <AiBlock title="Where the themes appear" source="This photo" meta={ann.meta} discarded={ann.discarded}>
          {numbered.length === 0 ? (
            <p className="text-sm text-muted">None of your themes clearly show up in this photo.</p>
          ) : (
            <ul className="space-y-2">
              {numbered.map((m, idx) => (
                <li key={idx}>
                  <button
                    type="button"
                    aria-pressed={active === idx}
                    onClick={() => setActive(idx)}
                    className={`flex w-full gap-3 rounded-xl p-2 text-left text-sm ${active === idx ? 'bg-accent' : ''}`}
                  >
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent-ink text-xs font-bold text-white">{m.n}</span>
                    <span>
                      <span className="font-semibold">{themes[m.n - 1].name}: </span>
                      {m.note}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </AiBlock>
      )}

      {analysis?.state === 'done' && (
        <AiBlock title="Photo details" source="This photo and its file data" meta={analysis.meta}>
          <p className="text-sm">
            <span className="font-semibold">{genreLabel(analysis.analysis.genre)}</span> · {analysis.analysis.subject}
          </p>
          <ul className="mt-3 space-y-1 text-sm">
            {SETTING_KEYS.filter((k) => analysis.analysis.settings[k]).map((k) => {
              const s = analysis.analysis.settings[k]!;
              return (
                <li key={k} className="flex items-center justify-between gap-2">
                  <span>{SETTING_LABELS[k]}: <span className="font-semibold">{s.value}</span></span>
                  <SourceTag source={s.source} />
                </li>
              );
            })}
          </ul>
          {analysis.analysis.reasoning && <p className="mt-2 text-xs text-muted">Why we estimate this: {analysis.analysis.reasoning}</p>}
        </AiBlock>
      )}

      <button type="button" className="btn-primary w-full" onClick={() => navigate('/confirm')}>Confirm themes →</button>
    </div>
  );
}
```

- [ ] **Step 5: Run tests**

Run: `npx vitest run src/screens/Inspect.test.tsx`
Expected: PASS. (The fixture's `analysisFixture` has one `exif` and one `estimate` setting, so both tags appear.)

- [ ] **Step 6: Commit**

```bash
git add src/components/PhotoMarkers.tsx src/screens/Inspect.tsx src/screens/Inspect.test.tsx
git commit -m "feat: add Inspect screen with numbered markers and per-photo settings" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 14: Confirm and Saved screens (QR handoff)

**Files:**
- Modify: `src/screens/Confirm.tsx`, `src/screens/Saved.tsx` (replace stubs)
- Test: `src/screens/Confirm.test.tsx`, `src/screens/Saved.test.tsx`

**Interfaces:**
- Consumes: `buildProfile`, `handoffLink`, `fitsInQr`, `profileFileName` (Task 6); `getSettings` (Task 4); `sessionTotal` (Task 4); `money` (Task 9).

- [ ] **Step 1: Write the failing tests**

`src/screens/Confirm.test.tsx`:
```tsx
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { synthesizedState } from '../test/fixtures';
import { renderWithSession } from '../test/utils';
import { Confirm } from './Confirm';

it('builds a profile from the checked themes and the chosen name', async () => {
  const user = userEvent.setup();
  const { state } = renderWithSession(<Confirm />, synthesizedState());
  await user.click(screen.getByRole('checkbox', { name: /deep focus/i }));
  await user.type(screen.getByLabelText(/name this style/i), 'Golden hills');
  await user.click(screen.getByRole('button', { name: 'Confirm' }));
  const profile = state().profile!;
  expect(profile.name).toBe('Golden hills');
  expect(profile.themes.map((t) => t.id)).toEqual(['rule-of-thirds']);
  expect(window.location.hash).toBe('#/saved');
});

it('requires at least one theme', async () => {
  const user = userEvent.setup();
  renderWithSession(<Confirm />, synthesizedState());
  await user.click(screen.getByRole('checkbox', { name: /rule of thirds/i }));
  await user.click(screen.getByRole('checkbox', { name: /deep focus/i }));
  expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled();
  expect(screen.getByRole('alert')).toHaveTextContent('Pick at least one theme');
});
```

`src/screens/Saved.test.tsx`:
```tsx
import { screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { buildProfile } from '../lib/profile';
import { saveSettings } from '../lib/settings';
import { synthesisFixture, synthesizedState } from '../test/fixtures';
import { renderWithSession } from '../test/utils';
import { Saved } from './Saved';

vi.mock('qrcode', () => ({ default: { toDataURL: vi.fn(async () => 'data:image/png;base64,QR') } }));

const withProfile = () => {
  const profile = buildProfile({ name: 'Golden hills', about: null, synthesis: synthesisFixture, selectedThemeIds: ['rule-of-thirds'] });
  return { ...synthesizedState(), profile };
};

it('shows a QR code, copy link, and download when the on-site URL is set', async () => {
  saveSettings({ onsiteUrl: 'https://onsite.example/' });
  renderWithSession(<Saved />, withProfile());
  expect(await screen.findByRole('img', { name: /QR code/i })).toHaveAttribute('src', 'data:image/png;base64,QR');
  expect(screen.getByRole('button', { name: 'Copy link' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Download .json' })).toBeInTheDocument();
  expect(screen.getByText('Golden hills')).toBeInTheDocument();
});

it('explains how to get a QR code when no on-site URL is set', () => {
  renderWithSession(<Saved />, withProfile());
  expect(screen.getByText(/add the on-site app's address/i)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Copy link' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Download .json' })).toBeInTheDocument();
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run src/screens/Confirm.test.tsx src/screens/Saved.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `src/screens/Confirm.tsx`**

```tsx
import { buildProfile } from '../lib/profile';
import { navigate } from '../lib/router';
import { useSession } from '../state/session';

export function Confirm() {
  const { state, dispatch } = useSession();
  const synthesis = state.synthesis;
  if (synthesis.status !== 'done') return null;
  const chosen = state.selectedThemeIds;

  const confirm = () => {
    const profile = buildProfile({ name: state.profileName, about: state.about, synthesis: synthesis.data, selectedThemeIds: chosen });
    dispatch({ type: 'confirmed', profile });
    navigate('/saved');
  };

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="eyebrow">Confirm themes</p>
        <h1 className="display">Which of these do you want to pursue?</h1>
        <p className="lead">Your on-site coach will focus on the themes you keep. Uncheck anything that doesn't feel like you.</p>
      </header>

      <fieldset className="space-y-2">
        <legend className="sr-only">Themes</legend>
        {synthesis.data.themes.map((t, n) => {
          const on = chosen.includes(t.id);
          return (
            <label key={t.id} className={`card flex cursor-pointer gap-3 ${on ? 'border-accent-ink' : ''}`}>
              <input type="checkbox" className="mt-1 h-5 w-5 accent-accent-ink" checked={on} onChange={() => dispatch({ type: 'toggleTheme', id: t.id })} />
              <span>
                <span className="font-semibold">{n + 1}. {t.name}</span>
                <span className="block text-sm text-muted">{t.summary}</span>
              </span>
            </label>
          );
        })}
      </fieldset>
      <p className="hint">Theme descriptions are AI-generated.</p>

      <label className="field">
        Name this style (optional)
        <input value={state.profileName} onChange={(e) => dispatch({ type: 'setProfileName', name: e.target.value })} placeholder="My style" />
      </label>

      {chosen.length === 0 && <p role="alert" className="text-sm text-danger">Pick at least one theme.</p>}
      <button type="button" className="btn-primary w-full" disabled={chosen.length === 0} onClick={confirm}>Confirm</button>
    </div>
  );
}
```

- [ ] **Step 4: Implement `src/screens/Saved.tsx`**

```tsx
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { money } from '../lib/format';
import { sessionTotal } from '../lib/openrouter';
import { fitsInQr, handoffLink, profileFileName } from '../lib/profile';
import { navigate } from '../lib/router';
import { getSettings } from '../lib/settings';
import { useSession } from '../state/session';

export function Saved() {
  const { state, dispatch } = useSession();
  const profile = state.profile;
  const { onsiteUrl } = getSettings();
  const link = profile && onsiteUrl ? handoffLink(onsiteUrl, profile) : null;
  const qrOk = link !== null && fitsInQr(link);
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    setQr(null);
    if (link && qrOk) {
      QRCode.toDataURL(link, { margin: 1, width: 280, errorCorrectionLevel: 'L' })
        .then((url) => alive && setQr(url))
        .catch(() => alive && setQr(null));
    }
    return () => {
      alive = false;
    };
  }, [link, qrOk]);

  if (!profile) return null;

  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const download = () => {
    const blob = new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = profileFileName(profile);
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 text-center">
      <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-accent text-3xl text-accent-ink" aria-hidden="true">✓</div>
      <header className="space-y-2">
        <p className="eyebrow">Saved</p>
        <h1 className="display">Ready to assist your photoshoot.</h1>
      </header>

      <section className="card text-left">
        <p className="text-lg font-bold">{profile.name}</p>
        <p className="hint">Level: {profile.user.level} · {profile.themes.length} theme{profile.themes.length > 1 ? 's' : ''}</p>
        <ul className="mt-2 list-inside list-disc text-sm">
          {profile.themes.map((t) => <li key={t.id}>{t.name}</li>)}
        </ul>
      </section>

      {!onsiteUrl && <p className="card text-sm">Add the on-site app's address in ⚙ Settings to get a QR code and link.</p>}
      {link && !qrOk && <p className="card text-sm">This profile is too large for a QR code. Copy the link or download the file instead.</p>}
      {qr && (
        <figure className="space-y-2">
          <img src={qr} alt="QR code for the on-site app" className="mx-auto h-64 w-64 rounded-xl bg-white p-2" />
          <figcaption className="text-sm text-muted">Scan with your phone to load this style into the on-site app.</figcaption>
        </figure>
      )}

      <div className="flex flex-col gap-3">
        {link && (
          <button type="button" className="btn-primary" onClick={() => void copy()}>
            {copied ? 'Link copied' : 'Copy link'}
          </button>
        )}
        <button type="button" className="btn-secondary" onClick={download}>Download .json</button>
        <button
          type="button"
          className="text-sm font-semibold text-accent-ink underline"
          onClick={() => {
            dispatch({ type: 'reset' });
            navigate('/');
          }}
        >
          Start over
        </button>
      </div>
      <p className="hint">AI calls for this session cost {money(sessionTotal())}.</p>
    </div>
  );
}
```

Note: when "Copy link" is clicked the button's accessible name changes to "Link copied"; the test only checks the initial name.

- [ ] **Step 5: Run all tests and the build**

Run: `npm test && npm run build`
Expected: all suites PASS; build succeeds.

- [ ] **Step 6: Commit**

```bash
git add src/screens/Confirm.tsx src/screens/Confirm.test.tsx src/screens/Saved.tsx src/screens/Saved.test.tsx
git commit -m "feat: add Confirm and Saved screens with QR, link, and JSON handoff" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 15: Deployment workflow, docs, and manual smoke test

**Files:**
- Create: `.github/workflows/deploy.yml`, `README.md`, `FAILURE_LOG.md`

**Interfaces:**
- Consumes: everything above.

- [ ] **Step 1: Create `.github/workflows/deploy.yml`**

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm test
      - run: npm run build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

- [ ] **Step 2: Create `README.md`**

````markdown
# PhotoGENic — pre-planning app

CS160 Fall 2026 final project, Group 16. The sit-down half of PhotoGENic: pick inspiration photos, let the AI find the style they share, inspect it on each photo, confirm the themes you want, and send them to the on-site app with a QR code.

Live: https://photogenic.hoang.gg

## Run locally

```bash
npm install
cp .env.example .env.development.local   # then paste your OpenRouter key into it
npm run dev
```

`.env.development.local` is gitignored and only loaded by the dev server, so the key never reaches a production build. On the live site, each user pastes their own key under ⚙ Settings (stored only in their browser).

## Test and build

```bash
npm test
npm run build
```

## How it works

| Step | Screen | AI call |
|---|---|---|
| 1 | About you (optional): gear + concept familiarity | — |
| 2 | Select inspo: photos are downscaled in the browser; EXIF settings read when present | — |
| 3 | Style summary | `analyze` per photo (image understanding), then `synthesize` (language + thumbnails) |
| 4 | Inspect | `annotate` per photo (image understanding), lazily |
| 5 | Confirm themes | — |
| 6 | Saved: QR / link / `.json` | — (profile text is built by code) |

- All prompts: `src/ai/prompts.ts`
- All OpenRouter traffic and cost logging: `src/lib/openrouter.ts`
- Handoff contract for the on-site app: `src/shared/style-profile.ts` and `src/shared/README.md`
- Model failures and how the UI handles them: `FAILURE_LOG.md`

## Deploy

Pushing to `main` runs `.github/workflows/deploy.yml` (test → build → GitHub Pages). One-time setup:

1. DNS: CNAME record `photogenic` → `hoangchristopher.github.io`.
2. Repo Settings → Pages → Source: **GitHub Actions**; Custom domain: `photogenic.hoang.gg`.
3. After the certificate is issued: tick **Enforce HTTPS**.
````

- [ ] **Step 3: Create `FAILURE_LOG.md`**

```markdown
# Failure log

What the models got wrong (or could get wrong) and how the interface handles each case. Add a row to "Observed" every time a real failure shows up in testing.

## Designed-for failures

| Failure | Where | How the UI handles it |
|---|---|---|
| No key / rejected key (401) | any call | Settings opens with an explanation; error names the fix |
| Out of credit (402) / rate limited (429) | any call | Plain message; retry button |
| Slow answer | all calls | Staged progress text; 30 s timeout (60 s for synthesis) then Retry |
| Unparseable or schema-breaking JSON | all calls | One automatic stricter retry; then "Couldn't read the AI's answer" with the raw text and Retry |
| One photo fails analysis | stage 1 | Per-photo Failed badge with Retry / Exclude; summary needs ≥2 successes |
| Theme cites a photo that wasn't sent | synthesis | Id dropped; "adjusted or discarded" note |
| Marker outside the image / unknown theme | annotation | Clamped or dropped; "adjusted or discarded" note |
| Generic or wrong themes | synthesis | Labeled AI-generated; user unchecks themes; one regeneration |
| Wrong settings guess | analysis | Every value tagged "AI estimate" vs "From photo data"; EXIF always wins |
| Profile too big for a QR code | Saved | Copy link + Download .json instead |

## Observed

| Date | Call / model | Input | What went wrong | How the UI handled it |
|---|---|---|---|---|
```

- [ ] **Step 4: Run the full verification**

Run: `npm test && npm run build`
Expected: all tests PASS, build succeeds, `dist/CNAME` exists, and the key is absent from the bundle:
```bash
ls dist/CNAME
grep -r "sk-or-" dist/ && echo "KEY LEAKED — STOP" || echo "no key in bundle"
```
Expected: `dist/CNAME` listed and `no key in bundle`.

- [ ] **Step 5: Manual smoke test with a real key (dev server, phone on the same network)**

Run: `npm run dev -- --host`
Then on a phone, open the printed network URL and walk the whole flow with 3–5 real photos (include at least one camera JPEG with EXIF and one Instagram screenshot). Check: progress updates, themes appear, markers land on sensible spots, settings tags differ between the EXIF photo and the screenshot, cost badge increases, QR renders after setting an on-site URL. Record every model mistake in the "Observed" table of `FAILURE_LOG.md`.

- [ ] **Step 6: Commit**

```bash
git add .github/workflows/deploy.yml README.md FAILURE_LOG.md
git diff --cached --name-only   # confirm no .env.development.local
git commit -m "chore: add Pages deploy workflow, README, and failure log" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 7: Ask the user before pushing**

Pushing to `main` triggers the deploy. Ask the user to confirm, and remind them of the three manual Pages/DNS steps in the README. Only after they say yes: `git push -u origin main`.
