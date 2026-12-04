#!/usr/bin/env python3
"""Prediction market snapshot for AI compute, inference, chips, labs and data centers.
Sources (public, no key): Polymarket gamma API, Kalshi trade API v2, Manifold API v0.
Each market keeps question, probability (last price or market probability), volume, close date, link and fetch time.
Markets are grouped by keyword rules below; nothing is estimated. Writes data/prediction-markets.json and api/prediction-markets.json."""
import json, os, re, time, datetime, urllib.request, urllib.parse
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
UA = {'User-Agent': 'route-atlas/1.0 (+https://route.davidtphung.com)'}
def get(url):
    for i in range(3):
        try: return json.loads(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30).read())
        except Exception as e: err = e; time.sleep(1 + i)
    raise err
NOW = datetime.datetime.now(datetime.timezone.utc); STAMP = NOW.strftime('%Y-%m-%dT%H:%M:%SZ')
TERMS = ['nvidia', 'gpu', 'compute', 'data center', 'datacenter', 'openai', 'anthropic', 'gemini', 'gpt', 'claude', 'deepseek', 'ai model', 'tsmc', 'amd', 'stargate', 'xai', 'grok', 'llm', 'h100', 'chip', 'semiconductor', 'artificial intelligence', 'agi', 'hyperscaler', 'power grid', 'nuclear']
GROUPS = [('hardware', r'\b(nvidia|gpu|chip|chips|semiconductor|tsmc|amd|h100|h200|b200|blackwell|rubin|tpu|trainium|cerebras|groq|intel|asml|export control)'),
          ('datacenters', r'(data ?cent|stargate|gigawatt|\bgw\b|power|nuclear|grid|electricity|energy)'),
          ('inference', r'(inference|token|api price|pricing|openrouter|tokens|usage|users|subscribers|chatgpt.*(users|weekly))'),
          ('compute', r'(\bcompute\b|flop|cluster|training run|capex|capital expenditure|spend)'),
          ('labs', r'(openai|anthropic|google|gemini|gpt|claude|deepseek|xai|grok|meta|llama|mistral|qwen|model|agi|ai\b|artificial intelligence|ipo)')]
AI = re.compile(r'(\bai\b|artificial intelligence|openai|anthropic|nvidia|gpu|gemini|gpt|claude|deepseek|xai|grok|llm|data ?cent|\bcompute\b|chip|semiconductor|tsmc|stargate|agi|model release|hyperscal|inference|mistral|qwen|llama)', re.I)
def group(q):
    for g, rx in GROUPS:
        if re.search(rx, q, re.I): return g
    return 'labs'
def iso(x):
    if x is None: return None
    if isinstance(x, (int, float)): return datetime.datetime.fromtimestamp(x / 1000, datetime.timezone.utc).strftime('%Y-%m-%d')
    return str(x)[:10]
out, errors, seen = [], [], set()
def add(m):
    key = (m['venue'], m['id'])
    if key in seen or not AI.search(m['question']) or re.search(r'tokeniz|brain-computer|quantum', m['question'], re.I): return
    if m['close'] and m['close'] < NOW.strftime('%Y-%m-%d'): return
    m['question'] = re.sub(r'\s*[\u2014\u2013]\s*', ', ', m['question']); seen.add(key); m['group'] = group(m['question']); m['fetched_at'] = STAMP; out.append(m)
# Polymarket
for t in TERMS:
    try:
        j = get('https://gamma-api.polymarket.com/public-search?' + urllib.parse.urlencode({'q': t, 'limit_per_type': 20, 'events_status': 'active'}))
        for ev in j.get('events') or []:
            for mk in ev.get('markets') or []:
                if mk.get('closed') or not mk.get('active', True): continue
                try: prices = json.loads(mk.get('outcomePrices') or '[]'); outs = json.loads(mk.get('outcomes') or '[]')
                except Exception: prices, outs = [], []
                p = float(prices[0]) if prices else None
                q = mk.get('question') or ev.get('title')
                add({'venue': 'Polymarket', 'id': str(mk.get('id')), 'question': q, 'outcome': outs[0] if outs else 'Yes', 'probability': p,
                     'volume_usd': float(mk['volume']) if mk.get('volume') else None, 'close': iso(mk.get('endDate') or ev.get('endDate')),
                     'url': 'https://polymarket.com/event/' + ev.get('slug', '')})
    except Exception as e: errors.append('polymarket %s: %s' % (t, e))
# Kalshi: Science and Technology plus Economics events
try:
    cur, pages = '', 0
    while pages < 15:
        j = get('https://api.elections.kalshi.com/trade-api/v2/events?' + urllib.parse.urlencode({'limit': 200, 'status': 'open', 'with_nested_markets': 'true', **({'cursor': cur} if cur else {})}))
        for ev in j.get('events') or []:
            if ev.get('category') not in ('Science and Technology', 'Economics', 'Companies', 'Financials', 'Tech'): continue
            for mk in ev.get('markets') or []:
                lp = mk.get('last_price_dollars') or mk.get('last_price')
                try: p = float(lp) if lp is not None else None
                except ValueError: p = None
                if p is not None and p > 1: p = p / 100
                q = (ev.get('title') or '') + ((' : ' + mk['yes_sub_title']) if mk.get('yes_sub_title') else '')
                vol = mk.get('volume_fp') or mk.get('volume')
                add({'venue': 'Kalshi', 'id': mk.get('ticker'), 'question': q.replace(' : ', ', '), 'outcome': 'Yes', 'probability': p,
                     'volume_usd': None, 'volume_contracts': float(vol) if vol not in (None, '') else None, 'close': iso(mk.get('close_time')),
                     'url': 'https://kalshi.com/markets/' + (ev.get('series_ticker') or ev.get('event_ticker', '')).lower()})
        cur = j.get('cursor'); pages += 1
        if not cur: break
except Exception as e: errors.append('kalshi: %s' % e)
# Manifold (play money, mana)
for t in ['GPU', 'Nvidia', 'data center', 'compute', 'OpenAI', 'Anthropic', 'AI model', 'inference', 'TSMC', 'Stargate', 'OpenRouter']:
    try:
        for mk in get('https://api.manifold.markets/v0/search-markets?' + urllib.parse.urlencode({'term': t, 'limit': 25, 'filter': 'open', 'sort': 'liquidity'})):
            if mk.get('outcomeType') != 'BINARY' or mk.get('isResolved'): continue
            add({'venue': 'Manifold', 'id': mk['id'], 'question': mk['question'], 'outcome': 'Yes', 'probability': mk.get('probability'),
                 'volume_mana': mk.get('volume'), 'volume_usd': None, 'close': iso(mk.get('closeTime')), 'url': mk.get('url')})
    except Exception as e: errors.append('manifold %s: %s' % (t, e))
def vol(m): return m.get('volume_usd') or m.get('volume_contracts') or (m.get('volume_mana') or 0) / 100
out.sort(key=lambda m: -vol(m))
keep = {}
for m in out:
    k = (m['venue'], m['group'])
    if len([x for x in keep.values() if (x['venue'], x['group']) == k]) < 25: keep[(m['venue'], m['id'])] = m
res = {'fetched_at': STAMP, 'note': 'Probabilities are market prices, not forecasts by this site. Polymarket and Kalshi are real money (Kalshi volume in contracts); Manifold is play money (mana).',
       'sources': {'Polymarket': 'https://gamma-api.polymarket.com', 'Kalshi': 'https://api.elections.kalshi.com/trade-api/v2', 'Manifold': 'https://api.manifold.markets/v0'},
       'groups': {'compute': 'Compute usage', 'inference': 'Inference demand', 'hardware': 'Hardware and chips', 'labs': 'Labs and models', 'datacenters': 'Data centers and power'},
       'markets': list(keep.values()), 'errors': errors}
for p in ('data/prediction-markets.json', 'api/prediction-markets.json'): json.dump(res, open(os.path.join(ROOT, p), 'w'), separators=(',', ':'))
import collections
print(len(res['markets']), collections.Counter((m['venue'], m['group']) for m in res['markets']), errors[:5])
