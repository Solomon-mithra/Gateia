# Gateia engineering report

The static report includes a checked-in dataset. Viewing or building it requires no benchmark runner, account, cloud resources or inference server.

## Local preview

Use Node 24 and npm from the repository root.

```sh
npm ci
npm run dev -w @gateia/report -- --host 127.0.0.1 --port 4321
```

Open [the report](http://127.0.0.1:4321/). Use `npm run dev -w @gateia/report -- stop` to stop the background server.

## Verify

```sh
npm test
npm run check -w @gateia/report
npm run build -w @gateia/report
npm run test:browser -w @gateia/report
```

The last command uses an installed Chrome and the running local site. Set `REPORT_URL` to check a different preview or the live site. It tests the rendered scores against the snapshot, exercises the controls, verifies downloads and opens every report page at five widths. The production output is `packages/report/dist`.

## Public URLs and sharing

The Astro site setting uses `https://gateia.co` for the canonical URLs, sitemap, structured data and sharing previews. Serve the contents of `packages/report/dist` at the host root. Filtered views share the canonical benchmark URL. Every indexable page has a distinct title and description and uses the 1200 × 630 [preview image](public/gateia-benchmarks.jpg).

The page and web manifest request the same blue as the score bars. Browser support for coloring the toolbar varies. The browser test checks that these colors stay aligned.

## Production

The Vercel project `gateia-website` builds [Solomon-mithra/Gateia](https://github.com/Solomon-mithra/Gateia) from the repository root on Node 24. Push to `main` to update [gateia.co](https://gateia.co/). Each successful production build replaces the previous report. No manual upload is needed.

The root [vercel.json](../../vercel.json) selects the report workspace and disables automatic Git deployments for other branches. The project's Ignored Build Step also skips branches other than `main`, including older branches without this file.

After Vercel marks the deployment ready, match its source commit to GitHub and check the live report from the repository root.

```sh
REPORT_URL=https://gateia.co/ npm run test:browser -w @gateia/report
```

## Refresh the evidence

Use Python 3 and a complete copy of the benchmark's graded results. The importer reads the sibling `engineer-bench/results` directory by default. Supply an absolute path after `--` to read a different cohort.

```sh
npm run snapshot -w @gateia/report
git diff --stat -- packages/report/src/snapshot.json
```

The import **replaces the snapshot**. Use the full cohort for this comparison. Keep previous models in that directory when adding a model. Review the diff before committing. Update names and provider marks in `src/report.ts` and recheck the worked SQL and export examples if the cohort changes.

- The importer reads `summary.json`, `scores.csv`, raw answers, individual grades, `assessments.json` and `comparison.json`. It checks task identity, protocol, aggregate counts and judgment fingerprints. It never runs submitted code.
- Completed runs contain 23 execution tasks, 26 decisions and 11 design memos. The review score reuses the four security repairs. Pending judgments have no score. Diagnostics, partial runs and pilots stay out.
- Each build emits `gateia.csv` with one row per attempt and `results.json` with all prompts, responses, assessments, model tags and manifest digests. The site exposes those contents to every reader. Review the dataset before publishing.
- Model and benchmark pages are generated from the snapshot at build time. A subsequent model run cannot silently change a published build.

## Visual sources

The overview and About use [Satellite dishes in snowy mountain landscape by Mickey O'neil](https://unsplash.com/photos/6vKyAlLcpsY) under the [Unsplash License](https://unsplash.com/license). About carries the photo credit. Provider icons identify [NVIDIA](https://www.nvidia.com/), [PrismML](https://prismml.com/), [Liquid AI](https://www.liquid.ai/) and [Qwen](https://qwen.ai/), including Qwen-based derivatives. Trademarks belong to their owners. Bricolage Grotesque and Geist are served locally through Fontsource. Interface icons come from Lucide.
