# Small Models Benchmark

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

The Astro site setting uses `https://smallmodelsbenchmark.com` for the canonical URLs, sitemap, structured data and sharing previews. Serve the contents of `packages/report/dist` at the host root. Filtered views share the canonical benchmark URL. Every indexable page has a distinct title and description and uses the 1200 × 630 [preview image](public/benchmark-preview.jpg).

The page and web manifest request the same blue as the score bars. Browser support for coloring the toolbar varies. The browser test checks that these colors stay aligned.

## Production

[Small Models Benchmark](https://smallmodelsbenchmark.com/) runs on Cloudflare Workers Static Assets. The [Wrangler configuration](wrangler.jsonc) deploys only the compiled site to the apex and www hostnames. The old Vercel project returns permanent redirects for existing links. Keep model paths and query parameters stable. The old CSV URL redirects to `/results.csv`.

Use Node 24 and a Wrangler login for the Cloudflare account that owns the domain. From the repository root, release a clean checkout of the desired main commit with the following commands. The publisher below handles these steps automatically for benchmark runs.

```sh
npm ci
npm test -w @gateia/report
npm run check -w @gateia/report
npm run deploy -w @gateia/report
REPORT_URL=https://smallmodelsbenchmark.com/ npm run test:browser -w @gateia/report
```

Regenerate the sharing image with `npm run share -w @gateia/report` using local Chrome when the name or artwork changes.

## Refresh the evidence

The Mac benchmark controller calls `packages/report/scripts/publish.py` automatically at the end of `python3 evaluate.py finish ID`. It waits until Windows and the Mac agree on the results. Only run this workflow with public benchmark evidence. The website publishes prompts, responses, assessment notes and model tags. Local paths, environment logs, private caches and weights stay out of the snapshot.

The publisher fetches `origin/main`, merges the evidence in a temporary Git worktree, runs the report tests and production build, then pushes only the snapshot change to `main`. After checking that the commit is still at the tip of main, it deploys the tested static files to Cloudflare and checks the live dataset and model pages for up to five minutes. The Mac needs Python 3.11+, Node 24, npm, Git push access and a signed-in Wrangler session.

Each package tag has one public row and a stable URL. A newer run of that tag updates its row. The full history stays in the benchmark ledger. New tags get labels automatically. Add optional display names and icons in `src/report.ts`.

Retry a failed publication with the same finish command. If the hosts already agree, the publish step alone can be retried from the repository root. An identical import redeploys the verified site without creating another commit.

```sh
python3 -B packages/report/scripts/publish.py ../engineer-bench/runs/ID
```

For a local preview, supply the directory of one complete, judged v2 trial with thinking enabled where supported.

```sh
npm run snapshot -w @gateia/report -- /absolute/path/to/engineer-bench/runs/ID
git diff --stat -- packages/report/src/snapshot.json
```

- The importer reads `summary.json`, `scores.csv`, raw answers, individual grades, `assessments.json` and `comparison.json`. It checks task identity, protocol, aggregate counts and judgment fingerprints. It never runs submitted code.
- Only edit-test-v2 runs are eligible. All 60 tasks use the file editor and public checks, with up to three edits per session. Decisions and design offer format feedback only. Only the final submission is scored. Export the edit count and loop type. Keep the full edit logs and loop receipts in the local trial folder. Completed runs contain 23 execution tasks, 26 decisions and 11 design memos. The review score reuses the four security repairs. All 15 judgments must be complete. Diagnostics, partial runs and pilots stay out.
- Each build emits `results.csv` with one row per attempt and `results.json` with all prompts, responses, assessments, model tags and manifest digests. The site exposes those contents to every reader. Review the dataset before publishing.
- Model and benchmark pages are generated from the snapshot at build time. A subsequent model run cannot silently change a published build.

## Visual sources

The overview and About use [Satellite dishes in snowy mountain landscape by Mickey O'neil](https://unsplash.com/photos/6vKyAlLcpsY) under the [Unsplash License](https://unsplash.com/license). About carries the photo credit. Provider icons identify [NVIDIA](https://www.nvidia.com/), [PrismML](https://prismml.com/), [Liquid AI](https://www.liquid.ai/), [inclusionAI](https://huggingface.co/inclusionAI) and [Qwen](https://qwen.ai/), including Qwen-based derivatives. Trademarks belong to their owners. Bricolage Grotesque and Geist are served locally through Fontsource. Interface icons come from Lucide.
