# Gateia benchmark report

Local branch `feature/engineering-benchmarks` from `main` at b8a97b7. Each numbered item has one commit.

## Goal and PRD

A developer deciding which small model to run on a 6 GB laptop can compare every completed package, distinguish executable work from decision and design scores, inspect individual attempts, and download the evidence. The home page explains the goal before showing three comparisons. Dedicated pages explain each benchmark, the common protocol and the project.

## Decisions

- Add a static site in the existing npm workspace. Preserve the library, examples and history. Local work only. Leave hosting and domain configuration untouched.
- Freeze completed runs for comparable results. Keep partial runs, pilot data and budget diagnostics outside the comparison. Report overlapping repair review separately. No composite score.
- Serve the evidence locally with a repeatable import and no inference or API dependency. Keep the benchmark process in the sibling directory untouched.

## Delegation and acceptance

An independent worker checks source evidence. The maintainer verifies the numbers, builds the UI and checks desktop, tablet and phone layouts. Acceptance requires 60 unique attempts per model, agreement with the source, honest denominators, working navigation and controls, a successful production build and local preview.

## Phase 0 · Plan
- [x] **0.1** Define scope, decisions and checks. (ed26338)

## Phase 1 · Foundation
- [x] **1.1** Generate an npm workspace for the report and confirm a static build. (22ad04a)
- [x] **1.2** Import a validated, portable snapshot with per-task evidence. (7785cdb)

## Phase 2 · Report
- [x] **2.1** Build the branded overview, interactive comparisons and model table. (fb6a79b)
- [x] **2.2** Add benchmark detail, evidence browsing, methodology and project pages. (f1f99e2)

## Phase 3 · Verification
- [x] **3.1** Check data, responsive layouts, navigation, downloads and interactions. Record reproducible checks and refresh instructions. (6d856cd)
- [x] **3.2** Refresh newly completed runs and keep pending scores distinct from zero. (38c2888)
- [x] **3.3** Improve readable chart spacing, mobile sorting and comparison notes after screenshot review. (e6b6990)
- [x] **3.4** Resolve the build dependency conflict with the older library test runner and verify a clean install. (63e1862)

## Rounds

| Round | Evidence | Outcome |
| --- | --- | --- |
| 1 | Five completed runs. Desktop, tablet and mobile screenshots. | Validated 300 attempts. Relaxed headline tracking and aligned mobile units. |
| 2 | Six completed runs. Individual prompts, grades and judgments. | Added the Qwopus assessments and sampled peak. Enabled mobile sorting and linked task filters. |
| 3 | Clean Node 24 install, type check, production build and real Chrome at 320, 390, 768, 1024 and 1440 px. | 20 library tests and 7 report tests passed. Checked all 12 pages, all three charts, 360 CSV records, JSON contents and navigation. |

The overview passed automated layout checks. Three visual warnings reflect the single chart enclosure, use of one panoramic photograph and absence of video. Keeping the charts visible takes priority over more imagery.

## Before publication

Check the intended hosting project and domain. The report is static. Its npm audit still lists five findings in the Astro and SVG tooling chain (two high, three moderate). The suggested forced downgrade changes the framework major version. Recheck upstream fixes before publication and keep the development server local.

## Phase 4 · GitHub release

The release keeps the reviewed six-model snapshot and existing scoring. Use the Gateia homepage domain for canonical URLs. Publish the individual commits to main and leave hosting and DNS settings alone.

- [x] **4.1** Set the browser theme and provide square browser and home screen icons. (3e81dc9)
- [x] **4.2** Add unique search descriptions, canonical URLs, crawl discovery and structured data. (dd728c4)
- [x] **4.3** Add a branded link preview and social metadata. (b2dfbbf)
- [x] **4.4** Verify production pages, metadata, mobile navigation, data integrity and downloads. (fb1bdc0)

The production build passed the 27 workspace tests and browser checks at five widths. The sitemap lists all 12 report pages and excludes the custom error page. The CSV and JSON files match the previous build byte for byte. The report workspace audit still lists the five SVG build dependency findings recorded above.
