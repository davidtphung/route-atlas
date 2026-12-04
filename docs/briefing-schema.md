# data/briefing.json schema (v1)

A daily routine owned by David T Phung's agent writes `data/briefing.json`. The site renders it in **Market** (news feed, drops, pricing moves, hardware) and in the **What's next** panel. The file is read as is. Nothing is computed from it except sorting by date.

## Rules for the writer

- Every `signals[]` item is a sourced fact. It needs a working `source_url` from the original publisher when one exists. Rendered with a **SIGNAL** tag.
- Every `predictions[]` item is speculation. It needs a `confidence`, a `horizon` and at least one source. Rendered with a **PREDICTION** tag and its confidence.
- Never invent a number. If a value is unknown, use `null` (rendered as GAP).
- No em or en dashes in any string. Dates are `YYYY-MM-DD` (publisher date). Times are ISO 8601 UTC with `Z`.
- Keep the file under 200 KB. Keep the newest 40 signals.
- Write atomically (write a temp file, then rename) and validate JSON before committing.

## Top level

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `schema` | integer | yes | `1` |
| `date` | string `YYYY-MM-DD` | yes | Briefing date, America/Los_Angeles |
| `generated_at` | string ISO UTC | yes | When the routine wrote the file |
| `generated_by` | string | no | Routine name or note |
| `signals` | array of Signal | yes | May be empty |
| `predictions` | array of Prediction | yes | May be empty |
| `drops` | array of Drop | yes | New model releases |
| `pricing_moves` | array of PricingMove | yes | Price changes worth noting |
| `hardware` | array of Hardware | yes | Accelerator and system news |

## Signal

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `title` | string | yes | Under 100 characters |
| `summary` | string | yes | One to three sentences, facts only |
| `source_url` | string URL | yes | Primary source preferred |
| `source_name` | string | yes | Publisher |
| `date` | string `YYYY-MM-DD` | yes | Publisher date |
| `category` | enum | yes | `model`, `provider`, `market`, `pricing`, `hardware`, `policy` |

## Prediction

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `claim` | string | yes | Falsifiable statement |
| `rationale` | string | yes | Why, citing the evidence |
| `confidence` | enum | yes | `low`, `med`, `high` |
| `horizon` | string | yes | For example `14 days`, `next 30 days`, `6 months` |
| `sources` | array of URL | yes | At least one |

## Drop

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `name` | string | yes | |
| `author` | string | yes | Lab or org |
| `date` | string `YYYY-MM-DD` | yes | Release date |
| `open_weight` | boolean or string | yes | `true`, `false`, or a short status such as `announced, weights pending` |
| `source_url` | string URL | yes | |
| `openrouter_id` | string or null | yes | `null` when not on OpenRouter yet (the site flags these as listing gaps) |

## PricingMove

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `model` | string | yes | OpenRouter id or model name |
| `field` | string | yes | `prompt`, `completion`, `cache_read`, or `launch price` |
| `from_usd_per_m` | number or null | yes | USD per million tokens |
| `to_usd_per_m` | number or null | yes | USD per million tokens |
| `window` | string | yes | Dates or snapshot stamps compared |
| `source_url` | string URL | yes | |
| `note` | string | no | |

## Hardware

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `name` | string | yes | Chip or system |
| `vendor` | string | yes | |
| `kind` | string | yes | GPU, TPU, LPU, RDU, wafer scale, decode chip |
| `status` | string | yes | announced, preview, generally available, in production |
| `date` | string `YYYY-MM-DD` | yes | |
| `source_url` | string URL | yes | |

## Minimal example

```json
{
  "schema": 1,
  "date": "2026-12-04",
  "generated_at": "2026-12-04T15:00:00Z",
  "signals": [{"title": "...", "summary": "...", "source_url": "https://...", "source_name": "...", "date": "2026-12-04", "category": "model"}],
  "predictions": [{"claim": "...", "rationale": "...", "confidence": "med", "horizon": "30 days", "sources": ["https://..."]}],
  "drops": [], "pricing_moves": [], "hardware": []
}
```
