#!/usr/bin/env python3
"""Build data/hardware.json from David's Compute Price Desk GPU price log (gpu_prices_log.csv + latest.json).
Usage: python3 tools/hardware.py /path/to/gpu-price-log
Prices are USD per GPU hour. 'median' is the median of each provider's lowest on-demand config (getdeploying.com),
the same method as the log. Aggregator and index rows are excluded from the daily medians. Nothing is filled in."""
import csv, json, os, sys, statistics, collections
src = sys.argv[1]; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
L = json.load(open(os.path.join(src, 'latest.json')))
rows = list(csv.DictReader(open(os.path.join(src, 'gpu_prices_log.csv'))))
by = collections.defaultdict(lambda: collections.defaultdict(list))
for r in rows:
    if r['source_type'] != 'provider list via getdeploying': continue
    try: by[r['chip']][r['date']].append(float(r['price_usd_per_gpu_hr']))
    except ValueError: pass
series = {c: [[d, round(statistics.median(v), 3), len(v)] for d, v in sorted(ds.items())] for c, ds in by.items()}
cat = [{k: c.get(k) for k in ('chip', 'vendor', 'section', 'arch', 'memory', 'mem_gb', 'n_providers', 'low', 'median', 'high', 'instock_share', 'source_url', 'usd_per_gb_hbm_hr')} for c in L['catalog']]
out = {'log_rows': len(rows), 'chips_in_log': len({r['chip'] for r in rows}), 'first_date': min(r['date'] for r in rows), 'last_date': max(r['date'] for r in rows),
       'retrieved_at': L['retrieved_at'], 'method': L['method'], 'catalog': cat, 'series': series,
       'indices': L.get('indices', []), 'source': 'David T Phung, Compute Price Desk GPU price log (getdeploying.com provider lists, Ornn and Silicon Data indices)'}
json.dump(out, open(os.path.join(ROOT, 'data/hardware.json'), 'w'), separators=(',', ':'))
print(out['log_rows'], out['chips_in_log'], out['first_date'], out['last_date'], len(series))
