# FileSure — A Company's Story

An interactive corporate intelligence brief that transforms raw Indian corporate filing records (`filings.json`) into a transparent, auditable, one-minute business story for business owners, chartered accountants, lawyers, and financial analysts.

> **Disclosure:** The bundled dataset (`Tarangini Packaging Private Limited`) is entirely fictional (`"This company and every figure are made up."`).

## Canonical Dataset Integrity

- **Source:** `https://careers.filesure.in/public/data/filings.json`
- **Local Canonical File:** [`filings.json`](./filings.json) (preserved unchanged)
- **SHA-256:** `BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C`

## Design Direction

Visual inspection of `https://filesure.in` was blocked by a Cloudflare managed challenge and inactive local Chrome DevTools debugging, so this application does **not** claim to reproduce FileSure's existing website. Instead, it uses an institutional corporate-intelligence palette:

- **Canvas / Surface:** `#F8FAFC` / `#FFFFFF` with `#E2E8F0` hairline borders
- **Primary Navy / Ink:** `#1E3A5F` / `#0F172A`
- **Semantic Indicators (always paired with icons/labels):** Positive `#0F766E`, Negative `#B91C1C`, Warning `#B45309`
- **Typography:** `Inter` for prose and tabular figures (`tabular-nums`), `JetBrains Mono` sparingly for technical identifiers (`S1001`, raw values)

## Tech Stack & Runtime

- **Node.js:** `>=22.0.0 <23.0.0` (see [`.nvmrc`](./.nvmrc); verified on `v22.24.0`, `npm 10.9.9`)
- **UI & Charts:** React `18.3.1`, TypeScript (strict mode), Tailwind CSS v4, Recharts `2.15.4`, Lucide React
- **Validation & Processing:** Zod + pure TypeScript deterministic financial & audit engine (`src/engine/`)
- **Build & Quality:** Vite, Vitest, React Testing Library, Playwright, ESLint, Prettier

## Security & Input Bounds

- Uploaded/pasted JSON is processed strictly client-side in the browser and never sent to external servers.
- Inputs larger than `10 MiB` (`MAX_INPUT_BYTES`) are rejected before reading/parsing JSON, and arrays exceeding `50,000` filings (`MAX_FILINGS_COUNT`) are rejected before per-record Zod schema processing.
- `npm audit --omit=dev` reports 1 high-severity advisory (`zod <4.6.6`, `GHSA-mrhx-c7xc-m3w5`); the size and array-length pre-checks mitigate practical browser exposure, while the upstream advisory itself remains present on `zod@3.25.76` (resolving it requires a breaking major upgrade to Zod v4).

## Project Status

- **Milestone 1 (Committed `98ec16c`):** Dataset audit, runtime/Node config, design tokens, Vite + React + TypeScript + Tailwind + testing/linting foundation, and initial documentation.
- **Milestone 2 (Committed `803db2b`):** Pure framework-independent TypeScript & Zod data-processing engine (`src/engine/`) with TDD unit and integration tests.
- **Milestone 3 (Committed `b437b9a`):** Production-quality institutional dashboard UI (`src/components/`, `src/App.tsx`), unit/component tests, and Playwright responsive & interactive E2E tests (`320px`–`1440px`).
- **Milestone 4 (Complete pending review):** Production metadata & SVG favicon, Vercel config (`vercel.json`), GitHub Actions CI (`.github/workflows/ci.yml`), Lighthouse accessibility/CLS fixes, and GitHub/deployment readiness checks.

## Setup & Scripts

```bash
npm install
npm run dev
```

Verification commands:

- `npm test` — Run unit and component tests (Vitest + React Testing Library)
- `npm run typecheck` — Run strict TypeScript project build checks (`tsc -b --noEmit`)
- `npm run lint` — Run ESLint
- `npm run format:check` — Check Prettier formatting
- `npm run build` — Type-check and build production bundle
- `npm run test:e2e` — Run Playwright browser tests
