# Route Atlas

Live at https://route.davidtphung.com. A market atlas of every model on OpenRouter, the providers that serve them, and the compute market underneath. Built by David T Phung for OpenRouter's Scaled Partner Development Manager, Provider Acceleration role.

## What is live and what is a snapshot

| Section | Source | Freshness |
|---|---|---|
| Today, Models, Drops, Providers, Activity map, Market pricing | OpenRouter public API (`/models`, `/providers`, `/models/{id}/endpoints`) fetched in the browser | Live on every visit; falls back to `data/snapshot.json` |
| Usage and rankings | openrouter.ai/rankings, parsed server side | Daily crawl |
| What changed | Diff of two snapshots in `data/history/` | Daily crawl |
| Trends | `data/openrouter-daily-log.json` (Oct 12 to Nov 18) plus snapshots. Missing days are shown as GAP | Daily crawl |
| Open source | Hugging Face trending (live in browser) plus `data/hf-trending.json` | Live with fallback |
| Compute markets | `data/hardware.json`, built from the Compute Price Desk log | Snapshot (Oct 12 to Nov 18) |
| Markets are betting | Polymarket, Kalshi, Manifold public APIs (`tools/markets.py`) | Daily crawl |
| Capex | SEC EDGAR XBRL company facts (`tools/capex.py`) | Daily crawl |
| Data centers, sovereign map | `data/datacenters.json`, `data/sovereign.json` from a curated, sourced deal set | Snapshot |
| News, signals, predictions | `data/briefing.json`, schema in `docs/briefing-schema.md` | Hand and agent curated |

Rules: no invented numbers. Unknowns show as GAP. Illustrative logic shows as EXAMPLE DATA.

## Static API

All files are plain JSON served by GitHub Pages: `/api/index.json` lists them.

```
curl -s https://route.davidtphung.com/api/models.json | head -c 400
```

## Run locally

```
python3 -m http.server 8000
python3 tools/snapshot.py && python3 tools/markets.py && python3 tools/capex.py && python3 tools/build_api.py
python3 tools/a11y.py http://127.0.0.1:8000/ axe.min.js
```

No build step and no dependencies beyond Python 3 standard library. Tests use Playwright and axe-core.

Built by David T Phung.
