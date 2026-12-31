# Recertification Pre-Flight Cleaner



> **Flagship hub:** Try the interactive cyber defence game, Identity Drill and offline Audit Workbench in [Agent Gate (interactive IAM & AI security hub)](https://rhysj.wales/tools/agent-gate/) on [rhysj.wales](https://rhysj.wales/tools/agent-gate/).

Recertification Pre-Flight Cleaner checks the data for an access review before the review starts, so managers only receive items they can make a decision on.

[**Try the live demo**](https://rhysj.wales/tools/recert-preflight/) | [Read the case study](https://rhysj.wales/tools/recert-preflight/case-study/) | [More of my work on rhysj.wales](https://rhysj.wales)

![Recertification pre-flight checker showing sample data](docs/screenshot.png)

This is a practical demo of identity and access management practice, built around a fictional quarterly manager certification at **Taff Valley Services**. All sample data is synthetic and uses `@taffvalley.example` addresses.

## Why it matters

An access review is hard to finish if reviewers have left, items are duplicated or leavers still have access. Fixing the data first leaves reviewers with decisions they can actually make.

## What this project shows

Identity governance, access certification, data validation and TypeScript.

## Quick start

```bash
git clone https://github.com/rhysjwales/iam-recertification-preflight-cleaner.git
cd iam-recertification-preflight-cleaner
npm ci
npm test
npm run dev
```

The included sample data is fictional. No real people, companies or access records are used in the samples.

## Privacy & Security Guarantees

- **100% local execution:** CSV parsing, checks, scoring and exports all happen in browser memory.
- **Zero network requests:** no backend, telemetry, analytics, CDN fonts or CDN scripts. Fonts fall back to clean system fonts.
- **Strict Content Security Policy (CSP):** `index.html` enforces `default-src 'self'; connect-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self';`.
- **No browser persistence:** nothing is written to `localStorage`, `sessionStorage`, `IndexedDB` or cookies. Refreshing the page clears everything.
- **Downloads use Blob URLs only**, created in memory.
- **Offline Check pill** in the header reflects `navigator.onLine`.
- **Theme follows your system** light or dark setting. There is no per-app theme toggle.

## Features

- One dropzone per input file, with drag and drop or a keyboard-accessible file picker.
- Column mapper that matches headers by name and common alternatives, lets you fix a wrong match, and flags missing required columns.
- **Load Taff Valley Services demo data** button.
- Configurable reviewer overload limit (default 150 items).
- Readiness score and band, KPI cards per defect type, and an items per reviewer table.
- Defects table with severity filters, check filter, search and sortable columns.
- Exports: `preflight-defects.csv`, `certification-extract-cleaned.csv` (duplicates removed, every other row kept and marked in a `PreflightFlag` column, never silently deleted) and `preflight-summary.md` (launch checklist for the campaign owner).

## Input formats

| File | Required columns | Optional columns |
|---|---|---|
| Certification extract | `IdentityName`, `AccountName`, `Application`, `Entitlement`, `IdentityStatus` | `ManagerId`, `ReviewerId`, `AccountType`, `LastLogin`, `CorrelationStatus` |
| Manager or identity list (optional) | `IdentityName`, `Status` | `ManagerId`, `Email`, `EmployeeId` |
| HR snapshot (optional) | `EmployeeId` or `IdentityName`, `Status`, `EndDate` | `Department`, `ManagerId` |

The reviewer for an item is `ReviewerId` if set, otherwise `ManagerId`. Reviewers can be named by identity name, employee ID or email when the identity list or HR snapshot includes those columns. Comma, semicolon and tab delimited files are accepted, as are UTF-8 files with a byte order mark.

## Checks

| ID | Check | Severity |
|---|---|---|
| RCP-01 | Review item with no manager or reviewer | High |
| RCP-02 | Manager or reviewer inactive, terminated or not in the identity list | High |
| RCP-03 | Uncorrelated or orphan account (no linked identity) | High |
| RCP-04 | Duplicate review item: same identity, account, application and entitlement | Low |
| RCP-05 | Service, shared or admin account inside a user certification | Medium |
| RCP-06 | Identity terminated in HR or inactive, but still holding entitlements | Critical |
| RCP-07 | Reviewer overloaded: more items than a set limit (default 150) | Low |

RCP-06 reports one defect per identity and flags each of that identity's rows. RCP-07 reports one defect per overloaded reviewer. Without the identity list, reviewer status is checked against the certification extract only. Without the HR snapshot, leavers are detected from identity status only.

### Readiness score

The score starts at 100 and subtracts 5 per Critical, 3 per High, 1 per Medium and 0.25 per Low finding, floored at 0. Bands: 90 to 100 Ready, 70 to 89 Review first, under 70 Not ready. The bands are a planning aid, not a standard.

## Sample result

Running the demo data gives:

| Measure | Value |
|---|---|
| Review items | 296 |
| RCP-01 no manager or reviewer | 6 |
| RCP-02 inactive or terminated manager | 3 |
| RCP-03 uncorrelated or orphan account | 4 |
| RCP-04 duplicate review item | 8 |
| RCP-05 service, shared or admin account | 3 |
| RCP-06 terminated identity still holding access | 2 |
| RCP-07 overloaded reviewer | 1 (161 items) |
| Total defects | 27 (2 Critical, 13 High, 3 Medium, 9 Low) |
| Readiness score | 45.75, Not ready |

The demo inputs and the exported results are committed under [`samples/`](./samples), so you can inspect them without running anything:

- `samples/input/certification-extract.csv` (UTF-8 with BOM)
- `samples/input/identity-list.csv`
- `samples/input/hr-snapshot.csv` (semicolon delimited)
- `samples/output/preflight-defects.csv`
- `samples/output/certification-extract-cleaned.csv`
- `samples/output/preflight-summary.md`

## Files

- `index.html`: CSP and page shell.
- `src/App.tsx`: tool layout and state.
- `src/shell/`: shared zero-upload tool shell, copied verbatim from `iam-three-way-access-reconciler`.
- `src/rules/preflight.ts`: checks RCP-01 to RCP-07 and the cleaned extract.
- `src/rules/score.ts`: readiness score and bands.
- `src/rules/exports.ts`: defects CSV and Markdown summary builders.
- `src/data/`: column definitions and the demo CSVs.
- `scripts/`: regenerate the demo data and sample outputs (`npm run samples`).

## Local Development

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

### Testing & Production Build

```bash
# Run the Vitest unit test suite
npm test

# Type-check with TypeScript (strict mode) and build the production bundle
npm run build

# Preview the built static site locally
npm run preview

# Regenerate the demo data and sample outputs
npm run samples
```

## Deployment

`vite.config.ts` uses a relative base path (`base: './'`), so the built `dist/` bundle works when dropped under `rhysj.wales/tools/recert-preflight/`.

## Ideas for later

- Flag reviewers who are also the identity being reviewed (self-certification).
- Compare two campaign extracts to show which defects were fixed between runs.
