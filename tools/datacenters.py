#!/usr/bin/env python3
"""Data center capacity, compute deals and the sovereign vs commercial / open vs closed map.
Inputs: David T Phung's NLT143 Compute Labs dataset (compute_deals.csv, sources.csv; every row carries its own source and a
CLAIM / LIVE / DERIVED / GAP tag) and data/snapshot.json (OpenRouter catalog).
Usage: python3 tools/datacenters.py /path/to/compute-labs-expanded
Writes data/datacenters.json, data/sovereign.json and the same files in api/.
Sovereign classification is this site's call and is explained per org in SOVEREIGN below. Author countries are curated; unknown = GAP."""
import csv, json, os, sys, collections
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); src = sys.argv[1]
DS = 'NLT143 Compute Labs dataset by David T Phung (compute_deals.csv and sources.csv, pulled 2026-10-15; row sources linked)'
deals = list(csv.DictReader(open(os.path.join(src, 'compute_deals.csv'))))
srcs = list(csv.DictReader(open(os.path.join(src, 'sources.csv'))))
f = lambda x: float(x) if x not in ('', None) else None
# State-backed entities and state programs. Basis is stated for each.
SOVEREIGN = {
  'humain': ('SA', 'Owned by Saudi Arabia Public Investment Fund'),
  'aramco-digital': ('SA', 'Subsidiary of state-owned Saudi Aramco'),
  'g42': ('AE', 'Abu Dhabi state-linked (Mubadala, ADQ backed); Stargate UAE partner'),
  'mgx': ('AE', 'Abu Dhabi state investment vehicle (Mubadala, G42 founders)'),
  'eurohpc': ('EU', 'EU joint undertaking for public supercomputing (AI Factories)'),
  'campus-ai': ('FR', 'France campus with Bpifrance (state bank) and MGX'),
  'deutsche-telekom': ('DE', 'Industrial AI Cloud framed as German sovereign AI; German state is the largest shareholder'),
}
COUNTRY = {'openai': 'US', 'google': 'US', 'qwen': 'CN', 'anthropic': 'US', 'z-ai': 'CN', 'mistralai': 'FR', 'deepseek': 'CN', 'meta': 'US', 'meta-llama': 'US',
           'nvidia': 'US', 'x-ai': 'US', 'moonshotai': 'CN', 'tencent': 'CN', 'minimax': 'CN', 'amazon': 'US', 'inclusionai': 'CN', 'thinkingmachines': 'US',
           'cohere': 'CA', 'perplexity': 'US', 'xiaomi': 'CN', 'sakana': 'JP', 'upstage': 'KR', 'liquid': 'US', 'bytedance-seed': 'CN', 'bytedance': 'CN',
           'stepfun': 'CN', 'baidu': 'CN', 'rekaai': 'US', 'kt': 'KR', 'reflection': 'US', 'ibm-granite': 'US', 'writer': 'US', 'microsoft': 'US', 'nousresearch': 'US', 'motif-technologies': 'KR'}
# deals
out_deals = []
for d in deals:
    sov = [o for o in (d['buyer_org_id'], d['seller_org_id']) if o in SOVEREIGN]
    out_deals.append({'id': d['id'], 'date': d['date'], 'buyer': d['buyer_org_id'], 'seller': d['seller_org_id'], 'type': d['deal_type'],
                      'capacity_mw': f(d['capacity_mw']), 'accelerators': f(d['accelerators']), 'value_usd_bn': f(d['stated_value_usd_bn']),
                      'tag': d['tag'], 'sovereign': bool(sov), 'sovereign_party': sov[0] if sov else None,
                      'country': SOVEREIGN[sov[0]][0] if sov else None, 'source_url': d['source_url'], 'note': d['note']})
players = collections.defaultdict(dict)
for r in srcs:
    if r['metric'] in ('active GW', 'contracted GW', 'GPUs', 'backlog / RPO'):
        players[r['player']][r['metric']] = {'value': f(r['value']), 'unit': r['unit'], 'tag': r['tag'], 'note': r['note']}
by_year = collections.defaultdict(lambda: {'mw': 0.0, 'deals': 0, 'sovereign_mw': 0.0})
for d in out_deals:
    if d['capacity_mw']:
        y = d['date'][:4]; by_year[y]['mw'] += d['capacity_mw']; by_year[y]['deals'] += 1
        if d['sovereign']: by_year[y]['sovereign_mw'] += d['capacity_mw']
dc = {'source': DS, 'note': 'Capacity is announced or contracted in deals, not energized capacity, unless a player row says active GW. Headline maximums are CLAIM. Deals can overlap.',
      'players': [{'player': p, **{k.replace(' / ', '_').replace(' ', '_').lower(): v for k, v in m.items()}} for p, m in players.items()],
      'announced_mw_by_year': {y: {**v, 'mw': round(v['mw'], 1), 'sovereign_mw': round(v['sovereign_mw'], 1)} for y, v in sorted(by_year.items())},
      'deals': sorted(out_deals, key=lambda d: d['date'], reverse=True)}
# open vs closed by author, and lab placement on the 2x2
snap = json.load(open(os.path.join(ROOT, 'data/snapshot.json')))
auth = collections.defaultdict(lambda: {'open': 0, 'closed': 0, 'open_endpoints': 0, 'closed_endpoints': 0})
for m in snap['models']:
    a = auth[m['author']]; n = len(snap['endpoints'].get(m['id']) or [])
    if m['ow']: a['open'] += 1; a['open_endpoints'] += n
    else: a['closed'] += 1; a['closed_endpoints'] += n
authors = [{'author': k, 'country': COUNTRY.get(k), **v} for k, v in sorted(auth.items(), key=lambda kv: -(kv[1]['open'] + kv[1]['closed']))]
by_country = collections.defaultdict(lambda: {'open': 0, 'closed': 0, 'open_endpoints': 0, 'closed_endpoints': 0, 'authors': 0})
for a in authors:
    c = by_country[a['country'] or 'GAP']; c['authors'] += 1
    for k in ('open', 'closed', 'open_endpoints', 'closed_endpoints'): c[k] += a[k]
LAB = {'openai': 'openai', 'anthropic': 'anthropic', 'mistral': 'mistralai', 'meta': 'meta', 'xai': 'x-ai', 'cohere': 'cohere', 'moonshot': 'moonshotai',
       'bytedance': 'bytedance-seed', 'thinking-machines': 'thinkingmachines', 'reflection': 'reflection', 'amazon': 'amazon', 'perplexity': 'perplexity'}
labs = []
for org, au in LAB.items():
    ds = [d for d in out_deals if d['buyer'] == org]
    a = auth.get(au)
    if not ds or not a: continue
    mw = sum(d['capacity_mw'] or 0 for d in ds); smw = sum(d['capacity_mw'] or 0 for d in ds if d['sovereign'])
    labs.append({'org': org, 'author': au, 'country': COUNTRY.get(au), 'deals': len(ds), 'sovereign_deals': sum(d['sovereign'] for d in ds),
                 'announced_mw': round(mw, 1), 'sovereign_mw': round(smw, 1), 'sovereign_share_deals': round(sum(d['sovereign'] for d in ds) / len(ds), 3),
                 'models': a['open'] + a['closed'], 'open_weight_share': round(a['open'] / (a['open'] + a['closed']), 3),
                 'sources': [d['source_url'] for d in ds if d['sovereign']][:3]})
prov_geo = collections.defaultdict(lambda: {'hq': 0, 'datacenters': 0})
for p in snap['providers']:
    if p.get('hq'): prov_geo[p['hq']]['hq'] += 1
    for c in p.get('dc') or []: prov_geo[c]['datacenters'] += 1
sov = {'note': 'x axis: share of a lab\'s disclosed compute deals that involve a state-backed party (deal data). y axis: open-weight share of its models on OpenRouter (catalog data). Sovereign classification and author countries are curated by this site; basis listed.',
       'sources': [DS, 'https://openrouter.ai/api/v1/models', 'https://openrouter.ai/api/v1/providers'],
       'sovereign_entities': [{'org': k, 'country': v[0], 'basis': v[1]} for k, v in SOVEREIGN.items()],
       'sovereign_deals': [d for d in out_deals if d['sovereign']], 'labs': labs, 'authors': authors,
       'by_country': {k: v for k, v in sorted(by_country.items(), key=lambda kv: -(kv[1]['open'] + kv[1]['closed']))},
       'provider_geo': dict(sorted(prov_geo.items(), key=lambda kv: -kv[1]['datacenters']))}
for name, obj in (('datacenters', dc), ('sovereign', sov)):
    for d in ('data', 'api'): json.dump(obj, open(os.path.join(ROOT, d, name + '.json'), 'w'), separators=(',', ':'))
print('deals', len(out_deals), 'sovereign deals', len(sov['sovereign_deals']), 'labs', [(l['org'], l['sovereign_share_deals'], l['open_weight_share']) for l in labs])
print(dc['announced_mw_by_year']); print(list(sov['by_country'].items())[:6]); print(list(sov['provider_geo'].items())[:8])
