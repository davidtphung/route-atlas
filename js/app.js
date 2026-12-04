import { $, $$, esc, GAP, EX, fmtInt, price, ctx, big, pct, day, dayShort, pt, ago, avatar, median, table, dataTable, hbars, lines, vbars, copyBtn, hue } from './util.js';
import { loadStatic, loadLive, derive, toRecord, diff } from './data.js';

const TABS = [['today', 'Today'], ['models', 'Models'], ['drops', 'Drops'], ['providers', 'Providers'], ['map', 'Activity map'], ['trends', 'Trends'],
  ['opportunities', 'Opportunities'], ['market', 'Market'], ['infra', 'Infra and capex'], ['playbook', 'Playbook'], ['api', 'API'], ['about', 'About']];
const SUBS = {
  market: [['news', 'News'], ['compute', 'Compute markets'], ['pricing', 'Price spread'], ['betting', 'Markets are betting'], ['opensource', 'Open source'], ['next', "What's next"]],
  infra: [['capex', 'Hyperscaler capex'], ['datacenters', 'Data centers'], ['sovereign', 'Sovereign vs commercial']],
};
let S, D; const ui = { models: { seg: 'all', q: '', author: '', prov: '', mod: '', minctx: 0, maxp: '', sort: 'created', dir: 'desc', limit: 60 }, prov: { sort: 'eps', dir: 'desc' }, spread: { min: 3 }, drops: { win: 30 }, diff: {} };
const view = () => $('#view');
function setStatus(kind, text) { $('#dot').className = 'dot ' + kind; $('#stxt').textContent = text; }
const modeLine = () => S.mode === 'live' ? `Live from the OpenRouter API, pulled ${pt(S.liveAt)}` : `Snapshot pulled ${pt(S.snap.pulled_at)}`;
const orLink = (id, t) => `<a href="https://openrouter.ai/${esc(id)}">${esc(t || id)}</a>`;
const ptDate = () => new Date().toLocaleDateString('en-US', { timeZone: 'America/Los_Angeles', weekday: 'long', month: 'long', day: 'numeric' });
const short = (n) => String(n).replace(/^[^:]+:\s*/, '');
const tagOW = (m) => m.ow ? '<span class="tag ok">open weight</span>' : '<span class="tag">proprietary</span>';
const DAY = 86400;
const nowS = () => Date.now() / 1000;
const mbtn = (r, label) => `<button class="mname" type="button" data-model="${esc(r.id)}">${esc(label || short(r.name))}</button>`;
function sortRows(rows, key, dir, map) { const f = map[key]; return rows.sort((a, b) => { const x = f(a), y = f(b); return (x < y ? -1 : x > y ? 1 : 0) * (dir === 'asc' ? 1 : -1); }); }

function nav(route) {
  $('#tabs').innerHTML = TABS.map(([k, l]) => `<a href="#${k}" ${route === k ? 'aria-current="page"' : ''}>${l}</a>`).join('');
  const cur = $('#tabs [aria-current]'); if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function subnav(sec, sub) { return `<nav class="sub" aria-label="${sec} views">${SUBS[sec].map(([k, l]) => `<a href="#${sec}/${k}" ${k === sub ? 'aria-current="true"' : ''}>${l}</a>`).join('')}</nav>`; }

// ---------- TODAY ----------
function kpis() {
  const R = D.rows; const now = nowS();
  const ow = R.filter((r) => r.ow), owOne = ow.filter((r) => r.nProv === 1), new7 = R.filter((r) => r.created > now - 7 * DAY);
  const eps = R.reduce((a, r) => a + (r.nEp || 0), 0);
  const paid = median(R.map((r) => (r.p > 0 ? r.p * 1e6 : null)));
  const k = [[fmtInt(R.length), 'Models listed', 'models'], [fmtInt(eps), 'Provider endpoints', 'providers'], [fmtInt(D.provRows.length), 'Providers with live endpoints', 'providers'],
    [fmtInt(ow.length), 'Open-weight models', 'models'], [fmtInt(owOne.length), 'Open-weight with one provider', 'opportunities'], [fmtInt(new7.length), 'New in the last 7 days', 'drops'],
    [paid == null ? GAP : '$' + paid.toFixed(2), 'Median input $/M, paid models', 'trends'], [fmtInt(S.markets?.markets?.length), 'Prediction markets tracked', 'market/betting']];
  return `<div class="kpis" role="list">${k.map(([v, l, h]) => `<div class="kpi" role="listitem"><a href="#${h}"><div class="v">${v}</div><div class="l">${l}</div></a></div>`).join('')}</div><p class="sm">${modeLine()}. Tiles recompute from whatever data is loaded.</p>`;
}
function vToday() {
  const R = [...D.rows].sort((a, b) => b.created - a.created);
  const drops = R.filter((r) => !r.id.startsWith('~') && !r.id.endsWith(':free') && !r.id.endsWith(':batch')).slice(0, 5);
  const lead = drops[0];
  const tok = new Map(D.usage.map((u) => [u.id, u]));
  const sig = (S.briefing?.signals || []).slice().sort((a, b) => b.date.localeCompare(a.date));
  const story = (r, i) => `<div class="story"><span class="ix num">${i + 2}</span><h3>${mbtn(r)}</h3><p>${esc(r.desc.slice(0, 150))}${r.desc.length > 150 ? '…' : ''}</p><div class="by">${esc(r.author)} · ${dayShort(r.created)} · ${r.nProv == null ? GAP : r.nProv + (r.nProv === 1 ? ' provider' : ' providers')} · ${tagOW(r)}</div></div>`;
  const lt = tok.get(lead.id);
  return `<p class="date">${ptDate()}</p>
  <h1 class="sr">Route Atlas</h1>
  <div class="t2"><article class="lead"><p class="kicker"><span class="ix">1</span> Newest model on OpenRouter</p>
    <h2>${esc(short(lead.name))}</h2>
    <p class="lede">${esc(lead.desc)}</p>
    <ul><li>Listed ${day(lead.created)} by ${esc(lead.author)}, ${tagOW(lead)}</li><li>${lead.nProv == null ? GAP : `<b>${lead.nProv}</b> ${lead.nProv === 1 ? 'provider' : 'providers'}, ${lead.nEp} ${lead.nEp === 1 ? 'endpoint' : 'endpoints'}: ${esc((lead.provs || []).join(', '))}`}</li>
    <li>Input ${price(lead.p)}/M · output ${price(lead.c)}/M · context ${ctx(lead.ctx)}</li>
    ${lt ? `<li>${big(lt.tokens)} tokens in the rankings week of ${esc(lt.date.slice(0, 10))}</li>` : ''}</ul>
    <p>${lead.nProv === 1 ? 'One provider today. That is the supply gap a launch kit closes: get two more inference clouds live before demand peaks.' : 'Multiple providers already. The work now is keeping each one inside the competitive edge on price, speed and errors.'}</p>
    <p>${mbtn(lead, 'See every endpoint')}</p>
    <div class="by">Source: <a href="https://openrouter.ai/api/v1/models">OpenRouter models API</a> · ${modeLine()}</div></article>
  <div>${drops.slice(1, 5).map(story).join('')}<p class="more"><a href="#drops">All drops and what changed →</a></p></div></div>
  <h2 id="live">Live dashboard</h2>${kpis()}
  <div class="strip" aria-label="Rest of today">${sig.slice(0, 4).map((s) => `<div><span class="tm">${esc(s.date)}</span> <span class="tag sig">SIGNAL</span><h3><a href="${esc(s.source_url)}">${esc(s.title)}</a></h3><p class="sm">${esc(s.source_name)}</p></div>`).join('')}</div>
  <h2>Four jobs, one atlas</h2><p class="lede">The role in four lines, and where each one lives here.</p>
  <div class="grid g2">${[['Building tiers and playbooks', 'playbook', 'Launch, Grow, Scale and Graduate tiers, incentives tied to the full-cost router, and four worked scenarios.'],
    ['Digging into data to find growth opps', 'opportunities', 'Single-provider open models, fastest growers, Hugging Face hits not yet on OpenRouter.'],
    ['Solving marketplace and incentive puzzles', 'market/pricing', 'Per-model price spread across providers, the cocktail pricing pattern, and where incentives should and should not go.'],
    ['Obsessing over new model drops, inference clouds and AI infra', 'drops', 'Every drop with time to providers, plus compute markets, capex, sovereign compute and what markets are betting.']]
    .map(([t, h, d]) => `<a class="card" href="#${h}" style="text-decoration:none;color:inherit"><h3 style="margin-top:0">${t}</h3><p style="font-size:14px;color:var(--muted)">${d}</p><span style="color:var(--acc)">Open →</span></a>`).join('')}</div>
  <h2>What's next</h2>${predictions(2)}<p class="more"><a href="#market/next">All signals and predictions →</a></p>`;
}

// ---------- MODELS ----------
function modelFilter() {
  const u = ui.models; const q = u.q.trim().toLowerCase();
  return D.rows.filter((r) => {
    if (u.seg === 'open' && !r.ow) return false; if (u.seg === 'closed' && r.ow) return false;
    if (u.seg === 'free' && !(r.p === 0 && r.c === 0)) return false; if (u.seg === 'one' && r.nProv !== 1) return false;
    if (q && !(r.name.toLowerCase().includes(q) || r.id.includes(q))) return false;
    if (u.author && r.author !== u.author) return false; if (u.prov && !(r.provs || []).includes(u.prov)) return false;
    if (u.mod && !(r.in.includes(u.mod) || r.out.includes(u.mod))) return false; if (+u.minctx && !(r.ctx >= +u.minctx)) return false;
    if (u.maxp !== '' && !(r.p != null && r.p * 1e6 <= +u.maxp)) return false; return true;
  });
}
const MSORT = { name: (r) => r.name.toLowerCase(), author: (r) => r.author, created: (r) => r.created, ctx: (r) => r.ctx || 0, p: (r) => r.p ?? -1, c: (r) => r.c ?? -1, nProv: (r) => r.nProv ?? -1, spread: (r) => r.spread ?? 0 };
function modelsTable() {
  const u = ui.models; const rows = sortRows(modelFilter(), u.sort, u.dir, MSORT);
  const cols = [{ k: 'name', label: 'Model', sort: 1, cell: (r) => `${mbtn(r)}<div class="sm">${esc(r.id)}</div>` },
    { k: 'author', label: 'Author', sort: 1, hideS: 1, cell: (r) => esc(r.author) }, { k: 'created', label: 'Listed', sort: 1, num: 1, cell: (r) => dayShort(r.created) + '<div class="sm">' + new Date(r.created * 1000).getUTCFullYear() + '</div>' },
    { k: 'ctx', label: 'Context', sort: 1, num: 1, hideS: 1, cell: (r) => ctx(r.ctx) }, { k: 'p', label: 'In $/M', sort: 1, num: 1, cell: (r) => price(r.p) }, { k: 'c', label: 'Out $/M', sort: 1, num: 1, hideS: 1, cell: (r) => price(r.c) },
    { k: 'nProv', label: 'Providers', sort: 1, num: 1, cell: (r) => r.nProv == null ? GAP : r.nProv }, { k: 'spread', label: 'Input spread', sort: 1, num: 1, hideS: 1, cell: (r) => r.spread ? r.spread.toFixed(1) + 'x' : '·' },
    { k: 'ow', label: 'Weights', hideS: 1, cell: (r) => tagOW(r) }];
  return `<p class="sm" id="mcount" aria-live="polite">${rows.length} of ${D.rows.length} models</p>` + table({ id: 'mt', caption: 'OpenRouter models. Prices are USD per million tokens (model list price). Spread is the highest over the lowest provider input price.', cols, rows, sortKey: u.sort, sortDir: u.dir, limit: u.limit }) +
    (rows.length > u.limit ? `<p class="more"><button class="btn" type="button" id="more">Show ${Math.min(60, rows.length - u.limit)} more</button></p>` : '');
}
function vModels() {
  const R = D.rows; const newest = [...R].sort((a, b) => b.created - a.created).filter((r) => !r.id.startsWith('~')).slice(0, 8);
  const authors = [...new Set(R.map((r) => r.author))].sort(); const provs = D.provRows.map((p) => p.name).sort((a, b) => a.localeCompare(b));
  const mods = [...new Set(R.flatMap((r) => [...r.in, ...r.out]))].sort();
  const cnt = { all: R.length, open: R.filter((r) => r.ow).length, closed: R.filter((r) => !r.ow).length, free: R.filter((r) => r.p === 0 && r.c === 0).length, one: R.filter((r) => r.nProv === 1).length };
  const u = ui.models;
  const sel = (id, label, opts, cur) => `<label class="f">${label}<select id="${id}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(cur) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  return `<h1>Models</h1><p class="lede">Every model on OpenRouter with its providers and price spread. ${modeLine()}.</p>
  <section class="newbox" aria-labelledby="nm"><p class="kicker" id="nm">New models</p><div class="newgrid">${newest.map((r) => `<button type="button" data-model="${esc(r.id)}">${avatar(r.author)}<span><b>${esc(short(r.name))}</b><br><span class="sm">${dayShort(r.created)} · ${r.nProv ?? 'GAP'} ${r.nProv === 1 ? 'provider' : 'providers'}</span></span></button>`).join('')}</div></section>
  <div class="ctl"><div class="seg" role="group" aria-label="Model set">${[['all', 'All'], ['open', 'Open weight'], ['closed', 'Proprietary'], ['free', 'Free'], ['one', 'One provider']].map(([k, l]) => `<button type="button" data-seg="${k}" aria-pressed="${u.seg === k}">${l}<span class="c">${cnt[k]}</span></button>`).join('')}</div>
  <label class="f">Search<input type="search" id="q" value="${esc(u.q)}" placeholder="Find a model" autocomplete="off"></label>
  ${sel('fa', 'Author', [['', 'All authors'], ...authors.map((a) => [a, a])], u.author)}
  ${sel('fp', 'Provider', [['', 'All providers'], ...provs.map((a) => [a, a])], u.prov)}
  ${sel('fm', 'Modality', [['', 'Any'], ...mods.map((a) => [a, a])], u.mod)}
  ${sel('fc', 'Min context', [[0, 'Any'], [32000, '32K+'], [128000, '128K+'], [256000, '256K+'], [1000000, '1M+']], u.minctx)}
  ${sel('fx', 'Max input $/M', [['', 'Any'], ['0', 'Free'], ['0.1', '$0.10'], ['0.5', '$0.50'], ['1', '$1'], ['3', '$3']], u.maxp)}</div>
  <div id="mtw">${modelsTable()}</div>`;
}
function wireModels() {
  const u = ui.models; const re = () => { $('#mtw').innerHTML = modelsTable(); };
  $$('[data-seg]').forEach((b) => b.addEventListener('click', () => { u.seg = b.dataset.seg; u.limit = 60; $$('[data-seg]').forEach((x) => x.setAttribute('aria-pressed', x === b)); re(); }));
  let t; $('#q').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { u.q = e.target.value; u.limit = 60; re(); }, 150); });
  [['#fa', 'author'], ['#fp', 'prov'], ['#fm', 'mod'], ['#fc', 'minctx'], ['#fx', 'maxp']].forEach(([s, k]) => $(s).addEventListener('change', (e) => { u[k] = e.target.value; u.limit = 60; re(); }));
  $('#mtw').addEventListener('click', (e) => {
    const b = e.target.closest('th button[data-k]'); if (b) { const k = b.dataset.k; u.dir = u.sort === k && u.dir === 'desc' ? 'asc' : 'desc'; u.sort = k; re(); $(`#mt th button[data-k="${k}"]`)?.focus(); }
    if (e.target.id === 'more') { u.limit += 60; re(); $$('#mt tbody tr')[u.limit - 60]?.querySelector('button')?.focus(); }
  });
}
function openModel(id) {
  const r = D.rows.find((x) => x.id === id); if (!r) return;
  const tok = D.usage.find((u) => u.id === id); const perf = D.perf.find((p) => p.id === id);
  $('#dlg-title').textContent = short(r.name);
  const eps = r.eps ? [...r.eps].sort((a, b) => (a.p ?? 9) - (b.p ?? 9)) : null;
  const k = (v, l) => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div></div>`;
  $('#dlg-b').innerHTML = `<p class="pill-list">${tagOW(r)}<span class="tag">${esc(r.author)}</span><span class="tag">listed ${day(r.created)}</span><span class="tag">context ${ctx(r.ctx)}</span>${r.tools ? '<span class="tag">tools</span>' : ''}${r.reason ? '<span class="tag">reasoning</span>' : ''}</p>
  <p>${esc(r.desc)}${r.desc.length >= 260 ? '…' : ''}</p>
  <div class="kpis">${k(price(r.p), 'Input $/M')}${k(price(r.c), 'Output $/M')}${k(r.nProv ?? GAP, 'Providers')}${k(r.spread ? r.spread.toFixed(1) + 'x' : '·', 'Input price spread')}${k(tok ? big(tok.tokens) : GAP, 'Tokens, rankings week' + (tok ? ' ' + esc(tok.date.slice(0, 10)) : ''))}${k(perf ? fmtInt(Math.round(perf.p50_throughput)) : GAP, 'p50 tokens/s (rankings)')}</div>
  <h3>Endpoints</h3>${eps == null ? `<p>${GAP} endpoint pull failed for this model.</p>` : eps.length === 0 ? '<p>No live endpoints. Router alias or paused.</p>' : `<div class="twrap" tabindex="0" role="region" aria-label="Scrollable table"><table><caption>Endpoints for ${esc(r.id)}, cheapest input first</caption><thead><tr><th scope="col">Provider</th><th scope="col" class="n">In $/M</th><th scope="col" class="n">Out $/M</th><th scope="col" class="n">Cache read</th><th scope="col" class="n">Uptime 1d</th><th scope="col" class="n hide-s">Context</th><th scope="col" class="hide-s">Quant</th></tr></thead><tbody>${eps.map((e) => `<tr><th scope="row">${esc(e.prov)}${e.tools ? ' <span class="sm">tools</span>' : ''}</th><td class="n">${price(e.p)}</td><td class="n">${price(e.c)}</td><td class="n">${price(e.cr)}</td><td class="n">${e.u1d == null ? GAP : e.u1d.toFixed(1) + '%'}</td><td class="n hide-s">${ctx(e.ctx)}</td><td class="hide-s">${esc(e.q || '')}</td></tr>`).join('')}</tbody></table></div>`}
  <p class="sm">Per-endpoint latency and throughput: ${GAP} (null in the public API at pull time). Source: <a href="https://openrouter.ai/api/v1/models/${esc(r.id)}/endpoints">endpoints API</a> · ${orLink(r.id, 'OpenRouter page')}</p>`;
  $('#dlg').showModal();
}
function openProvider(name) {
  const p = D.provRows.find((x) => x.name === name); if (!p) return;
  $('#dlg-title').textContent = name;
  const ms = [...p.models].map((id) => D.rows.find((r) => r.id === id)).filter(Boolean).sort((a, b) => b.created - a.created);
  const k = (v, l) => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div></div>`;
  $('#dlg-b').innerHTML = `<div class="kpis">${k(p.eps, 'Endpoints')}${k(p.nModels, 'Models served')}${k(p.sole.length, 'Only provider for')}${k(p.upMed == null ? GAP : p.upMed.toFixed(1) + '%', 'Median 1-day uptime')}</div>
  <p class="sm">HQ ${p.hq ? esc(p.hq) : GAP} · datacenters ${p.dc.length ? esc(p.dc.join(', ')) : GAP}</p>
  <div class="twrap" tabindex="0" role="region" aria-label="Scrollable table"><table><caption>Models served by ${esc(name)}, newest first</caption><thead><tr><th scope="col">Model</th><th scope="col" class="n">Providers</th><th scope="col" class="n">Listed</th></tr></thead><tbody>${ms.map((r) => `<tr><th scope="row">${mbtn(r)}</th><td class="n">${r.nProv}</td><td class="n">${dayShort(r.created)}</td></tr>`).join('')}</tbody></table></div>`;
  $('#dlg').showModal();
}

// ---------- DROPS ----------
function vDrops() {
  const w = ui.drops.win; const now = nowS();
  const R = D.rows.filter((r) => !w || r.created > now - w * DAY).sort((a, b) => b.created - a.created);
  const groups = new Map(); for (const r of R) { const k = new Date(r.created * 1000).toISOString().slice(0, 10); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
  const hist = S.hist?.files || [];
  const opts = [...hist.map((f) => [f, f.replace('.json', '').replace(/T(\d\d)(\d\d)Z/, ' $1:$2 UTC')]), ...(S.mode === 'live' ? [['live', 'Live now']] : [])];
  const from = ui.diff.from || opts[0]?.[0], to = ui.diff.to || opts[opts.length - 1]?.[0];
  const o = (cur) => opts.map(([v, l]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`).join('');
  return `<h1>Model drops</h1><p class="lede">Every model by the date OpenRouter listed it, newest first, with how many providers serve it now. The fastest signal for a launch program is time to the third and fifth provider.</p>
  <div class="ctl"><div class="seg" role="group" aria-label="Window">${[[7, '7 days'], [30, '30 days'], [90, '90 days'], [0, 'All']].map(([k, l]) => `<button type="button" data-win="${k}" aria-pressed="${w === k}">${l}</button>`).join('')}</div></div>
  <div>${[...groups.entries()].slice(0, w ? 400 : 60).map(([d, rs]) => `<section class="story" aria-label="${day(d)}"><p class="kicker">${day(d)} · ${ago(rs[0].created)}</p>${rs.map((r) => `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:6px 0">${avatar(r.author)}${mbtn(r)}<span class="sm">${esc(r.author)}</span>${tagOW(r)}<span class="tag ${r.nProv >= 5 ? 'ok' : r.nProv === 1 ? 'warn' : ''}">${r.nProv == null ? 'GAP' : r.nProv + (r.nProv === 1 ? ' provider' : ' providers')}</span><span class="sm num">${price(r.p)} in · ${price(r.c)} out</span></div>`).join('')}</section>`).join('')}</div>
  ${!w ? '<p class="sm">Showing the newest 60 dates. Use Models for the full table.</p>' : ''}
  <h2 id="changed">What changed</h2><p class="lede">Diff between two pulls of the full catalog: models added or removed, list price changes, providers that joined or left a model.</p>
  <div class="ctl"><label class="f">From<select id="dfrom">${o(from)}</select></label><label class="f">To<select id="dto">${o(to)}</select></label></div>
  <div id="diffout" aria-live="polite"><p>Loading diff…</p></div>
  <p class="sm">History starts Dec 4, 2026. Earlier diffs: ${GAP}. A daily GitHub Action adds one pull per day.</p>`;
}
const histCache = {};
async function rec(f) { if (f === 'live') return toRecord(S.snap); if (!histCache[f]) histCache[f] = (await (await fetch('data/history/' + f)).json()).models; return histCache[f]; }
async function renderDiff() {
  const a = await rec($('#dfrom').value), b = await rec($('#dto').value); const d = diff(a, b);
  const li = (arr, f) => arr.length ? `<ul>${arr.slice(0, 40).map(f).join('')}</ul>${arr.length > 40 ? `<p class="sm">and ${arr.length - 40} more</p>` : ''}` : '<p class="sm">None.</p>';
  const k = (v, l) => `<div class="kpi"><div class="v">${v}</div><div class="l">${l}</div></div>`;
  $('#diffout').innerHTML = `<div class="kpis">${k(d.added.length, 'Models added')}${k(d.removed.length, 'Removed')}${k(d.price.length, 'List price changes')}${k(d.provAdd.length, 'Provider joins')}${k(d.provDrop.length, 'Provider exits')}</div>
  <div class="grid g2" style="margin-top:16px"><div><h3>Added</h3>${li(d.added, (x) => `<li>${orLink(x.id, short(x.n))}</li>`)}<h3>Removed</h3>${li(d.removed, (x) => `<li>${esc(short(x.n))} <span class="sm">${esc(x.id)}</span></li>`)}</div>
  <div><h3>Price changes (input, output $/M)</h3>${li(d.price, (x) => `<li>${orLink(x.id, short(x.n))}: <span class="num">${price(x.from[0])}, ${price(x.from[1])} → ${price(x.to[0])}, ${price(x.to[1])}</span></li>`)}<h3>Providers joined</h3>${li(d.provAdd, (x) => `<li>${esc(x.prov)} on ${orLink(x.id, short(x.n))}</li>`)}<h3>Providers left</h3>${li(d.provDrop, (x) => `<li>${esc(x.prov)} on ${orLink(x.id, short(x.n))}</li>`)}</div></div>`;
}
function wireDrops() {
  $$('[data-win]').forEach((b) => b.addEventListener('click', () => { ui.drops.win = +b.dataset.win; render(); $(`[data-win="${ui.drops.win}"]`)?.focus(); }));
  ['#dfrom', '#dto'].forEach((s) => $(s).addEventListener('change', () => { ui.diff.from = $('#dfrom').value; ui.diff.to = $('#dto').value; renderDiff(); }));
  renderDiff();
}

// ---------- PROVIDERS ----------
const PSORT = { name: (p) => p.name.toLowerCase(), eps: (p) => p.eps, nModels: (p) => p.nModels, sole: (p) => p.sole.length, open: (p) => p.open, up: (p) => p.upMed ?? -1, hq: (p) => p.hq || '' };
function provTable() {
  const u = ui.prov; const rows = sortRows([...D.provRows], u.sort, u.dir, PSORT);
  return table({ id: 'pt', caption: 'Providers with at least one live endpoint. Uptime is the median of their endpoints\' last-day uptime.', sortKey: u.sort, sortDir: u.dir, rows, cols: [
    { k: 'name', label: 'Provider', sort: 1, cell: (p) => `<button class="mname" type="button" data-prov="${esc(p.name)}">${esc(p.name)}</button>` }, { k: 'eps', label: 'Endpoints', sort: 1, num: 1, cell: (p) => p.eps },
    { k: 'nModels', label: 'Models', sort: 1, num: 1, cell: (p) => p.nModels }, { k: 'sole', label: 'Sole provider', sort: 1, num: 1, cell: (p) => p.sole.length || '·' },
    { k: 'open', label: 'Open-weight eps', sort: 1, num: 1, hideS: 1, cell: (p) => p.open }, { k: 'up', label: 'Uptime 1d', sort: 1, num: 1, cell: (p) => p.upMed == null ? GAP : p.upMed.toFixed(1) + '%' },
    { k: 'hq', label: 'HQ', sort: 1, hideS: 1, cell: (p) => p.hq ? esc(p.hq) : GAP }] });
}
function vProviders() {
  const P = D.provRows; const ow = D.rows.filter((r) => r.ow);
  const buckets = [[0, 'No live endpoint'], [1, 'One provider'], [2, 'Two'], [3, 'Three or four'], [5, 'Five to nine'], [10, 'Ten or more']];
  const bk = (n) => n === 0 ? 0 : n === 1 ? 1 : n === 2 ? 2 : n <= 4 ? 3 : n <= 9 ? 5 : 10;
  const dist = buckets.map(([k, l]) => ({ label: l, value: ow.filter((r) => r.nProv != null && bk(r.nProv) === k).length }));
  return `<h1>Providers and inference clouds</h1><p class="lede">${P.length} providers serve live endpoints. ${D.listedOnly.length} more are listed in the providers API with no live endpoint in this pull. ${modeLine()}.</p>
  <div class="grid g2"><figure class="card"><h3 style="margin-top:0">Open-weight models by provider count</h3>${hbars(dist, { title: 'Open-weight models grouped by number of providers' })}<figcaption>${ow.length} open-weight models. One provider means no failover and no price competition.</figcaption>${dataTable('Open-weight models by provider count', ['Providers', 'Models'], dist.map((d) => [d.label, d.value]))}</figure>
  <figure class="card"><h3 style="margin-top:0">Endpoints per provider, top 15</h3>${hbars(P.slice(0, 15).map((p) => ({ label: p.name, value: p.eps })), { title: 'Endpoints per provider, top 15' })}${dataTable('Endpoints per provider', ['Provider', 'Endpoints'], P.slice(0, 15).map((p) => [esc(p.name), p.eps]))}</figure></div>
  <h2>All providers</h2><div id="ptw">${provTable()}</div>
  <h2>Coverage gaps</h2><p>Listed in <a href="https://openrouter.ai/api/v1/providers">/providers</a> with no live endpoint in this pull (${D.listedOnly.length}): <span class="sm">${D.listedOnly.map((p) => esc(p.name)).join(', ') || 'none'}</span>. These are activation targets: signed, not serving.</p>`;
}
function wireProviders() { $('#ptw').addEventListener('click', (e) => { const b = e.target.closest('th button[data-k]'); if (!b) return; const k = b.dataset.k; ui.prov.dir = ui.prov.sort === k && ui.prov.dir === 'desc' ? 'asc' : 'desc'; ui.prov.sort = k; $('#ptw').innerHTML = provTable(); $(`#pt th button[data-k="${k}"]`)?.focus(); }); }

// ---------- MAP ----------
const TILE = { IS: [9, 0], NO: [11, 0], SE: [12, 0], FI: [13, 0], CA: [2, 1], GB: [9, 1], IE: [8, 1], DK: [11, 1], EE: [13, 1], RU: [15, 1], US: [2, 2], NL: [10, 2], DE: [11, 2], PL: [12, 2], LT: [13, 2], UA: [14, 2], KZ: [16, 2], BE: [10, 3], CZ: [11, 3], AT: [12, 3], RO: [13, 3], CN: [19, 3], KR: [21, 3], JP: [22, 3], MX: [2, 4], FR: [10, 4], CH: [11, 4], IT: [12, 4], GR: [13, 4], TR: [14, 4], HK: [20, 4], TW: [21, 4], PT: [8, 5], ES: [9, 5], IL: [14, 5], AE: [16, 5], IN: [17, 5], TH: [19, 5], VN: [20, 5], CO: [4, 6], EG: [13, 6], SA: [15, 6], QA: [16, 6], MY: [19, 6], PH: [21, 6], BR: [5, 7], NG: [11, 7], KE: [14, 7], SG: [19, 7], ID: [20, 7], CL: [4, 8], AR: [5, 8], ZA: [13, 9], AU: [21, 9], NZ: [23, 10] };
function tileMap(vals, { title, color = '#2c5672', label }) {
  const m = Math.max(1, ...Object.values(vals)); const cells = [];
  for (let y = 0; y < 11; y++) for (let x = 0; x < 24; x++) {
    const c = Object.keys(TILE).find((k) => TILE[k][0] === x && TILE[k][1] === y); const v = c ? vals[c] || 0 : 0;
    cells.push(c ? `<div class="tile ${v ? 'on' : ''}" title="${c}: ${v}" style="${v ? `background:color-mix(in srgb, ${color} ${Math.round(45 + 55 * v / m)}%, #000)` : ''}">${c}</div>` : '<div></div>');
  }
  const list = Object.entries(vals).filter(([, v]) => v).sort((a, b) => b[1] - a[1]);
  const off = list.filter(([k]) => !TILE[k]).map(([k, v]) => k + ' ' + v);
  return `<figure><div class="tiles" role="img" aria-label="${esc(title)}: ${list.map(([k, v]) => k + ' ' + v).join(', ')}">${cells.join('')}</div><figcaption>${esc(label)}${off.length ? ' Not on the tile grid: ' + esc(off.join(', ')) + '.' : ''}</figcaption>${dataTable(title, ['Country', 'Count'], list.map(([k, v]) => [k, v]))}</figure>`;
}
function vMap() {
  const topP = D.provRows.slice(0, 14).map((p) => p.name);
  const authCount = {}; for (const r of D.rows) authCount[r.author] = (authCount[r.author] || 0) + (r.nEp || 0);
  const topA = Object.entries(authCount).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([a]) => a);
  const M = {}; let mx = 1; for (const r of D.rows) for (const e of r.eps || []) { if (!topP.includes(e.prov) || !topA.includes(r.author)) continue; const k = e.prov + '|' + r.author; M[k] = (M[k] || 0) + 1; mx = Math.max(mx, M[k]); }
  const hq = {}, dcs = {}; for (const p of S.snap.providers) { if (p.hq) hq[p.hq] = (hq[p.hq] || 0) + 1; for (const c of p.dc || []) dcs[c] = (dcs[c] || 0) + 1; }
  const U = S.usage?.usage || {}; const wk = (D.usage || []).slice().sort((a, b) => b.tokens - a.tokens).slice(0, 12);
  const apps = (U.apps?.week || []).slice(0, 10); const ts = U.task_spend?.macro_spend || [];
  const asOf = U.models_week?.[0]?.date?.slice(0, 10);
  const cell = (v) => { const f = v / mx; return `<td class="n" style="${v ? `background:color-mix(in srgb, #2c5672 ${Math.round(10 + 80 * f)}%, transparent);${f > 0.45 ? 'color:#fff' : ''}` : ''}">${v || '·'}</td>`; };
  return `<h1>Activity map</h1><p class="lede">Who serves whom, where providers sit, and where the tokens go.</p>
  <h2>Provider by model family</h2><p>Endpoints from the top 14 providers (rows) across the top 12 model authors (columns). Darker means more endpoints. ${modeLine()}.</p>
  <div class="twrap" tabindex="0" role="region" aria-label="Scrollable table"><table><caption>Endpoint count, provider by author</caption><thead><tr><th scope="col">Provider</th>${topA.map((a) => `<th scope="col" class="n">${esc(a)}</th>`).join('')}</tr></thead><tbody>${topP.map((p) => `<tr><th scope="row"><button class="mname" type="button" data-prov="${esc(p)}">${esc(p)}</button></th>${topA.map((a) => cell(M[p + '|' + a] || 0)).join('')}</tr>`).join('')}</tbody></table></div>
  <h2>Where providers are</h2><div class="grid g2"><div class="card">${tileMap(hq, { title: 'Provider headquarters by country', label: 'Headquarters field in the OpenRouter providers API. ' + S.snap.providers.filter((p) => !p.hq).length + ' providers have no HQ listed (GAP).' })}</div>
  <div class="card">${tileMap(dcs, { title: 'Provider datacenter countries', color: '#7a4f0e', label: 'Count of providers listing a datacenter in each country (datacenters field).' })}</div></div>
  <h2>Usage and activity</h2><p>Rankings snapshot crawled server side from <a href="https://openrouter.ai/rankings">openrouter.ai/rankings</a> (not readable from a browser). Week ending ${asOf ? esc(asOf) : GAP}, fetched ${pt(S.usage?.fetched_at)}.</p>
  <div class="grid g2"><figure class="card"><h3 style="margin-top:0">Weekly tokens, top models</h3>${hbars(wk.map((u) => ({ label: short(D.byId.get(u.id)?.name || u.permaslug), value: u.tokens })), { title: 'Weekly tokens by model', fmt: big })}<figcaption>Week over week change is in the data table.</figcaption>${dataTable('Weekly tokens', ['Model', 'Tokens', 'WoW', 'Providers'], wk.map((u) => [esc(u.permaslug), big(u.tokens), u.wow_change == null ? GAP : pct(u.wow_change), D.rows.find((r) => r.id === u.id)?.nProv ?? GAP]))}</figure>
  <figure class="card"><h3 style="margin-top:0">Top apps this week</h3>${hbars(apps.map((a) => ({ label: a.title, value: a.tokens })), { title: 'Top apps by weekly tokens', fmt: big, color: '#7a4f0e' })}${dataTable('Top apps', ['App', 'Tokens'], apps.map((a) => [esc(a.title), big(a.tokens)]))}</figure>
  <figure class="card"><h3 style="margin-top:0">Spend by task, last ${U.task_spend?.window_days ?? 'GAP'} days</h3>${hbars(ts.map((t) => ({ label: t.label, value: t.spendShare })), { title: 'Share of spend by task category', fmt: (v) => pct(v, 1), color: '#1d6b3a' })}${dataTable('Spend share by task', ['Task', 'Share'], ts.map((t) => [esc(t.label), pct(t.spendShare, 1)]))}</figure></div>`;
}

// ---------- TRENDS ----------
function vTrends() {
  const T = S.trends?.series || []; const t = (r) => Date.parse(r.date + 'T12:00:00Z');
  const log = T.filter((r) => r.source === 'compute-price-desk-log'), snaps = T.filter((r) => r.source === 'route-atlas-snapshot');
  const lastLog = log[log.length - 1], firstSnap = snaps[0];
  const gaps = lastLog && firstSnap ? [[t(lastLog) + 864e5, t(firstSnap) - 864e5]] : [];
  const pts = (k) => T.filter((r) => r[k] != null).map((r) => [t(r), r[k]]);
  const hw = S.hardware?.series || {}; const chips = ['H100 SXM', 'H200', 'B200', 'MI300X'];
  const cols = ['#2c5672', '#7a4f0e', '#1d6b3a', '#a3261b'];
  const legend = (names) => `<div class="legend">${names.map(([n, c]) => `<span><span class="sw" style="background:${c}"></span>${esc(n)}</span>`).join('')}</div>`;
  return `<h1>Trend paths</h1><p class="lede">Catalog size and prices over time from two sourced series. Where no pull exists, the chart says GAP instead of drawing a line.</p>
  <p class="note">Oct 12 to Nov 18, 2026: David's Compute Price Desk daily pull of the OpenRouter models API. Dec 4, 2026 onward: this site's snapshots. Nov 19 to Dec 3: ${GAP}, no pull.</p>
  <figure class="card"><h3 style="margin-top:0">Models listed on OpenRouter</h3>${lines([{ name: 'Models', color: '#2c5672', points: pts('models') }], { title: 'Models listed over time', gapRanges: gaps })}${dataTable('Models listed', ['Date', 'Models', 'Source'], T.map((r) => [r.date, r.models ?? GAP, r.source]))}</figure>
  <div class="grid g2" style="margin-top:16px"><figure class="card"><h3 style="margin-top:0">Median list price, paid models ($/M)</h3>${lines([{ name: 'Input', color: '#2c5672', points: pts('median_prompt') }, { name: 'Output', color: '#7a4f0e', points: pts('median_completion') }], { title: 'Median input and output price per million tokens', gapRanges: gaps, yfmt: (v) => '$' + v.toFixed(2), yzero: true })}${legend([['Input', '#2c5672'], ['Output', '#7a4f0e']])}${dataTable('Median price', ['Date', 'Input', 'Output'], T.map((r) => [r.date, r.median_prompt ?? GAP, r.median_completion ?? GAP]))}</figure>
  <figure class="card"><h3 style="margin-top:0">Free models (output price 0)</h3>${lines([{ name: 'Free', color: '#1d6b3a', points: pts('free_models') }], { title: 'Free models over time', gapRanges: gaps })}${dataTable('Free models', ['Date', 'Free'], T.map((r) => [r.date, r.free_models ?? GAP]))}</figure></div>
  <h2>Providers and endpoints</h2><p>Live providers and model-provider pairs exist only from this site's snapshots (from Dec 4, 2026). Earlier: ${GAP}.</p>
  <div class="kpis">${snaps.map((r) => `<div class="kpi"><div class="v">${r.live_providers}</div><div class="l">Live providers</div><div class="s">${esc(r.stamp)}</div></div><div class="kpi"><div class="v">${fmtInt(r.model_provider_pairs)}</div><div class="l">Model-provider pairs</div><div class="s">${esc(r.stamp)}</div></div>`).join('')}</div>
  <h2>GPU rental price path</h2><p>Median of each provider's lowest on-demand price, USD per GPU hour, from David's Compute Price Desk log (${fmtInt(S.hardware?.log_rows)} rows, ${S.hardware?.chips_in_log ?? GAP} chips, ${esc(S.hardware?.first_date)} to ${esc(S.hardware?.last_date)}). After ${esc(S.hardware?.last_date)}: ${GAP}.</p>
  <figure class="card">${lines(chips.map((c, i) => ({ name: c, color: cols[i], points: (hw[c] || []).map((p) => [Date.parse(p[0] + 'T12:00:00Z'), p[1]]) })), { title: 'GPU median rental price per hour', yfmt: (v) => '$' + v.toFixed(2) })}${legend(chips.map((c, i) => [c, cols[i]]))}${dataTable('GPU median $/hr', ['Date', ...chips], (hw['H100 SXM'] || []).map((p) => [p[0], ...chips.map((c) => (hw[c]?.find((x) => x[0] === p[0])?.[1] ?? 'GAP'))]))}</figure>`;
}

// ---------- OPPORTUNITIES ----------
function hfGaps(hfModels) {
  const orHF = new Set(D.rows.map((r) => (r.hf || '').toLowerCase()).filter(Boolean));
  const norm = (s) => s.toLowerCase().replace(/.*\//, '').replace(/instruct|gguf/g, '').replace(/[-_.\s]/g, '');
  const orNames = new Set(D.rows.map((r) => norm(r.id)));
  return hfModels.filter((m) => ['text-generation', 'image-text-to-text', 'any-to-any'].includes(m.pipeline_tag) && !/gguf|awq|gptq|mlx|-fp8|bnb/i.test(m.id))
    .map((m) => ({ ...m, onOR: orHF.has(m.id.toLowerCase()) || orNames.has(norm(m.id)) }));
}
function hfBlock(hf) {
  if (!hf) return `<p>${GAP} Hugging Face data unavailable.</p>`;
  const rows = hfGaps(hf.models).slice(0, 15);
  return `<p class="sm">${hf.live ? 'Live from the Hugging Face API' : 'Snapshot'} · ${pt(hf.fetched_at)}</p>` + table({ id: 'hft', caption: 'Hugging Face trending models and OpenRouter listing status (heuristic match)', rows, cols: [{ k: 'id', label: 'Model', cell: (m) => `<a href="https://huggingface.co/${esc(m.id)}">${esc(m.id)}</a>` }, { k: 'c', label: 'Created', num: 1, cell: (m) => dayShort(m.createdAt) }, { k: 'l', label: 'Likes', num: 1, hideS: 1, cell: (m) => fmtInt(m.likes) }, { k: 'lic', label: 'License', hideS: 1, cell: (m) => esc(m.license || '') }, { k: 'o', label: 'On OpenRouter', cell: (m) => m.onOR ? '<span class="tag ok">listed</span>' : '<span class="tag warn">not found</span>' }] });
}
function vOpps() {
  const perf = new Map(D.perf.map((p) => [p.id, p])); const tok = new Map(D.usage.map((u) => [u.id, u]));
  const single = D.rows.filter((r) => r.ow && r.nProv === 1 && !r.id.endsWith(':free')).map((r) => ({ ...r, req: perf.get(r.id)?.request_count ?? null, tok: tok.get(r.id)?.tokens ?? null }))
    .sort((a, b) => (b.tok ?? -1) - (a.tok ?? -1) || (b.req ?? -1) - (a.req ?? -1) || b.created - a.created);
  const grow = D.usage.filter((u) => u.wow_change != null).sort((a, b) => b.wow_change - a.wow_change).slice(0, 10);
  const spread = D.rows.filter((r) => r.spread && r.nProv >= 3).sort((a, b) => b.spread - a.spread).slice(0, 10);
  const weak = D.rows.filter((r) => r.eps && r.eps.some((e) => e.u1d != null && e.u1d < 95)).map((r) => ({ ...r, nWeak: r.eps.filter((e) => e.u1d != null && e.u1d < 95).length })).sort((a, b) => b.nWeak - a.nWeak).slice(0, 8);
  const mcol = { k: 'm', label: 'Model', cell: (r) => mbtn(r) };
  return `<h1>Growth and overlooked opportunities</h1><p class="lede">Where supply trails demand, where demand is moving, and where providers leave money or trust on the table. Every row comes from the public API or the crawled rankings. ${modeLine()}.</p>
  <h2>1. Open-weight models with one provider</h2><p>${single.length} open-weight models have exactly one provider. Sorted by weekly tokens, then requests, from the rankings snapshot. This is the supply gap bounty list.</p>
  ${table({ id: 'op1', caption: 'Open-weight, single-provider models', rows: single, limit: 15, cols: [mcol, { k: 'p', label: 'Only provider', cell: (r) => esc(r.provs[0]) }, { k: 't', label: 'Weekly tokens', num: 1, cell: (r) => r.tok == null ? '·' : big(r.tok) }, { k: 'q', label: 'Requests', num: 1, hideS: 1, cell: (r) => r.req == null ? '·' : big(r.req) }, { k: 'c', label: 'Listed', num: 1, cell: (r) => dayShort(r.created) }] })}
  <h2>2. Fastest growers this week</h2><p>Models by week over week token change (rankings top 20 only), with provider counts. Growth plus few providers means the next launch-kit target.</p>
  ${table({ id: 'op2', caption: 'Week over week token growth', rows: grow, cols: [{ k: 'm', label: 'Model', cell: (u) => u.id ? mbtn(D.byId.get(u.id)) : esc(u.permaslug) }, { k: 'w', label: 'WoW', num: 1, cell: (u) => (u.wow_change >= 0 ? '+' : '') + pct(u.wow_change) }, { k: 't', label: 'Tokens', num: 1, cell: (u) => big(u.tokens) }, { k: 'p', label: 'Providers', num: 1, cell: (u) => D.rows.find((r) => r.id === u.id)?.nProv ?? GAP }] })}
  <h2>3. Hugging Face hits not on OpenRouter</h2><p>Trending text and multimodal models on Hugging Face, matched against OpenRouter's hugging_face_id and model names. The match is a heuristic; check by hand.</p><div id="hfout">${hfBlock(S.hf)}</div>
  <h2>4. Widest price spread across providers</h2><p>Models with three or more providers, ranked by highest over lowest input price. A wide spread is where the full-cost router reshuffles share fastest. More in <a href="#market/pricing">Price spread</a>.</p>
  ${table({ id: 'op4', caption: 'Input price spread', rows: spread, cols: [mcol, { k: 's', label: 'Spread', num: 1, cell: (r) => r.spread.toFixed(1) + 'x' }, { k: 'lo', label: 'Low', num: 1, cell: (r) => price(r.pmin) }, { k: 'hi', label: 'High', num: 1, cell: (r) => price(r.pmax) }, { k: 'n', label: 'Providers', num: 1, cell: (r) => r.nProv }] })}
  <h2>5. Reliability coaching list</h2><p>Models where at least one endpoint shows under 95% one-day uptime. Providers are not named here; the scorecard goes to them privately.</p>
  ${table({ id: 'op5', caption: 'Endpoints under 95% one-day uptime', rows: weak, cols: [mcol, { k: 'w', label: 'Endpoints under 95%', num: 1, cell: (r) => r.nWeak }, { k: 'n', label: 'Of', num: 1, cell: (r) => r.nEp }] })}`;
}

// ---------- MARKET ----------
function predictions(n) {
  const P = S.briefing?.predictions || []; if (!P.length) return `<p>${GAP} no predictions in briefing.json.</p>`;
  return P.slice(0, n || P.length).map((p) => `<div class="story"><p><span class="tag pred">PREDICTION</span> <span class="tag">confidence ${esc(p.confidence)}</span> <span class="tag">${esc(p.horizon)}</span></p><h3>${esc(p.claim)}</h3><p>${esc(p.rationale)}</p><div class="by">Sources: ${p.sources.map((u, i) => `<a href="${esc(u)}" aria-label="Source ${i + 1} for this prediction">${i + 1}</a>`).join(' · ')}</div></div>`).join('');
}
function signals(list) { return list.map((s) => `<div class="story"><p><span class="tag sig">SIGNAL</span> <span class="tag">${esc(s.category)}</span> <span class="sm num">${esc(s.date)}</span></p><h3><a href="${esc(s.source_url)}">${esc(s.title)}</a></h3><p>${esc(s.summary)}</p><div class="by">${esc(s.source_name)}</div></div>`).join(''); }
function vMarket(sub) {
  const B = S.briefing || {}; const head = `<h1>Stay ahead of the market</h1><p class="lede">Track the AI and inference ecosystem: emerging models, hardware accelerators, competitive pricing and market shifts.</p>${subnav('market', sub)}`;
  const bstamp = `<p class="sm">Briefing ${esc(B.date || 'GAP')}, written ${pt(B.generated_at)}. A daily routine refreshes <a href="api/briefing.json">briefing.json</a>.</p>`;
  if (sub === 'news') {
    const sig = (B.signals || []).slice().sort((a, b) => b.date.localeCompare(a.date));
    return head + bstamp + `<div class="t2"><div><h2>Startup and market news</h2>${signals(sig)}</div><div><h2>Drops</h2>${(B.drops || []).map((d) => `<div class="story"><h3><a href="${esc(d.source_url)}">${esc(d.name)}</a></h3><p class="sm">${esc(d.author)} · ${esc(d.date)} · open weight: ${esc(String(d.open_weight))} · ${d.openrouter_id ? orLink(d.openrouter_id, 'on OpenRouter') : '<span class="tag warn">not on OpenRouter</span>'}</p></div>`).join('')}
    <h2>Pricing moves</h2>${(B.pricing_moves || []).map((p) => `<div class="story"><h3>${esc(p.model)}</h3><p class="num">${esc(p.field)}: ${p.from_usd_per_m == null ? 'GAP' : '$' + p.from_usd_per_m} → ${p.to_usd_per_m == null ? 'GAP' : '$' + p.to_usd_per_m} per M</p><p class="sm">${esc(p.window)} · ${esc(p.note || '')} · <a href="${esc(p.source_url)}">source</a></p></div>`).join('')}</div></div>`;
  }
  if (sub === 'compute') {
    const H = S.hardware; const cat = (H?.catalog || []).filter((c) => c.section === 'datacenter');
    const usd = (v) => v == null ? GAP : '$' + v.toFixed(2);
    return head + `<h2>GPU rental prices</h2><p>From David's Compute Price Desk log: ${fmtInt(H?.log_rows)} rows across ${H?.chips_in_log ?? GAP} chips, ${esc(H?.first_date)} to ${esc(H?.last_date)}, retrieved ${esc(H?.retrieved_at)}. ${esc(H?.method)} Newer than ${esc(H?.last_date)}: ${GAP}.</p>
    ${table({ id: 'gpu', caption: 'USD per GPU hour, datacenter chips', rows: cat, cols: [{ k: 'c', label: 'Chip', cell: (c) => `${esc(c.chip)}<div class="sm">${esc(c.vendor)} · ${esc(c.arch || '')}</div>` }, { k: 'n', label: 'Providers', num: 1, cell: (c) => c.n_providers || GAP }, { k: 'lo', label: 'Low', num: 1, cell: (c) => usd(c.low) }, { k: 'md', label: 'Median', num: 1, cell: (c) => usd(c.median) }, { k: 'hi', label: 'High', num: 1, hideS: 1, cell: (c) => usd(c.high) }, { k: 'gb', label: '$/GB HBM hr', num: 1, hideS: 1, cell: (c) => c.usd_per_gb_hbm_hr == null ? GAP : '$' + c.usd_per_gb_hbm_hr.toFixed(3) }, { k: 's', label: 'Source', hideS: 1, cell: (c) => c.source_url ? `<a href="${esc(c.source_url.split(' ')[0])}">getdeploying</a>` : GAP }] })}
    <h3>Indices</h3><ul>${(H?.indices || []).map((i) => `<li>${esc(i.chip)}: $${esc(i.price)}/hr, ${esc(i.source)}, as of ${esc(i.as_of)} · <a href="${esc(i.url)}">source</a></li>`).join('')}</ul>
    <h2>Accelerators beyond GPUs</h2><p>TPU, Trainium, Groq, Cerebras and SambaNova do not show per-hour rental prices in the log: price ${GAP}. Latest sourced status:</p>
    ${table({ id: 'acc', caption: 'Accelerator news', rows: B.hardware || [], cols: [{ k: 'n', label: 'System', cell: (h) => `<a href="${esc(h.source_url)}">${esc(h.name)}</a>` }, { k: 'v', label: 'Vendor', cell: (h) => esc(h.vendor) }, { k: 'k', label: 'Kind', hideS: 1, cell: (h) => esc(h.kind) }, { k: 's', label: 'Status', cell: (h) => esc(h.status) }, { k: 'd', label: 'Date', num: 1, cell: (h) => esc(h.date) }] })}
    <h2>Token prices across providers</h2><p>The inference side of compute pricing lives in <a href="#market/pricing">Price spread</a>: the same model priced by every provider that serves it.</p>`;
  }
  if (sub === 'pricing') {
    const min = ui.spread.min; const rows = D.rows.filter((r) => r.spread && r.nProv >= min).sort((a, b) => b.spread - a.spread);
    return head + `<h2>Per-model price spread across providers</h2><p>Same model, different providers, different prices. Spread is highest over lowest endpoint price (USD per million tokens). ${modeLine()}.</p>
    <div class="ctl"><div class="seg" role="group" aria-label="Minimum providers">${[2, 3, 5, 10].map((k) => `<button type="button" data-min="${k}" aria-pressed="${min === k}">${k}+ providers</button>`).join('')}</div></div>
    ${table({ id: 'spr', caption: rows.length + ' models with ' + min + ' or more providers', rows, limit: 80, cols: [{ k: 'm', label: 'Model', cell: (r) => mbtn(r) }, { k: 'n', label: 'Providers', num: 1, cell: (r) => r.nProv }, { k: 'lo', label: 'Input low', num: 1, cell: (r) => price(r.pmin) }, { k: 'hi', label: 'Input high', num: 1, cell: (r) => price(r.pmax) }, { k: 's', label: 'Spread', num: 1, cell: (r) => r.spread.toFixed(1) + 'x' }, { k: 'cs', label: 'Output spread', num: 1, hideS: 1, cell: (r) => r.cspread ? r.cspread.toFixed(1) + 'x' : '·' }] })}
    <p class="note">The new router scores effective price (cache, output and errors included), not list input price. A low input price with no cache discount and a high output price can lose. See Scenario 3 in the <a href="#playbook">Playbook</a>.</p>`;
  }
  if (sub === 'betting') {
    const PM = S.markets; if (!PM) return head + `<p>${GAP} prediction market snapshot missing.</p>`;
    const order = ['compute', 'inference', 'hardware', 'labs', 'datacenters'];
    const vol = (m) => m.volume_usd != null ? '$' + big(m.volume_usd) : m.volume_contracts != null ? big(m.volume_contracts) + ' contracts' : m.volume_mana != null ? big(m.volume_mana) + ' mana' : 'GAP';
    return head + `<h2>Markets are betting</h2><p>Prices from Polymarket and Kalshi (real money) and Manifold (play money), fetched ${pt(PM.fetched_at)}. ${esc(PM.note)} Keyword grouping by this site.</p>
    ${order.map((g) => { const all = PM.markets.filter((m) => m.group === g); const ms = all.slice(0, 10); return `<section><h3>${esc(PM.groups[g])} <span class="sm">${all.length} markets</span></h3>${ms.length ? ms.map((m) => `<div class="mk"><div><div class="q"><a href="${esc(m.url)}">${esc(m.question)}</a></div><div class="sm">${esc(m.venue)} · closes ${esc(m.close || 'GAP')} · volume ${vol(m)}</div></div><div class="p">${m.probability == null ? GAP : Math.round(m.probability * 100) + '%'}</div><div class="meter" aria-hidden="true"><i style="width:${(m.probability || 0) * 100}%"></i></div></div>`).join('') : `<p>${GAP} no open markets matched.</p>`}</section>`; }).join('')}
    <p class="sm">Full list: <a href="api/prediction-markets.json">/api/prediction-markets.json</a>. Probabilities are what traders pay, not this site's forecast.</p>`;
  }
  if (sub === 'opensource') {
    const now = nowS(); const ow = D.rows.filter((r) => r.ow && r.created > now - 30 * DAY).sort((a, b) => b.created - a.created);
    return head + `<h2>Open-weight drops on OpenRouter, last 30 days</h2>${table({ id: 'osd', caption: ow.length + ' open-weight models listed in the last 30 days', rows: ow, cols: [{ k: 'm', label: 'Model', cell: (r) => mbtn(r) }, { k: 'a', label: 'Author', cell: (r) => esc(r.author) }, { k: 'd', label: 'Listed', num: 1, cell: (r) => dayShort(r.created) }, { k: 'n', label: 'Providers', num: 1, cell: (r) => r.nProv ?? GAP }] })}
    <h2>Hugging Face trending</h2><div id="hfout">${hfBlock(S.hf)}</div>`;
  }
  return head + bstamp + `<div class="t2"><div><h2>What's next</h2><p class="note">PREDICTION items are speculation written by David's agent, each with a confidence and sources. SIGNAL items are sourced facts.</p>${predictions()}</div><div><h2>Signals behind them</h2>${signals((B.signals || []).slice(0, 6))}</div></div>`;
}

// ---------- INFRA ----------
const TAGC = (t) => t === 'LIVE' ? 'ok' : t === 'CLAIM' ? 'warn' : t === 'GAP' ? 'gap' : '';
function vCapex(head) {
  const C = S.capex; if (!C) return head + `<p>${GAP}</p>`;
  const colors = { MSFT: '#2c5672', GOOGL: '#1d6b3a', AMZN: '#7a4f0e', META: '#6b3fa0', ORCL: '#a3261b' };
  const qk = (e) => { const d = new Date(e + 'T00:00:00Z'); return d.getUTCFullYear() + ' Q' + Math.ceil((d.getUTCMonth() + 1) / 3); };
  const keys = [...new Set(C.companies.flatMap((c) => c.quarters.map((q) => qk(q.end))))].sort().filter((k) => k >= '2024');
  const items = keys.map((k) => { const parts = C.companies.map((c) => ({ name: c.ticker, color: colors[c.ticker], v: c.quarters.find((q) => qk(q.end) === k)?.usd_bn ?? null })); return { label: k.slice(2).replace(' ', ''), value: parts.reduce((a, p) => a + (p.v || 0), 0), parts: parts.map((p) => ({ ...p, v: p.v || 0 })), raw: parts }; });
  const last = keys[keys.length - 1]; const missing = C.companies.filter((c) => !c.quarters.some((q) => qk(q.end) === last)).map((c) => c.ticker);
  return head + `<h2>Hyperscaler capex by quarter</h2><p>Cash paid for property and equipment from 10-Q and 10-K filings via SEC EDGAR XBRL, USD billions. Quarters bucketed by fiscal quarter end month (Oracle's fiscal quarters end in Feb, May, Aug and Nov). Fetched ${pt(C.fetched_at)}.${missing.length ? ` ${esc(last)} not yet filed for ${esc(missing.join(', '))}: ${GAP}.` : ''}</p>
  <figure class="card">${vbars(items, { title: 'Quarterly capex, five hyperscalers stacked' , fmt: (v) => '$' + Math.round(v) + 'B' })}<div class="legend">${C.companies.map((c) => `<span><span class="sw" style="background:${colors[c.ticker]}"></span>${esc(c.name)}</span>`).join('')}</div>
  ${dataTable('Quarterly capex USD bn', ['Quarter', ...C.companies.map((c) => c.ticker), 'Total'], items.map((it, i) => [keys[i], ...it.raw.map((p) => p.v == null ? 'GAP' : p.v.toFixed(1)), it.value.toFixed(1)]))}</figure>
  <h3>Filings</h3><ul>${C.companies.map((c) => { const q = c.quarters[c.quarters.length - 1]; return `<li>${esc(c.name)}: $${q.usd_bn.toFixed(1)}B in the quarter ending ${esc(q.end)} (${esc(q.form)}, filed ${esc(q.filed)}) · <a href="${esc(q.source_url)}">filing</a> · <a href="${esc(c.facts_url)}">XBRL facts</a></li>`; }).join('')}</ul>`;
}
function vDC(head) {
  const X = S.dc; if (!X) return head + `<p>${GAP}</p>`;
  const yrs = Object.entries(X.announced_mw_by_year);
  const v = (o) => o && o.value != null ? `${o.unit === 'count' ? fmtInt(o.value) : o.value + (o.unit === 'GW' ? ' GW' : o.unit === 'USD bn' ? ' $B' : '')} <span class="tag ${TAGC(o.tag)}">${esc(o.tag)}</span>` : GAP;
  return head + `<h2>Data center capacity and compute deals</h2><p>${esc(X.source)}. ${esc(X.note)}</p>
  <div class="grid g2"><figure class="card"><h3 style="margin-top:0">Capacity in announced compute deals</h3>${vbars(yrs.map(([y, o]) => ({ label: y, value: o.mw, parts: [{ v: o.mw - o.sovereign_mw, color: '#2c5672' }, { v: o.sovereign_mw, color: '#7a4f0e' }] })), { title: 'Announced deal capacity by year, commercial and sovereign', fmt: (x) => (x / 1000).toFixed(0) + ' GW', height: 200 })}<div class="legend"><span><span class="sw" style="background:#2c5672"></span>Commercial</span><span><span class="sw" style="background:#7a4f0e"></span>Sovereign party</span></div><figcaption>Deals with a stated MW only. Headline maximums. 2026 runs to the dataset pull (Oct 15, 2026).</figcaption>${dataTable('Announced MW by year', ['Year', 'MW', 'Sovereign MW', 'Deals'], yrs.map(([y, o]) => [y, fmtInt(o.mw), fmtInt(o.sovereign_mw), o.deals]))}</figure>
  <div class="card"><h3 style="margin-top:0">Capacity and GPUs by player</h3>${table({ id: 'pl', caption: 'Active and contracted GW, GPUs, backlog. LIVE filed, CLAIM stated, GAP not disclosed.', rows: X.players, cols: [{ k: 'p', label: 'Player', cell: (p) => esc(p.player) }, { k: 'a', label: 'Active', cell: (p) => v(p.active_gw) }, { k: 'c', label: 'Contracted', cell: (p) => v(p.contracted_gw) }, { k: 'g', label: 'GPUs', hideS: 1, cell: (p) => v(p.gpus) }, { k: 'b', label: 'Backlog', hideS: 1, cell: (p) => v(p.backlog_rpo) }] })}</div></div>
  <h2>Deals</h2>${table({ id: 'deals', caption: X.deals.length + ' compute deals, newest first', rows: X.deals, limit: 40, cols: [{ k: 'd', label: 'Date', cell: (d) => esc(d.date) }, { k: 'b', label: 'Buyer → seller', cell: (d) => `${esc(d.buyer)} → ${esc(d.seller)}${d.sovereign ? ' <span class="tag pred">sovereign</span>' : ''}` }, { k: 't', label: 'Type', hideS: 1, cell: (d) => esc(d.type.replace(/_/g, ' ')) }, { k: 'mw', label: 'MW', num: 1, cell: (d) => d.capacity_mw == null ? '·' : fmtInt(d.capacity_mw) }, { k: 'a', label: 'Accelerators', num: 1, hideS: 1, cell: (d) => d.accelerators == null ? '·' : fmtInt(d.accelerators) }, { k: 'v', label: '$B', num: 1, cell: (d) => d.value_usd_bn ?? '·' }, { k: 's', label: 'Source', cell: (d) => `<a href="${esc(d.source_url)}">${esc(d.tag)}</a>` }] })}
  <p class="sm">Full data: <a href="api/datacenters.json">/api/datacenters.json</a></p>`;
}
function vSov(head) {
  const V = S.sov; if (!V) return head + `<p>${GAP}</p>`;
  const w = 640, h = 420, l = 60, r = 20, t = 20, b = 50; const X = (x) => l + x * (w - l - r), Y = (y) => t + (1 - y) * (h - t - b);
  const pts = V.labs.map((lb) => { const rr = 6 + Math.sqrt(lb.models); const cx = X(lb.sovereign_share_deals), cy = Y(lb.open_weight_share); const right = cx > w - 140; return `<g><circle cx="${cx}" cy="${cy}" r="${rr}" style="fill:${hue(lb.org)};fill-opacity:.8"/><text x="${right ? cx - rr - 4 : cx + rr + 4}" y="${cy + 4}" text-anchor="${right ? 'end' : 'start'}" style="fill:var(--ink);font-size:12px">${esc(lb.org)}</text></g>`; }).join('');
  const quad = (x, y, s) => `<text x="${x}" y="${y}" style="font-weight:600;fill:var(--faint)">${s}</text>`;
  const bc = Object.entries(V.by_country).filter(([k]) => k !== 'GAP').slice(0, 7);
  const pg = {}; for (const [k, o] of Object.entries(V.provider_geo)) pg[k] = o.datacenters;
  return head + `<h2>Sovereign vs commercial, open vs closed</h2><p>${esc(V.note)}</p>
  <figure class="card"><svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Scatter of labs by sovereign share of compute deals and open-weight share of OpenRouter models. ${esc(V.labs.map((x) => `${x.org}: ${pct(x.sovereign_share_deals)} sovereign, ${pct(x.open_weight_share)} open`).join('; '))}"><rect x="${l}" y="${t}" width="${w - l - r}" height="${h - t - b}" fill="none" style="stroke:var(--line2)"/><line class="axis" x1="${X(0.5)}" x2="${X(0.5)}" y1="${t}" y2="${h - b}"/><line class="axis" x1="${l}" x2="${w - r}" y1="${Y(0.5)}" y2="${Y(0.5)}"/>
  ${quad(l + 8, t + 16, 'Commercial, open')}${quad(X(0.5) + 8, t + 16, 'Sovereign, open')}${quad(l + 8, h - b - 8, 'Commercial, closed')}${quad(X(0.5) + 8, h - b - 8, 'Sovereign, closed')}
  <text x="${(l + w - r) / 2}" y="${h - 14}" text-anchor="middle">Share of disclosed compute deals with a state-backed party →</text><text transform="rotate(-90)" x="${-(t + h - b) / 2}" y="18" text-anchor="middle">Open-weight share of models on OpenRouter →</text>${pts}</svg>
  <figcaption>Dot size grows with the number of models on OpenRouter. Labs shown appear in both the deal dataset and the catalog.</figcaption>
  ${dataTable('Lab placement', ['Lab', 'Deals', 'Sovereign deals', 'Announced MW', 'Models on OpenRouter', 'Open-weight share'], V.labs.map((x) => [esc(x.org), x.deals, x.sovereign_deals, fmtInt(x.announced_mw), x.models, pct(x.open_weight_share)]))}</figure>
  <div class="grid g2" style="margin-top:16px"><figure class="card"><h3 style="margin-top:0">Open vs closed models by author country</h3>${hbars(bc.flatMap(([k, o]) => [{ label: k + ' open weight', value: o.open, color: '#1d6b3a' }, { label: k + ' proprietary', value: o.closed, color: '#2c5672' }]), { title: 'Open-weight and proprietary models by author country' })}<figcaption>Author countries curated by this site. ${V.by_country.GAP ? (V.by_country.GAP.open + V.by_country.GAP.closed) + ' models have an unknown author country (GAP).' : ''} Endpoint counts are in the data table.</figcaption>${dataTable('By country', ['Country', 'Open', 'Closed', 'Open endpoints', 'Closed endpoints'], Object.entries(V.by_country).map(([k, o]) => [k, o.open, o.closed, o.open_endpoints, o.closed_endpoints]))}</figure>
  <div class="card"><h3 style="margin-top:0">World map: where OpenRouter providers run</h3>${tileMap(pg, { title: 'Countries where OpenRouter providers list datacenters', label: 'Providers listing a datacenter per country (OpenRouter providers API).' })}</div></div>
  <h3>State-backed parties</h3><ul>${V.sovereign_entities.map((s) => `<li><b>${esc(s.org)}</b> (${esc(s.country)}): ${esc(s.basis)}</li>`).join('')}</ul>
  ${table({ id: 'sovd', caption: 'Deals with a state-backed party', rows: V.sovereign_deals, cols: [{ k: 'd', label: 'Date', cell: (d) => esc(d.date) }, { k: 'b', label: 'Deal', cell: (d) => `${esc(d.buyer)} → ${esc(d.seller)}` }, { k: 'mw', label: 'MW', num: 1, cell: (d) => d.capacity_mw == null ? '·' : fmtInt(d.capacity_mw) }, { k: 's', label: 'Source', cell: (d) => `<a href="${esc(d.source_url)}">${esc(d.tag)}</a>` }] })}`;
}
function vInfra(sub) {
  const head = `<h1>Infra and capex</h1><p class="lede">The compute under the tokens: hyperscaler capex, data center capacity and who controls it.</p>${subnav('infra', sub)}`;
  return sub === 'capex' ? vCapex(head) : sub === 'datacenters' ? vDC(head) : vSov(head);
}

// ---------- PLAYBOOK ----------
const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`/g, '').replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2">$1</a>');
function vPlaybook() {
  const P = S.playbook; if (!P) return `<p>${GAP}</p>`;
  return `<h1>Provider Acceleration playbook</h1><p class="lede">How I would grow OpenRouter's providers after they sign: tiers, incentives tied to the full-cost router, marketing programs and a 30/60/90. Thresholds marked EXAMPLE are placeholders until OpenRouter's internal numbers are in hand.</p>
  <h2>Tiers ${EX}</h2>${table({ id: 'tiers', caption: 'Provider tiers. Thresholds labeled EXAMPLE or GAP.', rows: P.tiers, cols: [{ k: 't', label: 'Tier', cell: (t) => `<b>${esc(t.tier)}</b>` }, { k: 'w', label: 'Who', cell: (t) => esc(t.who) }, { k: 'e', label: 'Entry', hideS: 1, cell: (t) => md(t.entry) }, { k: 'g', label: 'What they get', cell: (t) => md(t.gets) }, { k: 'x', label: 'Graduation', cell: (t) => md(t.graduation) }] })}
  <p class="note">${md(P.tier_rules)}</p>
  <h2>Incentives</h2><p>${md(P.incentive_principle)}</p><ol class="pe">${P.incentives.map((i) => `<li>${md(i)}</li>`).join('')}</ol><p class="note">${md(P.not_to_do)}</p>
  <h2>Marketing programs</h2><ul class="pe">${P.marketing.map((i) => `<li>${md(i)}</li>`).join('')}</ul>
  <h2>Worked scenarios</h2>${P.scenarios.map((s) => `<details class="card" style="margin:8px 0"><summary style="cursor:pointer;min-height:44px;display:flex;align-items:center"><b>${esc(s.title)}</b></summary><div class="pe"><p>${md(s.body).replace(/EXAMPLE DATA/g, '<span class="tag ex">EXAMPLE DATA</span>').replace(/\n\n/g, '</p><p>').replace(/\n- /g, '<br>· ')}</p></div></details>`).join('')}
  <h2>30/60/90</h2><ul class="pe">${P.plan_30_60_90.map((i) => `<li>${md(i)}</li>`).join('')}</ul>
  <h2>How this maps to the role</h2><div class="grid g3">${[['Own post-onboarding growth', 'Tiers with graduation rules, from Launch to a dedicated Partner Development Manager.'], ['Scaled programs and incentives', 'Day-0 launch slots, funded launch discounts, supply gap bounties, cache readiness. All measured with Finance.'], ['Partner insights', 'Monthly scorecards built from the same public data on this site, plus internal error and revenue data.'], ['Expand paid usage and model families', 'Launch kit on every drop, tracked as time to the fifth provider.'], ['Work across teams', 'Product and Eng on router signals, Provider Ops on the launch calendar, Marketing on spotlights, Finance on incentive ROI.']].map(([t, d]) => `<div class="card"><h3 style="margin-top:0">${t}</h3><p style="font-size:14px;color:var(--muted)">${d}</p></div>`).join('')}</div>
  <p class="sm">Source: ${esc(P.source)}.</p>`;
}

// ---------- API ----------
function vApi() {
  const base = location.origin + location.pathname.replace(/index\.html$/, '');
  const eps = [['models', 'Every model with endpoint count, providers and price spread'], ['providers', 'Every live provider with endpoints, models served, sole-provider models, uptime'], ['snapshot-latest', 'Full catalog: models, providers and every endpoint (about 0.5 MB)'], ['trends', 'Time series: models listed, median prices, free models, providers'], ['briefing', 'Daily signals and predictions (schema in docs/briefing-schema.md)'], ['prediction-markets', 'Polymarket, Kalshi and Manifold markets on compute, chips, labs and data centers'], ['hardware', 'GPU rental price catalog and daily medians'], ['capex', 'Hyperscaler quarterly capex from SEC filings'], ['datacenters', 'Compute deals, capacity and player GW'], ['sovereign', 'Sovereign vs commercial and open vs closed map data'], ['index', 'This catalog']];
  const curl = `curl -s ${base}api/models.json | jq '.models[] | select(.open_weight and .endpoints == 1) | .id'`;
  const js = `const r = await fetch('${base}api/providers.json');\nconst { providers } = await r.json();\nconsole.table(providers.slice(0, 10).map(p => ({ name: p.name, endpoints: p.endpoints, sole: p.sole_provider_models.length })));`;
  const live = `curl -s https://openrouter.ai/api/v1/models/z-ai/glm-5.4/endpoints | jq '.data.endpoints[] | {provider_name, pricing}'`;
  return `<h1>Developer API</h1><p class="lede">Static JSON served from this site. No key, CORS open, refreshed by the daily snapshot job. Check OpenRouter's terms before reusing OpenRouter-derived data.</p>
  ${table({ id: 'apit', caption: 'Endpoints. Base URL ' + base + 'api/', rows: eps, cols: [{ k: 'e', label: 'Endpoint', cell: (e) => `<a href="api/${e[0]}.json"><code>/api/${e[0]}.json</code></a>` }, { k: 'd', label: 'What it returns', cell: (e) => esc(e[1]) }] })}
  <h2>Examples</h2><h3>curl: open-weight models with one provider</h3>${copyBtn(curl)}<pre tabindex="0">${esc(curl)}</pre>
  <h3>JavaScript: top providers</h3>${copyBtn(js)}<pre tabindex="0">${esc(js)}</pre>
  <h3>Straight from OpenRouter, live</h3>${copyBtn(live)}<pre tabindex="0">${esc(live)}</pre>
  <h2>OpenRouter's own API</h2><ul><li><a href="https://openrouter.ai/docs/api-reference/overview">API reference</a></li><li><a href="https://openrouter.ai/docs/api-reference/list-available-models">List models</a> · <a href="https://openrouter.ai/api/v1/models">/api/v1/models</a></li><li><a href="https://openrouter.ai/api/v1/providers">/api/v1/providers</a> · endpoints per model at <code>/api/v1/models/{author}/{slug}/endpoints</code></li><li><a href="https://openrouter.ai/docs/guides/providers/integration.md">Provider integration guide</a></li><li><a href="https://openrouter.ai/blog/announcements/how-we-rebuilt-provider-routing/">How we rebuilt provider routing</a></li></ul>
  <p class="sm">Source and crawlers: <a href="https://github.com/davidtphung/route-atlas">github.com/davidtphung/route-atlas</a> (tools/snapshot.py, build_api.py, markets.py, capex.py, datacenters.py).</p>`;
}

// ---------- ABOUT ----------
function vAbout() {
  return `<h1>About this atlas</h1><p class="lede">I built Route Atlas to show how I would run Provider Acceleration at OpenRouter: start from the data every provider can see, find the gaps, and build programs that close them.</p>
  <h2>Data and freshness</h2><ul class="pe"><li><b>Live:</b> on load, the page reads <a href="https://openrouter.ai/api/v1/models">/models</a>, <a href="https://openrouter.ai/api/v1/providers">/providers</a> and every model's endpoints straight from OpenRouter, plus Hugging Face trending. Status: ${modeLine()}.</li>
  <li><b>Snapshot:</b> the same pull, committed to the repo by a daily job, shown first and used as fallback.</li><li><b>Crawled server side:</b> rankings (weekly tokens, apps, task spend), prediction markets and SEC capex. Each shows its fetch time.</li>
  <li><b>David's datasets:</b> Compute Price Desk GPU log (14,381 rows, 22 chips, Oct 12 to Nov 18, 2026) and NLT143 Compute Labs deals (pulled Oct 15, 2026).</li><li><b>Agent-written:</b> briefing.json signals (sourced) and predictions (labeled PREDICTION).</li></ul>
  <h2>Rules</h2><ul class="pe"><li>No invented numbers. Unknowns show ${GAP}. Illustrative logic shows ${EX}.</li><li>Prices are USD per million tokens unless a chart says per GPU hour.</li><li>Sovereign classification and author countries are this site's call, with the basis listed.</li></ul>
  <h2>Gaps</h2><ul class="pe"><li>Per-endpoint latency and throughput: null in the public API at pull time.</li><li>Catalog history before Dec 4, 2026 beyond model counts and median prices; Nov 19 to Dec 3 has no pull.</li><li>GPU prices after Nov 18, 2026. Rental prices for TPU, Trainium, Groq, Cerebras and SambaNova.</li><li>Revenue, paid tokens, error rates by endpoint and any internal OpenRouter tier data.</li><li>Rankings data covers the top 20 models by weekly tokens only.</li></ul>
  <h2>Plain English</h2><p>This site lists every model on OpenRouter, who serves it and at what price, updated live. It points at the open models with only one provider, the ones growing fastest, and the places where prices or uptime vary most, then shows the program I would run to fix each. Around it sits the market context: new drops, chip prices, capex, sovereign compute and what prediction markets expect.</p>
  <h2>Action steps to review</h2><ol class="pe"><li>Open Opportunities and check the single-provider list against what you hear from providers.</li><li>Check the EXAMPLE thresholds in the Playbook tiers.</li><li>Use the API endpoints for your own queries.</li></ol>
  <p>Built by David T Phung · <a href="https://github.com/davidtphung/route-atlas">Source</a></p>`;
}

// ---------- router ----------
const ALIAS = { live: 'today', changed: 'drops' };
function route() { const h = decodeURIComponent((location.hash || '#today').slice(1)); const [sec, sub] = h.split('/'); if (TABS.some((t) => t[0] === sec)) return { sec, sub }; return { sec: ALIAS[sec] || 'today', sub: undefined, anchor: ALIAS[sec] ? sec : null }; }
function render(focus) {
  const { sec, sub, anchor } = route(); nav(sec);
  const s2 = sec === 'market' ? (SUBS.market.some((x) => x[0] === sub) ? sub : 'news') : sec === 'infra' ? (SUBS.infra.some((x) => x[0] === sub) ? sub : 'capex') : null;
  const html = { today: vToday, models: vModels, drops: vDrops, providers: vProviders, map: vMap, trends: vTrends, opportunities: vOpps, market: () => vMarket(s2), infra: () => vInfra(s2), playbook: vPlaybook, api: vApi, about: vAbout }[sec]();
  const v = view(); v.innerHTML = `<div class="view">${html}</div>`;
  document.title = TABS.find((t) => t[0] === sec)[1] + (s2 ? ' · ' + SUBS[sec].find((x) => x[0] === s2)[1] : '') + ' · Route Atlas · David T Phung';
  if (sec === 'models') wireModels(); if (sec === 'drops') wireDrops(); if (sec === 'providers') wireProviders();
  if (sec === 'market' && s2 === 'pricing') $$('[data-min]').forEach((b) => b.addEventListener('click', () => { ui.spread.min = +b.dataset.min; render(); $(`[data-min="${ui.spread.min}"]`)?.focus(); }));
  if (focus) { const h1 = v.querySelector('h1:not(.sr)') || $('#main'); h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); window.scrollTo(0, 0); }
  if (anchor) setTimeout(() => { const a = document.getElementById(anchor); if (a) { a.setAttribute('tabindex', '-1'); a.focus({ preventScroll: true }); a.scrollIntoView({ block: 'start' }); } }, 60);
}
document.addEventListener('click', (e) => {
  const m = e.target.closest('[data-model]'); if (m) { if ($('#dlg').open) $('#dlg').close(); openModel(m.dataset.model); return; }
  const p = e.target.closest('[data-prov]'); if (p) { if ($('#dlg').open) $('#dlg').close(); openProvider(p.dataset.prov); }
});
$('#dlg-x').addEventListener('click', () => $('#dlg').close());
$('#dlg').addEventListener('click', (e) => { if (e.target.id === 'dlg') $('#dlg').close(); });
$('#theme').addEventListener('click', () => { const d = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = d; $('#theme').setAttribute('aria-pressed', String(d === 'dark')); try { localStorage.setItem('route-theme', d); } catch (e) { /* private mode */ } });
$('#theme').setAttribute('aria-pressed', String(document.documentElement.dataset.theme === 'dark'));
window.addEventListener('hashchange', () => render(true));

(async function boot() {
  try { S = await loadStatic(); } catch (e) { view().innerHTML = `<p>Could not load data: ${esc(e.message)}</p>`; setStatus('', 'Data failed to load'); return; }
  D = derive(S); setStatus('snap', `Snapshot · ${pt(S.snap.pulled_at)}`); render(false); window.__ready = true;
  fetch('https://huggingface.co/api/models?sort=trendingScore&limit=40').then((r) => (r.ok ? r.json() : null)).then((d) => {
    if (!d) return; S.hf = { live: true, fetched_at: new Date().toISOString(), models: d.map((m) => ({ id: m.id, likes: m.likes, pipeline_tag: m.pipeline_tag, createdAt: m.createdAt, license: (m.tags || []).find((t) => t.startsWith('license:'))?.slice(8) })) };
    const o = $('#hfout'); if (o) o.innerHTML = hfBlock(S.hf);
  }).catch(() => {});
  try {
    setStatus('snap', 'Snapshot shown · pulling live data');
    const live = await loadLive(() => {}, (d, n) => setStatus('snap', `Snapshot shown · live endpoints ${d} of ${n}`));
    if (live.failed > live.models.length * 0.25) throw new Error('too many endpoint failures');
    S.snap = { ...S.snap, models: live.models, providers: live.providers, endpoints: live.endpoints }; S.mode = 'live'; S.liveAt = new Date().toISOString(); D = derive(S);
    setStatus('live', `Live · OpenRouter API · ${pt(S.liveAt)}`); window.__live = true;
    const ae = document.activeElement; if (!$('#dlg').open && !(ae && ae.matches('input,select'))) render(false);
  } catch (e) { setStatus('snap', `Snapshot · ${pt(S.snap.pulled_at)} · live pull failed`); window.__liveFailed = true; }
})();
