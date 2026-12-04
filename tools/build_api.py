#!/usr/bin/env python3
"""Build the static developer API in /api from data/. Run after tools/snapshot.py.
Outputs (all JSON, CORS open on GitHub Pages):
  api/index.json            catalog of endpoints and stamps
  api/models.json           every model with endpoint count, providers and price spread
  api/providers.json        every provider with endpoints, models served and sole-provider models
  api/briefing.json         copy of data/briefing.json
  api/snapshot-latest.json  copy of data/snapshot.json (full catalog with endpoints)
  api/trends.json           time series: model count, endpoints, live providers, median prices
  api/hardware.json         GPU price catalog and daily medians (Compute Price Desk log)
  data/trends.json          same as api/trends.json (the site reads data/)
Nothing is estimated. Missing history stays missing."""
import json, os, statistics, shutil
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
D = lambda *p: os.path.join(ROOT, 'data', *p)
A = lambda *p: os.path.join(ROOT, 'api', *p)
os.makedirs(A(), exist_ok=True)
snap = json.load(open(D('snapshot.json')))
M = lambda x: None if x is None else round(x * 1e6, 6)

def spread(eps, key):
    v = sorted(e[key] for e in eps if e.get(key) is not None and e[key] > 0)
    if len(v) < 2: return None
    return {'min': M(v[0]), 'max': M(v[-1]), 'ratio': round(v[-1] / v[0], 3), 'n': len(v)}

models = []
for m in snap['models']:
    eps = snap['endpoints'].get(m['id'])
    models.append({'id': m['id'], 'name': m['name'], 'author': m['author'], 'created': m['created'], 'open_weight': m['ow'],
                   'context_length': m['ctx'], 'input_modalities': m['in'], 'output_modalities': m['out'],
                   'prompt_usd_per_m': M(m['p']), 'completion_usd_per_m': M(m['c']), 'cache_read_usd_per_m': M(m['cr']),
                   'endpoints': None if eps is None else len(eps), 'providers': None if eps is None else sorted({e['prov'] for e in eps}),
                   'prompt_spread': spread(eps or [], 'p'), 'completion_spread': spread(eps or [], 'c'),
                   'url': 'https://openrouter.ai/' + m['id']})
prov = {}
for m in snap['models']:
    eps = snap['endpoints'].get(m['id']) or []
    names = {e['prov'] for e in eps}
    for e in eps:
        r = prov.setdefault(e['prov'], {'name': e['prov'], 'endpoints': 0, 'models': set(), 'sole': set(), 'uptime_1d': []})
        r['endpoints'] += 1; r['models'].add(m['id'])
        if len(names) == 1: r['sole'].add(m['id'])
        if e.get('u1d') is not None: r['uptime_1d'].append(e['u1d'])
meta = {p['name']: p for p in snap['providers']}
providers = []
for n, r in sorted(prov.items(), key=lambda kv: -kv[1]['endpoints']):
    mp = meta.get(n, {})
    providers.append({'name': n, 'slug': mp.get('slug'), 'headquarters': mp.get('hq'), 'datacenters': mp.get('dc', []), 'endpoints': r['endpoints'],
                      'models_served': len(r['models']), 'sole_provider_models': sorted(r['sole']),
                      'median_uptime_1d': round(statistics.median(r['uptime_1d']), 2) if r['uptime_1d'] else None})
listed_only = [{'name': p['name'], 'slug': p['slug'], 'headquarters': p['hq'], 'datacenters': p['dc']} for p in snap['providers'] if p['name'] not in prov]

def med(vals):
    v = [x for x in vals if x is not None and x > 0]
    return round(statistics.median(v) * 1e6, 4) if v else None
series = []
log = json.load(open(D('openrouter-daily-log.json')))
for r in log['rows']:
    series.append({'date': r['date'], 'stamp': r['retrieved'], 'source': 'compute-price-desk-log', 'models': r.get('models'), 'free_models': r.get('free_models'),
                   'median_prompt': r.get('median_prompt'), 'median_completion': r.get('median_completion'), 'endpoints': None, 'live_providers': None})
idx = json.load(open(D('history', 'index.json')))['files']
for f in idx:
    h = json.load(open(D('history', f)))['models']
    eps = [x['prov'] for x in h.values() if x['prov'] is not None]
    series.append({'date': f[:10], 'stamp': json.load(open(D('history', f)))['stamp'], 'source': 'route-atlas-snapshot', 'models': len(h),
                   'free_models': sum(1 for x in h.values() if (x['c'] or 0) == 0),
                   'median_prompt': med([x['p'] for x in h.values()]), 'median_completion': med([x['c'] for x in h.values()]),
                   'endpoints': None, 'live_providers': len({p for l in eps for p in l}), 'model_provider_pairs': sum(len(l) for l in eps)})
trends = {'note': 'Model counts and median list prices from two sources. GAP where no pull exists. Endpoint counts per snapshot are in snapshot files; history keeps providers per model.',
          'sources': {'compute-price-desk-log': log['source'], 'route-atlas-snapshot': 'tools/snapshot.py pulls of https://openrouter.ai/api/v1'}, 'series': series}
for p in (D('trends.json'), A('trends.json')): json.dump(trends, open(p, 'w'), separators=(',', ':'))
json.dump({'pulled_at': snap['pulled_at'], 'count': len(models), 'models': models}, open(A('models.json'), 'w'), separators=(',', ':'))
json.dump({'pulled_at': snap['pulled_at'], 'count': len(providers), 'providers': providers, 'listed_without_endpoints': listed_only}, open(A('providers.json'), 'w'), separators=(',', ':'))
shutil.copy(D('briefing.json'), A('briefing.json')); shutil.copy(D('snapshot.json'), A('snapshot-latest.json')); shutil.copy(D('hardware.json'), A('hardware.json'))
json.dump({'name': 'route.davidtphung.com static API', 'pulled_at': snap['pulled_at'], 'base': 'https://route.davidtphung.com/api/',
           'endpoints': {k: '/api/' + k + '.json' for k in ('models', 'providers', 'briefing', 'snapshot-latest', 'trends', 'hardware')},
           'upstream': 'https://openrouter.ai/docs/api-reference/overview', 'license': 'Data derived from OpenRouter public API. Check OpenRouter terms before reuse.'},
          open(A('index.json'), 'w'), indent=1)
print('models', len(models), 'providers', len(providers), 'listed only', len(listed_only), 'series', len(series))
