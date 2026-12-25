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
