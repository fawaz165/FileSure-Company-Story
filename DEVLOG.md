# Development Log (`DEVLOG.md`)

## Milestone 1 — Dataset Audit & Project Foundation (2026-12-25)

### Actions Taken

1. Downloaded [`filings.json`](./filings.json) from `https://careers.filesure.in/public/data/filings.json` (19 records) and verified its SHA-256 checksum matches the remote file (`BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C`).
2. Completed an independent audit of all 19 records and categorized confirmed issues, potential anomalies, source limitations, and ordinary business events in [`DATA_QUALITY.md`](./DATA_QUALITY.md).
3. Attempted to inspect `https://filesure.in` for visual identity:
   - Chrome DevTools MCP could not connect (`DevToolsActivePort` ENOENT).
   - Direct HTTP fetch hit a Cloudflare managed JS/cookie challenge (`window._cf_chl_opt`).
   - Documented the limitation and established an independent institutional corporate-intelligence palette (`#F8FAFC`, `#FFFFFF`, `#1E3A5F`, `#0F172A`, `#0F766E`, `#B91C1C`, `#B45309`) with `Inter` + `JetBrains Mono` in [`src/index.css`](./src/index.css).
4. Initialized Git (`main` branch), configured `.nvmrc` (`22`), `engines.node` (`>=22.0.0 <23.0.0`), strict TypeScript (`tsconfig.app.json`, `tsconfig.node.json`), Vite + Vitest, Tailwind CSS v4, ESLint 9, Prettier, and Playwright config.
5. Created a minimal foundation shell (`src/App.tsx`) reading `filings.json` and a Vitest + RTL smoke test (`src/App.test.tsx`).

### AI Mistakes Encountered & Genuine Corrections (Milestone 1)

1. **Invalid initial dependency version ranges (`npm install` failure):**
   - _Initial AI configuration:_ [`package.json`](./package.json) initially specified `"@types/react-dom": "^18.3.19"` and `"globals": "^25.15.0"` from memory.
   - _Observed errors:_ `npm install` failed twice with `npm error code ETARGET`: first `No matching version found for @types/react-dom@^18.3.19`, then `No matching version found for globals@^25.15.0` (the actual `globals` major version is `15`, not `25`).
   - _Correction & verification:_ Lowered `@types/react` / `@types/react-dom` to `^18.3.0` and fixed `globals` to `^15.15.0`; subsequent `npm install` exited 0 (`327 packages` installed).
2. **Incomplete TypeScript project-reference configuration (`npm run build` failure):**
   - _Initial AI configuration:_ Scaffolded `tsconfig.app.json` and `tsconfig.node.json` without `src/vite-env.d.ts` or `@types/node`, and set `"typecheck": "tsc --noEmit"` (which only inspected the empty root `tsconfig.json` without checking referenced configs).
   - _Observed errors:_ `npm run build` (`tsc -b && vite build`) caught `src/main.tsx(3,8): error TS2307: Cannot find module './index.css'` and four `error TS2580: Cannot find name 'process'` errors in `playwright.config.ts`.
   - _Correction & verification:_ Added `src/vite-env.d.ts`, updated `"typecheck"` to `"tsc -b --noEmit"`, installed `@types/node`, and verified `tsc -b --noEmit` and `vite build` passed with 0 errors.
3. **Unpinned `@types/node` major version (`^26.6.12` vs Node `v22.24.0`):**
   - _Initial AI configuration:_ Running `npm install -D @types/node` without a range installed `^26.6.12`, misaligned with the local Node `v22.24.0` runtime.
   - _Correction:_ Pinned `"@types/node": "^22.0.0"` and added `"engines": { "node": ">=22.0.0 <23.0.0" }` plus `.nvmrc` (`22`) during Milestone 1 finalization.
4. **Overly strong wording in initial dataset audit:**
   - _Initial draft:_ Described missing annual returns and the FY `2019-20` accounts filing date (`2021-01-12`) using compliance-oriented phrasing ("missing annual return filings", "late filing").
   - _Correction during Milestone 1 review:_ Reclassified both as factual source limitations (records not present in the supplied dataset; filing date stated without assuming statutory deadlines) and separated ordinary business events (negative profit, `null` FYs on corporate events, same-day director changes) from data errors.

---

## Milestone 2 — Data Processing Engine (2026-12-25)

### Actions Taken

1. Designed and implemented a pure, framework-independent TypeScript data-processing engine in `src/engine/` (`types.ts`, `schemas.ts`, `dates.ts`, `currency.ts`, `normalize.ts`, `deduplicate.ts`, `financials.ts`, `diagnostics.ts`, `timeline.ts`, `narrative.ts`, `analyze.ts`, `index.ts`).
2. Followed TDD: wrote domain types and 4 Vitest suites (`dates.test.ts`, `currency.test.ts`, `edgeCases.test.ts`, `actualDataset.test.ts`), ran `npm test` to confirm red-phase failure before implementation, then implemented the engine modules.
3. Added pre-parse size and array-length guards (`MAX_INPUT_BYTES = 10 MiB` before `JSON.parse`, `MAX_FILINGS_COUNT = 50_000` before Zod per-record validation) as practical mitigation against oversized payloads. This reduces browser memory-exhaustion risk but does not resolve the upstream `zod <4.6.6` advisory (`GHSA-mrhx-c7xc-m3w5`), which remains open unless upgraded to Zod v4.
4. Fixed an unused parameter (`fy` in `resolveAccountsForFy`) caught by `tsc -b --noEmit` (`noUnusedParameters`) after the initial green test run.
5. Addressed independent review findings: validated `revenue` and `profit` independently, guarded against integer overflow (`Number.isSafeInteger`), prevented false revision matches on negated notes (`"Not revised."`), preserved unknown-form extra fields during duplicate conflict checks, replaced local `file://` doc links with repo-relative links, and corrected raw/unique `Accounts` counts (`10` raw / `9` unique).

---

## Milestone 3 — Production-Quality Dashboard (2026-12-25)

### Actions Taken

1. Refined [`src/engine/narrative.ts`](./src/engine/narrative.ts) to generate a concise ~80–120 word executive summary (`110` words on `filings.json`) avoiding repetition of KPI card metrics, and added `mapIsoDateToIndianFy` in [`src/engine/dates.ts`](./src/engine/dates.ts).
2. Built modular institutional UI components under `src/components/`: `CompanyHeader`, `JsonInputPanel`, `ExecutiveSummary`, `KpiGrid`, `FinancialCharts`, `CompanyJourney`, `DataQualityPanel`, `FilingExplorer`, and `ErrorAndEmptyStates`.
3. Wired [`src/App.tsx`](./src/App.tsx) directly to `analyzeCompanyFilings` with client-side file-size validation, paste-JSON support, empty/malformed/partial-recovery states, and Reset-to-Sample.
4. Added React Testing Library dashboard tests (`src/App.test.tsx`) and Playwright responsive/interactive E2E tests (`e2e/dashboard.spec.ts`) covering `320px`, `375px`, `768px`, `1024px`, and `1440px`.
5. Caught and fixed real issues during Milestone 3 verification:
   - `App.test.tsx` initially failed on unscoped `getByText`/`getByRole` queries matching multiple sections (`₹11.25 Cr`, `FY 2021–22`, `<option>Loan repaid</option>`); scoped queries cleanly with `within(...)` and added `{ timeout: 5000 }` for lazy-loaded chunks.
   - Visual review of the `1440px` and `375px` screenshots caught negative Y-axis labels formatted as `₹-35L` instead of `-₹35L` and tight horizontal X-axis labels; fixed `tickFormatter` and angled X-axis labels.
   - Playwright `webServer` hung during Windows teardown because `vite preview` spawned via shell kept handles open; replaced with programmatic `vite.preview()` in [`e2e/global-setup.ts`](./e2e/global-setup.ts) closing HTTP keep-alive connections (`closeAllConnections()`), resulting in clean exit code `0` (`9.2s`).
   - Lazy-loaded `FinancialCharts` and `FilingExplorer` via `React.lazy`, splitting the single `716.08 kB` (`198.13 kB` gzip) JS bundle into a `283.51 kB` (`81.31 kB` gzip) entry chunk plus async `425.53 kB` (`115.57 kB` gzip) chart and `7.43 kB` (`2.43 kB` gzip) explorer chunks.

---

## Milestone 4 — Production Readiness (2026-12-25)

### Actions Taken

1. Added [`public/favicon.svg`](./public/favicon.svg), meta description in [`index.html`](./index.html), [`vercel.json`](./vercel.json) (build/output config + security headers), and GitHub Actions CI workflow [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) targeting Node 22.
2. Verified [`filings.json`](./filings.json) SHA-256 unchanged (`BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C`) and verified GitHub target (`fawaz165/FileSure-Company-Story`) does not yet exist remotely.
3. Ran Google Lighthouse against the production `vite preview` build (`Performance: 97`, `Accessibility: 96`, `Best Practices: 100`, `SEO: 100`), caught two genuine issues, and fixed them:
   - Small `10px` amber warning pills (`#B45309` on `#FFFBEB`) had `4.19:1` contrast (below WCAG AA `4.5:1`); darkened pill text to `text-amber-800` (`#92400E`) while preserving `#B45309` warning borders/icons.
   - Lazy-loaded `FinancialCharts` and `FilingExplorer` caused a CLS shift when replacing small `Suspense` placeholders; added reserved `min-h-[780px]` and `min-h-[460px]` fallback heights.
