// Data layer. Renders from the committed snapshot first, then swaps in live OpenRouter data (CORS open) when it arrives.
import { median } from './util.js';
const API = 'https://openrouter.ai/api/v1';
const num = (x) => { const v = parseFloat(x); return Number.isFinite(v) ? v : null; };
async function j(url, ms = 25000) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { signal: c.signal, cache: 'no-cache' }); if (!r.ok) throw new Error(url + ' HTTP ' + r.status); return await r.json(); } finally { clearTimeout(t); }
}
const opt = (u) => j(u).catch(() => null);
export async function loadStatic() {
  const [snap, usage, hist, trends, hardware, hf, briefing, markets, capex, dc, sov, playbook] = await Promise.all([
    j('data/snapshot.json'), opt('data/usage.json'), opt('data/history/index.json'), opt('data/trends.json'), opt('data/hardware.json'), opt('data/hf-trending.json'),
    opt('data/briefing.json'), opt('data/prediction-markets.json'), opt('data/capex.json'), opt('data/datacenters.json'), opt('data/sovereign.json'), opt('data/playbook.json')]);
  return { snap, usage, hist, trends, hardware, hf, briefing, markets, capex, dc, sov, playbook, mode: 'snapshot', liveAt: null };
}
export function slimModel(m) {
  const a = m.architecture || {}, pr = m.pricing || {}, sp = m.supported_parameters || [];
  return { id: m.id, slug: m.canonical_slug, name: m.name, author: m.id.split('/')[0].replace(/^~/, ''), created: m.created, ow: !!m.is_open_weight, hf: m.hugging_face_id || null,
    ctx: m.context_length, in: a.input_modalities || [], out: a.output_modalities || [], p: num(pr.prompt), c: num(pr.completion), cr: num(pr.input_cache_read),
    tools: sp.includes('tools'), reason: sp.includes('reasoning'), exp: m.expiration_date, desc: (m.description || '').replace(/\s*[\u2014\u2013]\s*/g, ', ').slice(0, 260) };
}
function slimEp(e) {
  const pr = e.pricing || {}, sp = e.supported_parameters || [];
  return { prov: e.provider_name, tag: e.tag, p: num(pr.prompt), c: num(pr.completion), cr: num(pr.input_cache_read), u1d: e.uptime_last_1d ?? null, u30: e.uptime_last_30m ?? null,
    lat: e.latency_last_30m ?? null, thr: e.throughput_last_30m ?? null, q: e.quantization, ctx: e.context_length, tools: sp.includes('tools'), st: e.status };
}
// Live: models + providers first (2 requests), endpoints for every model in the background.
export async function loadLive(onModels, onProgress) {
  const [mj, pj] = await Promise.all([j(API + '/models'), j(API + '/providers')]);
  const models = mj.data.map(slimModel);
  const providers = pj.data.map((p) => ({ name: p.name, slug: p.slug, hq: p.headquarters, dc: p.datacenters || [] }));
  onModels({ models, providers });
  const endpoints = {}; let i = 0, done = 0, failed = 0;
  async function worker() {
    while (i < models.length) {
      const m = models[i++];
      try { const r = await j(API + '/models/' + m.id + '/endpoints'); endpoints[m.id] = (r.data.endpoints || []).map(slimEp); }
      catch { endpoints[m.id] = null; failed++; }
      done++; if (done % 20 === 0 || done === models.length) onProgress(done, models.length);
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
  return { models, providers, endpoints, failed };
}
// Derived views. Endpoints may be null (failed pull): those stay GAP.
export function derive(S) {
  const { models, endpoints, providers } = S.snap;
  const byId = new Map(models.map((m) => [m.id, m]));
  const rows = models.map((m) => {
    const eps = endpoints[m.id];
    const provs = eps ? [...new Set(eps.map((e) => e.prov))] : null;
    const ps = eps ? eps.map((e) => e.p).filter((x) => x != null && x > 0) : [];
    const cs = eps ? eps.map((e) => e.c).filter((x) => x != null && x > 0) : [];
    const spread = ps.length > 1 ? Math.max(...ps) / Math.min(...ps) : null;
    const cspread = cs.length > 1 ? Math.max(...cs) / Math.min(...cs) : null;
    return { ...m, eps, nEp: eps ? eps.length : null, nProv: provs ? provs.length : null, provs, spread, cspread, pmin: ps.length ? Math.min(...ps) : null, pmax: ps.length ? Math.max(...ps) : null,
      cmin: cs.length ? Math.min(...cs) : null, cmax: cs.length ? Math.max(...cs) : null };
  });
  const pv = new Map();
  for (const r of rows) for (const e of r.eps || []) {
    const x = pv.get(e.prov) || { name: e.prov, eps: 0, models: new Set(), sole: [], up: [], tools: 0, open: 0 };
    x.eps++; x.models.add(r.id); if (r.nProv === 1) x.sole.push(r.id); if (e.u1d != null) x.up.push(e.u1d); if (e.tools) x.tools++; if (r.ow) x.open++;
    pv.set(e.prov, x);
  }
  const meta = new Map(providers.map((p) => [p.name, p]));
  const provRows = [...pv.values()].map((x) => ({ ...x, nModels: x.models.size, sole: [...new Set(x.sole)], upMed: median(x.up), hq: meta.get(x.name)?.hq ?? null, dc: meta.get(x.name)?.dc || [] }))
    .sort((a, b) => b.eps - a.eps);
  const listedOnly = providers.filter((p) => !pv.has(p.name));
  // usage join (rankings snapshot, server-side crawl)
  const slugTo = new Map(models.map((m) => [m.slug, m.id]));
  const usage = (S.usage?.usage?.models_week || []).map((u) => ({ ...u, id: slugTo.get(u.permaslug) || null }));
  const perf = (S.usage?.usage?.performance || []).map((p) => ({ ...p, id: slugTo.get(p.slug) || null }));
  return { rows, byId, provRows, listedOnly, usage, perf };
}
// Diff between two history records (or a record and the current snapshot)
export function toRecord(snap) {
  const out = {};
  for (const m of snap.models) { const e = snap.endpoints[m.id]; out[m.id] = { n: m.name, cr: m.created, p: m.p, c: m.c, prov: e ? [...new Set(e.map((x) => x.prov))].sort() : null }; }
  return out;
}
export function diff(a, b) {
  const added = [], removed = [], price = [], provAdd = [], provDrop = [];
  for (const id in b) if (!(id in a)) added.push({ id, ...b[id] });
  for (const id in a) if (!(id in b)) removed.push({ id, ...a[id] });
  for (const id in b) {
    if (!(id in a)) continue; const x = a[id], y = b[id];
    if (x.p !== y.p || x.c !== y.c) price.push({ id, n: y.n, from: [x.p, x.c], to: [y.p, y.c] });
    if (x.prov && y.prov) {
      for (const p of y.prov) if (!x.prov.includes(p)) provAdd.push({ id, n: y.n, prov: p });
      for (const p of x.prov) if (!y.prov.includes(p)) provDrop.push({ id, n: y.n, prov: p });
    }
  }
  return { added, removed, price, provAdd, provDrop };
}
