#!/usr/bin/env python3
"""Snapshot every OpenRouter model, endpoint and provider (public API, no key) plus the public rankings data.
Stdlib only so it runs on a stock GitHub Actions runner.
Writes:
  data/snapshot.json              full compact catalog (the site falls back to this when the live API is unreachable)
  data/usage.json                 rankings data (weekly tokens per model, top apps, task spend), not CORS readable in a browser
  data/history/<UTC date>.json    slim per-model record used for the 'what changed' diff
  data/history/index.json         list of history files, oldest first
Nothing is estimated. Failed pulls stay null and are listed in errors."""
import json, os, sys, time, datetime, concurrent.futures as cf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import orcrawl as oc

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
API = oc.API

def num(x):
    try:
        v = float(x); return v if v == v else None
    except (TypeError, ValueError): return None

def nodash(t): return __import__('re').sub(r'\s*[\u2014\u2013]\s*', ', ', t)

def slim_model(m):
    a = m.get('architecture') or {}; pr = m.get('pricing') or {}; sp = m.get('supported_parameters') or []
    return {'id': m['id'], 'slug': m.get('canonical_slug'), 'name': m.get('name'), 'author': m['id'].split('/')[0].lstrip('~'),
            'created': m.get('created'), 'ow': bool(m.get('is_open_weight')), 'hf': m.get('hugging_face_id') or None,
            'ctx': m.get('context_length'), 'in': a.get('input_modalities') or [], 'out': a.get('output_modalities') or [],
            'p': num(pr.get('prompt')), 'c': num(pr.get('completion')), 'cr': num(pr.get('input_cache_read')),
            'tools': 'tools' in sp, 'reason': 'reasoning' in sp, 'exp': m.get('expiration_date'),
            'desc': nodash(m.get('description') or '')[:260]}

def slim_ep(e):
    pr = e.get('pricing') or {}; sp = e.get('supported_parameters') or []
    return {'prov': e.get('provider_name'), 'tag': e.get('tag'), 'p': num(pr.get('prompt')), 'c': num(pr.get('completion')),
            'cr': num(pr.get('input_cache_read')), 'u1d': e.get('uptime_last_1d'), 'u30': e.get('uptime_last_30m'),
            'lat': e.get('latency_last_30m'), 'thr': e.get('throughput_last_30m'), 'q': e.get('quantization'),
            'ctx': e.get('context_length'), 'tools': 'tools' in sp, 'st': e.get('status')}

def history_record(stamp, models, endpoints):
    out = {}
    for m in models:
        eps = endpoints.get(m['id'])
        out[m['id']] = {'n': m['name'], 'cr': m['created'], 'p': m['p'], 'c': m['c'],
                        'prov': sorted({e['prov'] for e in eps}) if eps is not None else None}
    return {'stamp': stamp, 'models': out}

def main():
    errors = []; t0 = time.time(); now = datetime.datetime.now(datetime.timezone.utc)
    raw = oc.get_json(API + '/models')['data']
    models = [slim_model(m) for m in raw]
    providers = [{'name': p['name'], 'slug': p['slug'], 'hq': p.get('headquarters'), 'dc': p.get('datacenters') or []}
                 for p in oc.get_json(API + '/providers')['data']]
    endpoints = {}
    def pull(mid):
        try: return mid, [slim_ep(e) for e in oc.get_json(API + '/models/' + mid + '/endpoints')['data'].get('endpoints') or []]
        except Exception as e: errors.append('endpoints %s: %s' % (mid, e)); return mid, None
    with cf.ThreadPoolExecutor(12) as ex:
        for mid, eps in ex.map(pull, [m['id'] for m in models]): endpoints[mid] = eps
    iso = now.strftime('%Y-%m-%dT%H:%M:%SZ')
    snap = {'schema': 1, 'pulled_at': iso, 'source': API, 'models': models, 'providers': providers, 'endpoints': endpoints, 'errors': errors}
    json.dump(snap, open(os.path.join(ROOT, 'data/snapshot.json'), 'w'), separators=(',', ':'))
    # rankings (server side only)
    uerr = []
    try:
        usage = oc.parse_rankings(oc.get('https://openrouter.ai/rankings'), uerr)
    except Exception as e: usage = {}; uerr.append('rankings fetch: %s' % e)
    json.dump({'fetched_at': iso, 'source': 'https://openrouter.ai/rankings', 'usage': usage, 'errors': uerr},
              open(os.path.join(ROOT, 'data/usage.json'), 'w'), separators=(',', ':'))
    hdir = os.path.join(ROOT, 'data/history'); os.makedirs(hdir, exist_ok=True)
    name = now.strftime('%Y-%m-%dT%H%MZ') + '.json'
    json.dump(history_record(iso, models, endpoints), open(os.path.join(hdir, name), 'w'), separators=(',', ':'))
    files = sorted(f for f in os.listdir(hdir) if f[:4].isdigit())
    for old in files[:-90]: os.remove(os.path.join(hdir, old))  # keep the newest 90 snapshots
    files = files[-90:]
    json.dump({'files': files}, open(os.path.join(hdir, 'index.json'), 'w'))
    print('models', len(models), 'providers', len(providers), 'endpoints', sum(len(v or []) for v in endpoints.values()),
          'errors', len(errors), 'usage errors', uerr, 'secs', round(time.time() - t0, 1))

if __name__ == '__main__': main()
