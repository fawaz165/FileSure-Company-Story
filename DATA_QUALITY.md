# Data Quality Audit — `filings.json`

This document records the independent audit of the preserved source dataset [`filings.json`](./filings.json) (`Tarangini Packaging Private Limited`). Every claim below was verified directly against the 19 JSON objects in `filings.json`.

## Source Dataset Integrity

- **Canonical File:** [`filings.json`](./filings.json) (preserved unchanged; single source of truth)
- **Official Origin:** `https://careers.filesure.in/public/data/filings.json`
- **SHA-256 Checksum:** `BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C` (verified identical against the remote assignment URL on 2026-12-25)
- **Record Count:** 19 raw filing records (`18` unique filing IDs)
- **Fictional Disclosure (`note`):** `"This company and every figure are made up."`

---

## 1. Confirmed Data-Quality Issues

1. **Duplicate Filing Record (`S1081`) with Mixed Date Formats:**
   - `S1081` appears twice for FY `2018-19` `Accounts`: once with `"filed": "29/10/2019"` (`DD/MM/YYYY`) and once with `"filed": "2019-10-29"` (`YYYY-MM-DD`). Both normalize to `2019-10-29` with identical revenue (`214.7` lakhs) and profit (`18.2` lakhs).
   - **Handling:** Normalize dates before deduplicating, keep one canonical filing for financial calculations, and retain both source occurrences in audit metadata.
2. **Unsorted Source Records:**
   - Array order is not chronological: `S1129` (`2021-01-12`) precedes `S1130` and `S1131` (`2020-12-02`), and `S1190` (`2019-06-30`) appears after `S1171` (`2022-12-15`).
   - **Handling:** Sort normalized events chronologically by normalized filing date (`YYYY-MM-DD`) without relying on raw array order or filing ID order.
3. **Mixed Financial Units:**
   - The 10 raw `Accounts` records (9 unique `Accounts` filing IDs) mix `rupees` (1 record: `S1014`), `lakhs` (8 raw records / 7 unique IDs: `S1042`, `S1081`×2, `S1129`, `S1166`, `S1171`, `S1239`, `S1266`), and `crores` (1 record: `S1204`), while corporate event fields use rupee integers (`capital_inr`, `raised_inr`, `amount_inr`).
   - **Handling:** Convert all monetary amounts internally to INR while preserving original values and units for traceability.
4. **Missing Accounts for FY `2020-21`:**
   - Accounts cover 8 of the 9 financial years (`2016-17` through `2024-25`), with zero filings attributed to `financial_year: "2020-21"`.
   - **Handling:** Generate a continuous 9-year sequence, mark FY `2020-21` as unavailable (never zero), avoid interpolating or connecting chart lines across the gap, and omit YoY growth across missing consecutive periods.
5. **Revised Accounts Superseding Original Accounts (`S1171` vs `S1166`):**
   - FY `2021-22` has `S1166` (`filed`: `2022-10-27`, revenue `402.9` lakhs, profit `31.5` lakhs) and `S1171` (`filed`: `2022-12-15`, revenue `412.9` lakhs, profit `29.8` lakhs, `"note": "Revised"`). Revenue increased by `10.0` lakhs while profit decreased by `1.7` lakhs.
   - **Handling:** Select explicitly revised `S1171` for the authoritative FY `2021-22` ledger while retaining `S1166` in filing history and audit notes.

---

## 2. Potential Anomalies & Suspected Issues (Unverified)

1. **Suspicious FY `2023-24` Financial Figures (`S1239`):**
   - `S1239` reports `8.91` lakhs revenue (`₹891,000`) and `0.77` lakhs profit (`₹77,000`) between FY `2022-23` (`638.00` lakhs / `₹63,800,000`) and FY `2024-25` (`1124.60` lakhs / `₹112,460,000`).
   - **Supporting observation:** The reported profit margin (`0.77 / 8.91 ≈ 8.64%`) aligns closely with FY `2022-23` (`8.46%`) and FY `2024-25` (`9.10%`). This supports investigating a possible unit-label error (`lakhs` instead of `crores`), but it does **not** establish that a unit error occurred.
   - **Handling:** Preserve reported figures (`₹891,000` revenue, `₹77,000` profit) in the authoritative ledger, flag the movement and adjacent YoY distortion (`-98.60%` then `+12,521.77%`), and isolate any crores re-interpretation (`₹89,100,000` / `₹7,700,000`) as an explicit, unverified hypothetical comparison.
2. **Potentially Related Loan Filings with Inverted Chronology (`S1190` vs `S1102`):**
   - `S1190` (`Loan repaid`, `filed`: `2019-06-30`, `lender`: `"Sample Bank"`, `amount_inr`: `12000000`) is dated ~6.5 months _before_ `S1102` (`Loan registered`, `filed`: `2020-01-20`, `lender`: `"Sample Bank"`, `amount_inr`: `12000000`).
   - **Supporting observation:** Filing IDs (`S1001`–`S1266`) otherwise progress monotonically alongside later dates, and `S1190` carries a higher ID (`S1190` > `S1171`) despite its `2019-06-30` date. However, ID/date divergence alone is not proof of invalid data.
   - **Remaining uncertainty:** No explicit loan or charge ID links `S1102` and `S1190` in the schema; they are flagged as _potentially related_ because they share the same lender and amount. Dates are not altered, and no definite loan relationship or settlement status is inferred.

---

## 3. Source Limitations (Not Claims of Non-Compliance)

1. **Annual Returns Not Present for 6 Financial Years:**
   - `Annual return` records are present in the supplied dataset only for FY `2016-17` (`S1015`, `2` shareholders), FY `2017-18` (`S1043`, `2` shareholders), and FY `2022-23` (`S1205`, `5` shareholders). Annual returns for `2018-19`, `2019-20`, `2020-21`, `2021-22`, `2023-24`, and `2024-25` are not present in the supplied dataset; this does not establish that the company failed to file them. Consequently, the intermediate timing of the shareholder increase from `2` to `5` cannot be verified from this dataset.
2. **21.5-Month Filing Gap in Supplied Records (Jan 2021 – Oct 2022):**
   - Between `S1129` (`2021-01-12`) and `S1166` (`2022-10-27`), no filings appear in the dataset.
3. **FY `2019-20` Accounts Filing Date (`S1129`):**
   - `S1129` (`financial_year`: `"2019-20"`) carries `"filed": "2021-01-12"`, which falls after the `2020-12-02` director transition (`S1130`, `S1131`), whereas other accounts filings carry October dates. Stated factually without classifying it as a statutory late filing, since statutory deadline/extension evidence is outside the dataset.
4. **Capital Structure & Registry Metadata Limits:**
   - `S1077` (`Share allotment`, `2019-02-15`) records `15,000` shares and `4,500,000` INR raised (`₹300/share`), compared to `100,000` INR initial capital at incorporation (`S1001`), without stating face value, share premium, or total issued shares.
   - No CIN, DINs, registered office address, or company status exist in `filings.json`.

---

## 4. Ordinary Business Events & Valid Structural Patterns (Not Data Errors)

- **Negative Profits (`S1014`, `S1129`):** FY `2016-17` (`-3.10` lakhs) and FY `2019-20` (`-22.60` lakhs) represent genuine reported losses, not negative-number corruption.
- **Null `financial_year` on Corporate Events (`S1001`, `S1077`, `S1102`, `S1130`, `S1131`, `S1190`):** Point-in-time events (incorporation, share allotment, loans, director changes) legitimately have `"financial_year": null` because they are not annual reporting-period statements.
- **Same-Day Director Transition (`S1130`, `S1131`):** Arvind Rao leaving and Farah Khan joining on the same day (`2020-12-02`) is a normal board transition event.

---

## 5. Verified Normalized Financial Baseline (in Lakhs INR)

| Financial Year | Source ID(s)                 | Reported Unit | Revenue (Lakhs) | Profit (Lakhs) |  Margin | Notes                                                 |
| -------------- | ---------------------------- | ------------- | --------------: | -------------: | ------: | ----------------------------------------------------- |
| 2016–17        | `S1014`                      | `rupees`      |           18.40 |          -3.10 | -16.85% | Genuine reported loss                                 |
| 2017–18        | `S1042`                      | `lakhs`       |           96.40 |           4.10 |   4.25% | First profitable year                                 |
| 2018–19        | `S1081` (×2)                 | `lakhs`       |          214.70 |          18.20 |   8.48% | Deduplicated (`29/10/2019` = `2019-10-29`)            |
| 2019–20        | `S1129`                      | `lakhs`       |          198.30 |         -22.60 | -11.40% | Genuine reported loss (`filed: 2021-01-12`)           |
| 2020–21        | —                            | —             |     Unavailable |    Unavailable |       — | Accounts not present in dataset                       |
| 2021–22        | `S1171` (supersedes `S1166`) | `lakhs`       |          412.90 |          29.80 |   7.22% | Explicitly revised (`note: "Revised"`)                |
| 2022–23        | `S1204`                      | `crores`      |          638.00 |          54.00 |   8.46% | Converted from `6.38` Cr / `0.54` Cr                  |
| 2023–24        | `S1239`                      | `lakhs`       |            8.91 |           0.77 |   8.64% | Preserved as reported; potential unit anomaly flagged |
| 2024–25        | `S1266`                      | `lakhs`       |         1124.60 |         102.30 |   9.10% | Latest reported financial year                        |
