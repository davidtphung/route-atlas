// Helpers and small accessible SVG charts. Every chart has a text summary and a data table.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const GAP = '<span class="tag gap" title="Not available in the source data">GAP</span>';
export const EX = '<span class="tag ex">EXAMPLE DATA</span>';
export const fmtInt = (n) => (n == null ? GAP : Number(n).toLocaleString('en-US'));
export const perM = (x) => (x == null ? null : x * 1e6);
export function price(x, already) {
  if (x == null) return GAP;
  const v = already ? x : x * 1e6;
  if (v === 0) return 'free';
  if (v < 0) return 'varies';
  return '$' + (v >= 100 ? v.toFixed(0) : v >= 1 ? v.toFixed(2) : v >= 0.01 ? v.toFixed(3) : v.toPrecision(2));
}
export function ctx(n) { if (!n) return GAP; return n >= 1e6 ? (n / 1e6).toFixed(n % 1e6 ? 2 : 0).replace(/\.?0+$/, '') + 'M' : Math.round(n / 1000) + 'K'; }
export function big(n) {
  if (n == null) return GAP; const a = Math.abs(n);
  if (a >= 1e12) return (n / 1e12).toFixed(2) + 'T'; if (a >= 1e9) return (n / 1e9).toFixed(1) + 'B';
  if (a >= 1e6) return (n / 1e6).toFixed(1) + 'M'; if (a >= 1e3) return (n / 1e3).toFixed(1) + 'K'; return String(Math.round(n));
}
export const pct = (x, d = 0) => (x == null ? GAP : (x * 100).toFixed(d) + '%');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function day(ts) { if (!ts) return GAP; const d = new Date(typeof ts === 'number' ? ts * 1000 : ts); return MON[d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear(); }
export function dayShort(ts) { if (!ts) return ''; const d = new Date(typeof ts === 'number' ? ts * 1000 : ts); return MON[d.getUTCMonth()] + ' ' + d.getUTCDate(); }
export function pt(iso) {
  if (!iso) return GAP;
  const d = new Date(iso);
  return d.toLocaleString('en-US', { timeZone: 'America/Los_Angeles', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' PT';
}
export function ago(ts) { const s = Date.now() / 1000 - ts; const d = Math.floor(s / 86400); return d <= 0 ? 'today' : d === 1 ? '1 day ago' : d + ' days ago'; }
const PAL = ['#2c5672', '#7a4f0e', '#1d6b3a', '#6b3fa0', '#a3261b', '#0f6e7a', '#5b5f14', '#8a3a62', '#38548c', '#6d5a3a'];
export function hue(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return PAL[h % PAL.length]; }
export const avatar = (name) => `<span class="av" aria-hidden="true" style="background:${hue(name)}">${esc(String(name).replace(/^[^a-z0-9]+/i, '').slice(0, 2).toUpperCase())}</span>`;
export function median(a) { const v = a.filter((x) => x != null).sort((x, y) => x - y); if (!v.length) return null; const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; }
export function table({ id, caption, cols, rows, sortKey, sortDir = 'desc', limit, rowHtml }) {
  // cols: [{k,label,num,sort:(r)=>value,cell:(r)=>html, hideS}]
  return `<div class="twrap" tabindex="0" role="region" aria-label="Scrollable table"><table id="${id}" data-sort="${sortKey || ''}" data-dir="${sortDir}"><caption>${caption}</caption><thead><tr>${cols.map((c) =>
    `<th scope="col" class="${c.num ? 'n' : ''} ${c.hideS ? 'hide-s' : ''}" ${c.sort ? `aria-sort="${c.k === sortKey ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}"` : ''}>${c.sort ? `<button type="button" data-k="${c.k}">${c.label}</button>` : c.label}</th>`).join('')}</tr></thead><tbody>${rows.slice(0, limit || rows.length).map((r) => rowHtml ? rowHtml(r) : `<tr>${cols.map((c, i) => `${i === 0 ? '<th scope="row">' : `<td class="${c.num ? 'n' : ''} ${c.hideS ? 'hide-s' : ''}">`}${c.cell(r)}${i === 0 ? '</th>' : '</td>'}`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
// sortable wiring: state lives in caller
export function wireSort(root, onSort) {
  root.addEventListener('click', (e) => { const b = e.target.closest('th button[data-k]'); if (b) onSort(b.dataset.k); });
}
export function dataTable(caption, head, rows) {
  return `<details class="data"><summary>Show data table</summary><div class="twrap" tabindex="0" role="region" aria-label="Scrollable table"><table><caption>${esc(caption)}</caption><thead><tr>${head.map((h, i) => `<th scope="col" class="${i ? 'n' : ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => i ? `<td class="n">${c}</td>` : `<th scope="row">${c}</th>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
}
// Bars: items [{label,value,sub}] horizontal
export function hbars(items, { title, fmt = (v) => v, max, color } = {}) {
  const m = max || Math.max(...items.map((i) => i.value || 0), 1);
  const h = 26, w = 640, lw = 210;
  return `<svg class="chart" viewBox="0 0 ${w} ${items.length * h + 8}" role="img" aria-label="${esc(title)}">${items.map((it, i) => {
    const bw = Math.max(1, ((it.value || 0) / m) * (w - lw - 70));
    return `<text x="${lw - 8}" y="${i * h + 17}" text-anchor="end">${esc(String(it.label).slice(0, 30))}</text><rect x="${lw}" y="${i * h + 5}" width="${bw}" height="16" rx="3" style="fill:${it.color || color || 'var(--acc)'}"/><text x="${lw + bw + 6}" y="${i * h + 17}">${esc(fmt(it.value))}</text>`;
  }).join('')}</svg>`;
}
// Line chart: series [{name,color,points:[[xDateMs,y]]}] ; gaps where points missing
export function lines(series, { title, yfmt = (v) => v, height = 240, gapRanges = [], yzero = false } = {}) {
  const w = 720, h = height, l = 52, r = 16, t = 12, b = 28;
  const all = series.flatMap((s) => s.points); if (!all.length) return `<p>${GAP} no points</p>`;
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  let x0 = Math.min(...xs), x1 = Math.max(...xs); if (x0 === x1) { x0 -= 864e5; x1 += 864e5; }
  let y0 = yzero ? 0 : Math.min(...ys), y1 = Math.max(...ys); if (y0 === y1) { y0 -= 1; y1 += 1; } const pad = (y1 - y0) * 0.08; y0 = yzero ? 0 : y0 - pad; y1 += pad;
  const X = (x) => l + ((x - x0) / (x1 - x0)) * (w - l - r), Y = (y) => t + (1 - (y - y0) / (y1 - y0)) * (h - t - b);
  const ticks = 4, yt = Array.from({ length: ticks + 1 }, (_, i) => y0 + ((y1 - y0) * i) / ticks);
  const xt = Array.from({ length: 5 }, (_, i) => x0 + ((x1 - x0) * i) / 4);
  const gaps = gapRanges.map(([a, z]) => `<rect x="${X(a)}" y="${t}" width="${Math.max(2, X(z) - X(a))}" height="${h - t - b}" fill="var(--wash)" /><text x="${(X(a) + X(z)) / 2}" y="${t + 14}" text-anchor="middle" style="font-weight:600">GAP</text>`).join('');
  const paths = series.map((s) => {
    let d = '', prev = null;
    for (const p of s.points) { const gapJump = prev && gapRanges.some(([a, z]) => prev[0] <= a && p[0] >= z); d += (d && !gapJump ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1); prev = p; }
    const dots = s.points.length < 60 ? s.points.map((p) => `<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="2.5" style="fill:${s.color}"/>`).join('') : '';
    return `<path d="${d}" fill="none" style="stroke:${s.color}" stroke-width="2"/>${dots}`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">${gaps}${yt.map((v) => `<line class="gridl" x1="${l}" x2="${w - r}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${l - 6}" y="${Y(v) + 4}" text-anchor="end">${esc(yfmt(v))}</text>`).join('')}${xt.map((v) => `<text x="${X(v)}" y="${h - 8}" text-anchor="middle">${dayShort(new Date(v).toISOString())}</text>`).join('')}${paths}</svg>`;
}
export function vbars(items, { title, fmt = (v) => v, height = 220, stacked } = {}) {
  // items [{label, value, parts:[{v,color,name}]}]
  const w = 720, h = height, l = 48, b = 34, t = 10; const n = items.length;
  const m = Math.max(...items.map((i) => i.value || 0), 1); const bw = (w - l - 10) / n;
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">${[0, 0.5, 1].map((f) => `<line class="gridl" x1="${l}" x2="${w}" y1="${t + (1 - f) * (h - t - b)}" y2="${t + (1 - f) * (h - t - b)}"/><text x="${l - 6}" y="${t + (1 - f) * (h - t - b) + 4}" text-anchor="end">${esc(fmt(m * f))}</text>`).join('')}${items.map((it, i) => {
    const x = l + i * bw + bw * 0.15, ww = bw * 0.7; let y = h - b; let out = '';
    for (const p of it.parts || [{ v: it.value, color: 'var(--acc)' }]) { const hh = ((p.v || 0) / m) * (h - t - b); y -= hh; out += `<rect x="${x}" y="${y}" width="${ww}" height="${hh}" style="fill:${p.color}"/>`; }
    return out + (n <= 24 || i % Math.ceil(n / 12) === 0 ? `<text x="${x + ww / 2}" y="${h - 18}" text-anchor="middle">${esc(it.label)}</text>` : '');
  }).join('')}</svg>`;
}
export function copyBtn(text) { return `<button class="btn copy" type="button" data-copy="${esc(text)}">Copy</button>`; }
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-copy]'); if (!b) return;
  try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; setTimeout(() => (b.textContent = 'Copy'), 1500); } catch { b.textContent = 'Select and copy'; }
});
