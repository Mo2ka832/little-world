// Lightweight SVG charts (no library). Values in ms; labels in Japanese.
import { esc } from './dom.js';
import { fmtShort, fmtDuration } from '../core/util.js';

function niceMax(v) {
  const h = v / 3600000;
  const steps = [0.5, 1, 2, 3, 4, 6, 8, 12, 16, 24, 48, 100, 200, 500];
  return (steps.find((s) => s >= h) || Math.ceil(h)) * 3600000;
}
/** bars: [{label, value, title, highlight}] */
export function barChart(bars, { height = 160, target = null } = {}) {
  const W = 340, H = height, L = 30, B = 22, T = 8;
  const max = niceMax(Math.max(3600000, ...bars.map((b) => b.value), target || 0));
  const n = bars.length, slot = (W - L) / n, bw = Math.max(3, Math.min(28, slot - 2));
  const y = (v) => T + (H - T - B) * (1 - v / max);
  const ticks = [0, max / 2, max];
  let g = ticks.map((t) => `<line x1="${L}" x2="${W}" y1="${y(t)}" y2="${y(t)}" class="grid"/><text x="${L - 4}" y="${y(t) + 3}" class="axis" text-anchor="end">${t / 3600000}h</text>`).join('');
  bars.forEach((b, i) => {
    const x = L + i * slot + (slot - bw) / 2, h = Math.max(0, H - B - y(b.value));
    const tip = esc(b.title || `${b.label}: ${fmtDuration(b.value)}`);
    g += `<g class="bar${b.highlight ? ' hl' : ''}" tabindex="0" data-tip="${tip}"><rect x="${L + i * slot}" y="${T}" width="${slot}" height="${H - T - B}" fill="transparent"/>`;
    if (h > 0) g += `<path d="M${x},${H - B} v${-Math.max(0, h - 3)} q0,-3 3,-3 h${bw - 6} q3,0 3,3 v${Math.max(0, h - 3)} z" class="bar-fill"/>`;
    g += `</g>`;
    if (n <= 8 || i % Math.ceil(n / 8) === 0 || i === n - 1) g += `<text x="${x + bw / 2}" y="${H - 6}" class="axis" text-anchor="middle">${esc(b.label)}</text>`;
  });
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img">${g}</svg><div class="chart-tip" aria-live="polite">棒をタップすると詳細を表示</div></div>`;
}
/** horizontal bars: [{label, value, color}] */
export function hbars(rows, total) {
  if (!rows.length) return '<p class="empty">まだ記録がありません</p>';
  const max = Math.max(...rows.map((r) => r.value));
  return `<ul class="hbars">${rows.map((r) => `<li><div class="hb-label"><span class="dot" style="background:${esc(r.color || 'var(--accent)')}"></span>${esc(r.label)}</div><div class="hb-track"><div class="hb-fill" style="width:${((r.value / max) * 100).toFixed(1)}%;background:${esc(r.color || 'var(--accent)')}"></div></div><div class="hb-val">${fmtShort(r.value)}${total ? `<small>${Math.round((r.value / total) * 100)}%</small>` : ''}</div></li>`).join('')}</ul>`;
}
/** cumulative line: points [{label, value}] */
export function lineChart(points, { height = 140 } = {}) {
  if (points.length < 2) return '';
  const W = 340, H = height, L = 34, B = 20, T = 8;
  const max = niceMax(Math.max(...points.map((p) => p.value), 3600000));
  const x = (i) => L + ((W - L - 6) * i) / (points.length - 1);
  const y = (v) => T + (H - T - B) * (1 - v / max);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join('');
  const ticks = [0, max / 2, max];
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img">${ticks.map((t) => `<line x1="${L}" x2="${W}" y1="${y(t)}" y2="${y(t)}" class="grid"/><text x="${L - 4}" y="${y(t) + 3}" class="axis" text-anchor="end">${Math.round(t / 3600000)}h</text>`).join('')}
<path d="${d} L${x(points.length - 1)},${H - B} L${L},${H - B}Z" class="area"/><path d="${d}" class="line"/>
<text x="${L}" y="${H - 5}" class="axis">${esc(points[0].label)}</text><text x="${W - 4}" y="${H - 5}" class="axis" text-anchor="end">${esc(points[points.length - 1].label)}</text></svg></div>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('.bar[data-tip]');
  if (!b) return;
  const chart = b.closest('.chart');
  chart.querySelectorAll('.bar.sel').forEach((x) => x.classList.remove('sel'));
  b.classList.add('sel');
  chart.querySelector('.chart-tip').textContent = b.dataset.tip;
});
