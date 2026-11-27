// Island scene renderer (SVG string). Pure function of (growth, decorations, time of day).
import { mulberry32, clamp } from '../core/util.js';
import { drawItem } from './art.js';
import { itemById } from './catalog.js';

export const W = 1000, H = 720, CX = 500, CY = 440, HORIZON = 200;
const RX = [120, 160, 200, 240, 285, 325, 360, 390];
const GRASS = [0, 0.52, 0.72, 0.8, 0.82, 0.84, 0.85, 0.86];

export function geometry(stage) {
  const rx = RX[Math.min(stage, RX.length - 1)];
  const ry = rx * 0.5;
  const g = { rx, ry, grass: GRASS[Math.min(stage, GRASS.length - 1)] };
  if (stage >= 4) {
    g.pond = { x: CX + rx * 0.3, y: CY - ry * 0.02, rx: rx * 0.15, ry: ry * 0.13 };
    g.stream = [[g.pond.x + g.pond.rx * 0.7, g.pond.y + g.pond.ry * 0.5], [CX + rx * 0.5, CY + ry * 0.3], [CX + rx * 0.6, CY + ry * 0.62], [CX + rx * 0.66, CY + ry * 0.86]];
  }
  if (stage >= 5) {
    g.mountain = { x: CX + rx * 0.3, y: CY - ry * 0.42, w: rx * 0.55, h: 150 };
    const fx = g.mountain.x + g.mountain.w * 0.02;
    g.creek = [[fx, g.mountain.y], [fx + 4, (g.mountain.y + g.pond.y) / 2], [g.pond.x, g.pond.y - g.pond.ry * 0.6]];
  }
  return g;
}

export const PHASES = {
  morning: { skyT: '#f4c5a6', skyB: '#fbe8cc', seaT: '#a3d2d6', seaB: '#5ea7bb', ov: '#ffcf9e', ovA: 0.07 },
  day: { skyT: '#97cfe8', skyB: '#e2f3f4', seaT: '#8fd3dc', seaB: '#3d9db7', ov: '#fff', ovA: 0 },
  evening: { skyT: '#e2907a', skyB: '#f7cf9d', seaT: '#d6a08c', seaB: '#5f86ab', ov: '#ff9460', ovA: 0.13 },
  night: { skyT: '#0e1a3b', skyB: '#2c3b68', seaT: '#2b4a6d', seaB: '#122746', ov: '#0a1430', ovA: 0.45 },
};
export function phaseFor(date = new Date()) {
  const h = date.getHours();
  if (h >= 5 && h < 8) return 'morning';
  if (h >= 8 && h < 16) return 'day';
  if (h >= 16 && h < 19) return 'evening';
  return 'night';
}

// --- shapes
function blobPath(cx, cy, rx, ry, seed, wobble = 0.06) {
  const r = mulberry32(seed);
  const a1 = r() * 6.28, a2 = r() * 6.28;
  const n = 16, pts = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const k = 1 + wobble * Math.sin(3 * t + a1) + wobble * 0.6 * Math.sin(5 * t + a2);
    pts.push([cx + Math.cos(t) * rx * k, cy + Math.sin(t) * ry * k]);
  }
  let d = '';
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    if (i === 0) d += `M${p1[0].toFixed(1)},${p1[1].toFixed(1)}`;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d + 'Z';
}
const inEllipse = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

function blocked(g, x, y, pad = 1) {
  if (g.pond && inEllipse(x, y, g.pond.x, g.pond.y, g.pond.rx * 1.5 * pad, g.pond.ry * 1.9 * pad)) return true;
  if (g.mountain && inEllipse(x, y, g.mountain.x, g.mountain.y - 6, g.mountain.w * 0.62, 34)) return true;
  for (const [sx, sy] of [...(g.stream || []), ...(g.creek || [])]) if (Math.hypot(x - sx, (y - sy) * 1.6) < 22) return true;
  return false;
}
/** deterministic point in an ellipse region (fraction of land), avoiding features */
function spot(g, seed, frac, centerX = CX, centerY = CY, spreadX = 1, spreadY = 1) {
  const r = mulberry32(seed);
  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r());
    const x = centerX + Math.cos(a) * d * g.rx * frac * spreadX;
    const y = centerY + Math.sin(a) * d * g.ry * frac * spreadY;
    if (!inEllipse(x, y, CX, CY, g.rx * frac, g.ry * frac)) continue;
    if (!blocked(g, x, y)) return [x, y];
  }
  return null;
}

/** Auto-growing nature. Counts grow with time; positions are stable per index. */
export function nature(stage, bloom, totalMin, seed) {
  const g = geometry(stage);
  const out = [];
  const add = (id, p, s = 1, extra = {}) => p && out.push({ id, x: p[0], y: p[1], s, ...extra });
  const k = (kind, i) => (seed ^ (kind * 7919 + i * 104729)) >>> 0;
  // shells & driftwood on the beach
  for (let i = 0; i < 4; i++) {
    const r = mulberry32(k(1, i)); const a = Math.PI * (0.15 + r() * 0.7);
    add('shell', [CX + Math.cos(a) * g.rx * 0.9, CY + Math.sin(a) * g.ry * 0.86], 1);
  }
  add('driftwood', [CX - g.rx * 0.55, CY + g.ry * 0.62], 1);
  const greenFrac = stage === 0 ? 0.6 : g.grass * 0.95;
  // grass: one tuft per 20 min (capped by stage)
  const tufts = Math.min(stage === 0 ? 4 : 10 + stage * 9 + bloom * 4, Math.floor(totalMin / 20));
  for (let i = 0; i < tufts; i++) add('grass', spot(g, k(2, i), greenFrac), 0.8 + (i % 3) * 0.15);
  if (stage >= 2) {
    const fl = Math.min(6 + stage * 5 + bloom * 6, Math.floor((totalMin - 360) / 25) + 4);
    const cols = ['flower_pink', 'flower_yellow', 'flower_white', 'flower_violet'];
    for (let i = 0; i < fl; i++) add(cols[i % 4], spot(g, k(3, i), g.grass * 0.92), 0.9);
    for (let i = 0; i < 2 + (stage - 2) * 2; i++) add('bush', spot(g, k(4, i), g.grass * 0.9), 0.85 + (i % 2) * 0.2);
    for (let i = 0; i < 3; i++) add('rock', spot(g, k(5, i), g.grass * 0.9), 0.8 + (i % 3) * 0.2);
  }
  if (stage >= 3) {
    const n = Math.min(30, 5 + (stage - 3) * 3 + bloom * 2);
    for (let i = 0; i < n; i++) {
      const p = spot(g, k(6, i), g.grass * 0.85, CX - g.rx * 0.42, CY - g.ry * 0.28, 0.34, 0.5);
      add(i % 3 === 1 ? 'tree_round' : 'tree_pine', p, 0.8 + mulberry32(k(7, i))() * 0.35);
    }
  }
  if (stage >= 4) {
    for (let i = 0; i < 4; i++) add('rock_big', (() => { const r = mulberry32(k(8, i)); const a = Math.PI * (1.1 + r() * 0.8); return [CX + Math.cos(a) * g.rx * 0.88, CY + Math.sin(a) * g.ry * 0.8]; })(), 0.7);
    for (let i = 0; i < 3 + bloom; i++) add('tree_round', spot(g, k(9, i), g.grass * 0.85), 0.9);
  }
  if (stage >= 6) {
    add('deer', spot(g, k(10, 0), g.grass * 0.7, CX - g.rx * 0.2, CY - g.ry * 0.05, 0.4, 0.5), 1);
    add('rabbit', spot(g, k(10, 1), g.grass * 0.8), 1);
    for (let i = 0; i < 3; i++) add('butterfly', spot(g, k(11, i), g.grass * 0.8), 1);
    for (let i = 0; i < 3; i++) { const r = mulberry32(k(12, i)); out.push({ id: 'bird', x: 220 + r() * 560, y: 70 + r() * 110, s: 0.7 + r() * 0.4, sky: true }); }
  }
  if (stage >= 7) {
    const cols = ['flower_pink', 'flower_yellow', 'flower_violet', 'flower_white'];
    for (let i = 0; i < 22 + bloom * 4; i++) add(cols[i % 4], spot(g, k(13, i), g.grass * 0.9, CX - g.rx * 0.05, CY + g.ry * 0.4, 0.35, 0.3), 1);
    for (let i = 0; i < 3 + bloom; i++) add(i % 2 ? 'tree_blossom' : 'tree_fruit', spot(g, k(14, i), g.grass * 0.8), 0.9);
  }
  return out;
}

/** Keep decorations in a sensible area for their layer. */
export function clampPos(layer, x, y, stage) {
  const g = geometry(stage);
  x = clamp(x, 20, W - 20); y = clamp(y, 20, H - 10);
  if (layer === 'sky') return [x, clamp(y, 30, HORIZON + 80)];
  if (layer === 'sea') {
    y = Math.max(y, HORIZON + 30);
    const dx = (x - CX) / (g.rx * 1.12), dy = (y - CY) / (g.ry * 1.2);
    const d = Math.hypot(dx, dy);
    if (d < 1) { const f = 1 / Math.max(d, 0.01); return [CX + dx * f * g.rx * 1.12, CY + dy * f * g.ry * 1.2]; }
    return [x, y];
  }
  const rx = g.rx * 0.92, ry = g.ry * 0.86;
  const dx = (x - CX) / rx, dy = (y - CY) / ry, d = Math.hypot(dx, dy);
  if (d > 1) return [CX + (dx / d) * rx, CY + (dy / d) * ry];
  return [x, y];
}
/** default placement for a newly placed item when the user didn't pick a point */
export function defaultPos(layer, stage, n = 0) {
  const g = geometry(stage);
  const r = mulberry32(1234 + n * 31);
  if (layer === 'sky') return [150 + r() * 700, 60 + r() * 120];
  if (layer === 'sea') return clampPos('sea', CX + g.rx * 1.3 * (r() > 0.5 ? 1 : -1), CY + g.ry * 0.4, stage);
  return clampPos('land', CX + (r() - 0.5) * g.rx, CY + (r() - 0.3) * g.ry * 0.8, stage);
}

const stars = (seed) => {
  const r = mulberry32(seed + 99); let s = '';
  for (let i = 0; i < 46; i++) s += `<circle cx="${(r() * W).toFixed(0)}" cy="${(r() * (HORIZON - 10)).toFixed(0)}" r="${(0.6 + r() * 1.4).toFixed(1)}" fill="#fff" opacity="${(0.35 + r() * 0.6).toFixed(2)}"${i % 5 === 0 ? ' class="lw-twinkle"' : ''}/>`;
  return s;
};

/**
 * @param o { stage, bloom, totalMin, seed, decor:[{id,itemId,x,y,flip,placed}], phase, selectedId, compact }
 */
let renderCount = 0;
export function renderIsland(o) {
  const { stage, bloom = 0, totalMin = 0, seed = 1, decor = [], selectedId = null, compact = false } = o;
  const phase = o.phase || phaseFor();
  const P = PHASES[phase];
  const night = phase === 'night';
  const g = geometry(stage);
  const sand = blobPath(CX, CY, g.rx, g.ry, seed);
  const parts = [];
  const pfx = 'lw' + (++renderCount);
  // sky + sea
  parts.push(`<defs>
<linearGradient id="lwSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.skyT}"/><stop offset="1" stop-color="${P.skyB}"/></linearGradient>
<linearGradient id="lwSea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.seaT}"/><stop offset="1" stop-color="${P.seaB}"/></linearGradient>
<radialGradient id="lwGlow"><stop offset="0" stop-color="#ffd98a" stop-opacity=".75"/><stop offset=".5" stop-color="#ffc66b" stop-opacity=".25"/><stop offset="1" stop-color="#ffc66b" stop-opacity="0"/></radialGradient>
<radialGradient id="lwLand" cx=".45" cy=".35" r=".8"><stop offset="0" stop-color="#9fcf78"/><stop offset="1" stop-color="#76ad5c"/></radialGradient>
<radialGradient id="lwSand" cx=".45" cy=".35" r=".8"><stop offset="0" stop-color="#f3e3b6"/><stop offset="1" stop-color="#e3cc93"/></radialGradient>
</defs>`);
  parts.push(`<rect width="${W}" height="${HORIZON + 4}" fill="url(#lwSky)"/>`);
  if (night) parts.push(stars(seed), `<path d="M806,52 a28,28 0 1,0 24,44 a24,24 0 1,1 -24,-44z" fill="#f6efd7"/>`);
  else if (phase === 'evening') parts.push(`<circle cx="760" cy="${HORIZON - 18}" r="40" fill="#ffd08a" opacity=".9"/>`);
  else if (phase === 'morning') parts.push(`<circle cx="220" cy="${HORIZON - 30}" r="34" fill="#ffe0a8" opacity=".9"/>`);
  else parts.push(`<circle cx="820" cy="70" r="30" fill="#fff6d6" opacity=".9"/>`);
  // ambient clouds
  if (!night) parts.push(`<g class="lw-drift" opacity=".75"><ellipse cx="180" cy="90" rx="60" ry="12" fill="#fff"/><circle cx="160" cy="80" r="18" fill="#fff"/><circle cx="195" cy="76" r="22" fill="#fff"/></g>`);
  parts.push(`<rect y="${HORIZON}" width="${W}" height="${H - HORIZON}" fill="url(#lwSea)"/>`);
  parts.push(`<rect y="${HORIZON}" width="${W}" height="2" fill="#fff" opacity=".35"/>`);
  // waves
  const wr = mulberry32(seed + 7); let waves = '';
  for (let i = 0; i < 14; i++) {
    const x = wr() * W, y = HORIZON + 30 + wr() * (H - HORIZON - 40);
    if (inEllipse(x, y, CX, CY + 8, g.rx * 1.35, g.ry * 1.5)) continue;
    const w = 14 + wr() * 20;
    waves += `<path class="lw-wave" style="animation-delay:${(-wr() * 6).toFixed(1)}s" d="M${x.toFixed(0)},${y.toFixed(0)} q${w / 2},-5 ${w},0" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".45"/>`;
  }
  parts.push(waves);
  // island base
  parts.push(`<path d="${blobPath(CX, CY + 10, g.rx * 1.22, g.ry * 1.35, seed + 3, 0.04)}" fill="#bfeee9" opacity=".45"/>`);
  parts.push(`<path class="lw-shore" d="${blobPath(CX, CY + 6, g.rx * 1.08, g.ry * 1.14, seed + 3, 0.05)}" fill="none" stroke="#fff" stroke-width="3" opacity=".55"/>`);
  parts.push(`<path d="${blobPath(CX, CY + 14, g.rx, g.ry, seed)}" fill="#c9ad76"/>`);
  parts.push(`<path d="${sand}" fill="url(#lwSand)"/>`);
  if (stage >= 1) {
    const gr = g.grass;
    parts.push(`<path d="${blobPath(CX - g.rx * 0.03, CY - g.ry * 0.02 + 6, g.rx * gr, g.ry * gr, seed + 11, 0.08)}" fill="#5e9450"/>`);
    parts.push(`<path d="${blobPath(CX - g.rx * 0.03, CY - g.ry * 0.02, g.rx * gr, g.ry * gr, seed + 11, 0.08)}" fill="url(#lwLand)"/>`);
  }
  if (g.stream) {
    const [a, b, c, d] = g.stream;
    const path = `M${a[0]},${a[1]} C${b[0]},${b[1]} ${c[0]},${c[1]} ${d[0]},${d[1]}`;
    parts.push(`<path d="${path}" stroke="#5aa8bd" stroke-width="16" fill="none" stroke-linecap="round"/><path d="${path}" stroke="#86d0de" stroke-width="10" fill="none" stroke-linecap="round"/><path class="lw-flow" d="${path}" stroke="#fff" stroke-width="2" stroke-dasharray="6 18" fill="none" opacity=".7"/>`);
  }
  if (g.creek) {
    const [a, b, c] = g.creek;
    const path = `M${a[0]},${a[1]} Q${b[0]},${b[1]} ${c[0]},${c[1]}`;
    parts.push(`<path d="${path}" stroke="#5aa8bd" stroke-width="13" fill="none" stroke-linecap="round"/><path d="${path}" stroke="#86d0de" stroke-width="8" fill="none" stroke-linecap="round"/>`);
  }
  if (g.pond) {
    const p = g.pond;
    parts.push(`<ellipse cx="${p.x}" cy="${p.y + 3}" rx="${p.rx + 4}" ry="${p.ry + 3}" fill="#c9b38a"/><ellipse cx="${p.x}" cy="${p.y}" rx="${p.rx}" ry="${p.ry}" fill="#6dbfd1"/><ellipse cx="${p.x - p.rx * 0.3}" cy="${p.y - p.ry * 0.3}" rx="${p.rx * 0.35}" ry="${p.ry * 0.2}" fill="#fff" opacity=".35"/>`);
  }
  // sortable things (nature + mountain + decorations)
  const objs = nature(stage, bloom, totalMin, seed).map((n) => ({ ...n, kind: 'nature' }));
  if (g.mountain) objs.push({ kind: 'mountain', x: g.mountain.x, y: g.mountain.y, m: g.mountain });
  for (const d of decor) if (d.placed && d.x != null) objs.push({ kind: 'decor', id: d.itemId, x: d.x, y: d.y, s: 1, flip: d.flip, decorId: d.id, layer: itemById(d.itemId)?.layer });
  objs.sort((a, b) => (a.layer === 'sky' || a.sky ? 1 : 0) - (b.layer === 'sky' || b.sky ? 1 : 0) || a.y - b.y);
  const glows = [];
  for (const ob of objs) {
    if (ob.kind === 'mountain') { parts.push(mountainSVG(ob.m, night)); continue; }
    const art = drawItem(ob.id, { night });
    const tf = `translate(${ob.x.toFixed(1)},${ob.y.toFixed(1)}) scale(${ob.flip ? -ob.s : ob.s},${ob.s})`;
    if (ob.kind === 'decor') {
      const sel = ob.decorId === selectedId;
      parts.push(`<g class="lw-decor${sel ? ' is-selected' : ''}" data-decor="${ob.decorId}" transform="${tf}">${sel ? '<ellipse cx="0" cy="0" rx="30" ry="10" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="5 4"/>' : ''}<rect x="-26" y="-56" width="52" height="64" fill="transparent"/>${art.body}</g>`);
    } else parts.push(`<g transform="${tf}">${art.body}</g>`);
    if (art.glow && (night || phase === 'evening' || ob.id === 'campfire')) glows.push(`<g transform="${tf}" opacity="${night ? 1 : 0.5}">${art.glow}</g>`);
  }
  if (P.ovA) parts.push(`<rect width="${W}" height="${H}" fill="${P.ov}" opacity="${P.ovA}" pointer-events="none"/>`);
  parts.push(`<g pointer-events="none">${glows.join('')}</g>`);
  const vb = compact ? `${CX - g.rx * 1.55} ${CY - g.ry * 1.55 - (stage >= 5 ? 90 : 30)} ${g.rx * 3.1} ${g.ry * 3.1 + (stage >= 5 ? 90 : 30)}` : `0 0 ${W} ${H}`;
  const out = parts.join('').replace(/#lw(Sky|Sea|Glow|Land|Sand)\b/g, `#${pfx}$1`).replace(/id="lw(Sky|Sea|Glow|Land|Sand)"/g, `id="${pfx}$1"`);
  return `<svg class="lw-island" viewBox="${vb}" preserveAspectRatio="xMidYMid ${compact ? 'slice' : 'meet'}" role="img" aria-label="あなたの島">${out}</svg>`;
}

function mountainSVG(m, night) {
  const { x, y, w, h } = m;
  const peak = [x - w * 0.05, y - h];
  const body = `M${x - w / 2},${y} L${peak[0] - w * 0.12},${peak[1] + h * 0.2} L${peak[0]},${peak[1]} L${peak[0] + w * 0.16},${peak[1] + h * 0.25} L${x + w / 2},${y} Z`;
  const shade = `M${peak[0]},${peak[1]} L${peak[0] + w * 0.16},${peak[1] + h * 0.25} L${x + w / 2},${y} L${x + w * 0.05},${y} Z`;
  const snow = `M${peak[0] - w * 0.08},${peak[1] + h * 0.14} L${peak[0]},${peak[1]} L${peak[0] + w * 0.1},${peak[1] + h * 0.16} L${peak[0] + w * 0.04},${peak[1] + h * 0.2} L${peak[0] - w * 0.02},${peak[1] + h * 0.15} Z`;
  const fx = x + w * 0.02;
  return `<g><ellipse cx="${x}" cy="${y}" rx="${w * 0.55}" ry="14" fill="#2a2a1a" opacity=".12"/>
<path d="${body}" fill="#8f9a86"/><path d="${shade}" fill="#76806f"/><path d="M${x - w / 2},${y} Q${x - w * 0.2},${y - h * 0.32} ${x},${y - h * 0.28} Q${x + w * 0.3},${y - h * 0.3} ${x + w / 2},${y} Z" fill="#6f9e5a"/><path d="${snow}" fill="${night ? '#dfe6ee' : '#fbfaf5'}"/>
<path d="M${fx - 5},${y - h * 0.45} L${fx + 5},${y - h * 0.45} L${fx + 7},${y + 2} L${fx - 7},${y + 2} Z" fill="#9bdbe8"/><path class="lw-fall" d="M${fx},${y - h * 0.45} L${fx},${y}" stroke="#fff" stroke-width="2.5" stroke-dasharray="5 9" opacity=".85"/>
<ellipse cx="${fx}" cy="${y + 2}" rx="12" ry="4" fill="#fff" opacity=".6"/></g>`;
}
