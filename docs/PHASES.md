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
- [ ] **3.1** Check data, responsive layouts, navigation, downloads and interactions. Record reproducible checks and refresh instructions.

- [x] **3.2** Refresh newly completed runs and keep pending scores distinct from zero. (38c2888)
- [x] **3.3** Improve readable chart spacing, mobile sorting and comparison notes after screenshot review. (e6b6990)

- [ ] **3.4** Resolve the build dependency conflict with the older library test runner and verify a clean install.

## Rounds

Record measurements and fixes as verification proceeds.
