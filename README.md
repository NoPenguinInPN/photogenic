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

Every decision made while building the app is logged in `DECISIONS.md`.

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
