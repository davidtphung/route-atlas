#!/usr/bin/env python3
"""Hyperscaler quarterly capex from SEC EDGAR XBRL companyfacts (10-Q and 10-K cash flow statements).
Capex = cash paid for property and equipment (Amazon: purchases of property and equipment, PaymentsToAcquireProductiveAssets).
Cash flow facts are year to date, so a quarter = YTD at quarter end minus YTD at the prior quarter end in the same fiscal year.
Quarters are labeled by fiscal period end date. Nothing is estimated. Writes data/capex.json and api/capex.json."""
import json, os, urllib.request, datetime
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
UA = {'User-Agent': 'route-atlas research davidtphung@nlt143.energy'}
CO = [('MSFT', 'Microsoft', 789019, ['PaymentsToAcquirePropertyPlantAndEquipment']),
      ('GOOGL', 'Alphabet', 1652044, ['PaymentsToAcquirePropertyPlantAndEquipment']),
      ('AMZN', 'Amazon', 1018724, ['PaymentsToAcquireProductiveAssets', 'PaymentsToAcquirePropertyPlantAndEquipment']),
      ('META', 'Meta', 1326801, ['PaymentsToAcquirePropertyPlantAndEquipment', 'PaymentsToAcquireProductiveAssets']),
      ('ORCL', 'Oracle', 1341439, ['PaymentsToAcquirePropertyPlantAndEquipment'])]
d = lambda s: datetime.date.fromisoformat(s)

def quarters(facts):
    best = {}
    for f in facts:
        if f.get('form') not in ('10-Q', '10-K', '10-Q/A', '10-K/A'): continue
        k = (f['start'], f['end'])
        if k not in best or f['filed'] > best[k]['filed']: best[k] = f
    by_start = {}
    for (s, e), f in best.items(): by_start.setdefault(s, []).append(f)
    out = {}
    for s, fs in by_start.items():
        fs.sort(key=lambda f: f['end']); prev = None
        for f in fs:
            days = (d(f['end']) - d(s)).days
            if days < 80: continue
            if days < 100: val = f['val']
            elif prev is not None and 80 < (d(f['end']) - d(prev['end'])).days < 100: val = f['val'] - prev['val']
            else: prev = f; continue
            qs = d(prev['end']) + datetime.timedelta(days=1) if days >= 100 else d(s)
            out.setdefault(f['end'], {'start': qs.isoformat(), 'end': f['end'], 'usd_bn': round(val / 1e9, 3), 'form': f['form'], 'accn': f['accn'], 'filed': f['filed']})
            prev = f
    return [out[k] for k in sorted(out)]

res = []
for tk, name, cik, tags in CO:
    url = 'https://data.sec.gov/api/xbrl/companyfacts/CIK%010d.json' % cik
    j = json.loads(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read())
    g = j['facts'].get('us-gaap', {}); q = []
    for t in tags:
        if t in g:
            qq = quarters(g[t]['units']['USD'])
            if qq and (not q or qq[-1]['end'] > q[-1]['end']): q = qq; used = t
    q = [x for x in q if x['end'] >= '2023-01-01']
    for x in q: x['source_url'] = 'https://www.sec.gov/Archives/edgar/data/%d/%s.txt' % (cik, x['accn'].replace('-', ''))
    res.append({'ticker': tk, 'name': name, 'cik': cik, 'xbrl_tag': used, 'facts_url': url, 'quarters': q})
    print(tk, used, [(x['end'], x['usd_bn']) for x in q[-6:]])
out = {'fetched_at': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'unit': 'USD billions per fiscal quarter',
       'method': __doc__.strip().split('\n')[1] + ' ' + __doc__.strip().split('\n')[2], 'companies': res}
for p in ('data/capex.json', 'api/capex.json'): json.dump(out, open(os.path.join(ROOT, p), 'w'), separators=(',', ':'))
