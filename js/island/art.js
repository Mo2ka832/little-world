// Original hand-written SVG art. Each drawer returns markup with its origin at the base (ground contact).
// { body, glow } — glow is drawn above the night overlay (lights).
const C = {
  leaf: '#6fa35a', leafD: '#4c8648', leafL: '#93c46f', pine: '#3f7a5b', pineL: '#5c9a6f',
  trunk: '#8a6243', rock: '#a29f95', rockD: '#7f7c73', rockL: '#c3c0b5',
  wood: '#b98a55', woodD: '#8e6438', roof: '#c4694b', roofD: '#9b4f39', wall: '#f1e4c8', wallD: '#d9c7a3',
  water: '#79c6d6', sand: '#ecd9a8', white: '#fffaf0',
};
const sh = (rx, ry = rx * 0.28) => `<ellipse cx="0" cy="0" rx="${rx}" ry="${ry}" fill="#2a2a1a" opacity=".16"/>`;
const glowAt = (x, y, r, a = 0.9) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#lwGlow)" opacity="${a}"/>`;

function flower(color) {
  return () => ({ body: `${sh(6, 2)}<path d="M0,0 Q-1,-7 0,-13" stroke="#5c9150" stroke-width="1.6" fill="none"/>
<path d="M0,-6 q-5,-1 -6,-5 q4,0 6,5" fill="#6fa35a"/>
${[0, 72, 144, 216, 288].map((a) => `<circle cx="${(Math.cos((a * Math.PI) / 180) * 3.6).toFixed(2)}" cy="${(-14 + Math.sin((a * Math.PI) / 180) * 3.6).toFixed(2)}" r="3" fill="${color}"/>`).join('')}
<circle cx="0" cy="-14" r="1.9" fill="#f4c04f"/>` });
}

export const ART = {
  grass: () => ({ body: `<path d="M-8,0 Q-9,-8 -13,-13 M-3,0 Q-3,-11 -4,-17 M2,0 Q3,-10 6,-16 M7,0 Q9,-7 13,-10" stroke="#5f9a4f" stroke-width="2.2" stroke-linecap="round" fill="none"/><path d="M-5,0 Q-5,-7 -8,-10 M4,0 Q5,-6 8,-8" stroke="#8cc06a" stroke-width="1.6" stroke-linecap="round" fill="none"/>` }),
  flower_pink: flower('#f2a6b9'),
  flower_yellow: flower('#f7d66e'),
  flower_violet: flower('#b7a1e6'),
  flower_white: flower('#fffaf0'),
  bush: () => ({ body: `${sh(16)}<circle cx="-8" cy="-8" r="9" fill="${C.leafD}"/><circle cx="8" cy="-8" r="9" fill="${C.leafD}"/><circle cx="0" cy="-13" r="11" fill="${C.leaf}"/><circle cx="-4" cy="-17" r="5" fill="${C.leafL}"/>` }),
  sapling: () => ({ body: `${sh(9)}<path d="M0,0 L0,-24" stroke="${C.trunk}" stroke-width="3" stroke-linecap="round"/><circle cx="-6" cy="-24" r="7" fill="${C.leaf}"/><circle cx="6" cy="-27" r="7" fill="${C.leafD}"/><circle cx="0" cy="-32" r="7" fill="${C.leafL}"/>` }),
  tree_round: () => ({ body: `${sh(24)}<path d="M-3.5,0 L-2.5,-26 L2.5,-26 L3.5,0Z" fill="${C.trunk}"/><circle cx="0" cy="-42" r="22" fill="${C.leafD}"/><circle cx="-10" cy="-36" r="14" fill="${C.leaf}"/><circle cx="9" cy="-47" r="14" fill="${C.leaf}"/><circle cx="-5" cy="-51" r="9" fill="${C.leafL}"/>` }),
  tree_pine: () => ({ body: `${sh(18)}<rect x="-3" y="-14" width="6" height="14" rx="1.5" fill="${C.trunk}"/><path d="M0,-74 L-12,-50 L-6,-51 L-17,-30 L-9,-31 L-21,-12 L21,-12 L9,-31 L17,-30 L6,-51 L12,-50Z" fill="${C.pine}"/><path d="M0,-74 L-12,-50 L-6,-51 L-17,-30 L-9,-31 L-21,-12 L0,-12Z" fill="${C.pineL}" opacity=".55"/>` }),
  tree_fruit: () => ({ body: `${ART.tree_round().body}${[[-12, -38], [6, -34], [12, -50], [-4, -56], [-14, -50], [2, -44]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.8" fill="#e8834f"/>`).join('')}` }),
  tree_blossom: () => ({ body: `${sh(24)}<path d="M-3.5,0 L-2.5,-26 L2.5,-26 L3.5,0Z" fill="${C.trunk}"/><circle cx="0" cy="-42" r="22" fill="#e9a3b4"/><circle cx="-10" cy="-36" r="14" fill="#f3bccb"/><circle cx="9" cy="-47" r="14" fill="#f3bccb"/><circle cx="-5" cy="-51" r="9" fill="#fbdde4"/>` }),
  rock: () => ({ body: `${sh(13)}<path d="M-12,0 L-10,-8 L-3,-13 L6,-12 L12,-5 L12,0Z" fill="${C.rock}"/><path d="M-10,-8 L-3,-13 L6,-12 L1,-7Z" fill="${C.rockL}"/><path d="M1,-7 L6,-12 L12,-5 L12,0 L4,0Z" fill="${C.rockD}"/>` }),
  rock_big: () => ({ body: `${sh(24)}<path d="M-24,0 L-20,-16 L-8,-28 L8,-27 L20,-15 L24,0Z" fill="${C.rock}"/><path d="M-20,-16 L-8,-28 L8,-27 L0,-14Z" fill="${C.rockL}"/><path d="M0,-14 L8,-27 L20,-15 L24,0 L8,0Z" fill="${C.rockD}"/><path d="M-15,-6 q4,-3 8,0" stroke="#8e9a6a" stroke-width="2" fill="none" opacity=".6"/>` }),
  path: () => ({ body: `<ellipse cx="-14" cy="-2" rx="9" ry="4" fill="${C.rockL}"/><ellipse cx="0" cy="2" rx="8" ry="3.6" fill="${C.rock}"/><ellipse cx="14" cy="-1" rx="9" ry="4" fill="${C.rockL}"/><ellipse cx="-14" cy="-3" rx="7" ry="2.6" fill="#d8d5ca"/><ellipse cx="14" cy="-2" rx="7" ry="2.6" fill="#d8d5ca"/>` }),
  fence: () => ({ body: `${sh(26, 4)}${[-22, -7, 8, 23].map((x) => `<rect x="${x - 2}" y="-20" width="4" height="20" rx="1" fill="${C.woodD}"/>`).join('')}<rect x="-25" y="-16" width="50" height="3" rx="1" fill="${C.wood}"/><rect x="-25" y="-8" width="50" height="3" rx="1" fill="${C.wood}"/>` }),
  bench: () => ({ body: `${sh(22, 5)}<rect x="-18" y="-10" width="3" height="10" fill="${C.woodD}"/><rect x="15" y="-10" width="3" height="10" fill="${C.woodD}"/><rect x="-21" y="-13" width="42" height="5" rx="1.5" fill="${C.wood}"/><rect x="-19" y="-25" width="3" height="13" fill="${C.woodD}"/><rect x="16" y="-25" width="3" height="13" fill="${C.woodD}"/><rect x="-21" y="-26" width="42" height="4" rx="1.5" fill="${C.wood}"/><rect x="-21" y="-20" width="42" height="3" rx="1.5" fill="${C.wood}"/>` }),
  lantern: () => ({
    body: `${sh(8, 3)}<rect x="-1.6" y="-34" width="3.2" height="34" fill="#5d5247"/><path d="M-6,-46 L6,-46 L5,-36 L-5,-36Z" fill="#f8e2a0" stroke="#5d5247" stroke-width="1.5"/><path d="M-8,-46 L0,-52 L8,-46Z" fill="#5d5247"/><rect x="-5" y="-36" width="10" height="2" fill="#5d5247"/>`,
    glow: `${glowAt(0, -41, 34)}<path d="M-5,-45 L5,-45 L4,-37 L-4,-37Z" fill="#ffe9a6"/>`,
  }),
  garden: () => ({ body: `<path d="M-30,0 L-22,-16 L22,-16 L30,0Z" fill="#9b6f48"/>${[-10, -5].map((y, i) => `<path d="M${-27 + i * 3},${y + 4} L${27 - i * 3},${y + 4}" stroke="#7d5638" stroke-width="2"/>`).join('')}${[-20, -10, 0, 10, 20].map((x, i) => `<path d="M${x},${-3 - (i % 2) * 6} q-3,-5 -5,-6 M${x},${-3 - (i % 2) * 6} q3,-5 6,-6" stroke="#7fbf5a" stroke-width="2.2" stroke-linecap="round" fill="none"/>`).join('')}` }),
  table: () => ({ body: `${sh(26, 5)}<rect x="-14" y="-18" width="3" height="18" fill="${C.woodD}"/><rect x="11" y="-18" width="3" height="18" fill="${C.woodD}"/><ellipse cx="0" cy="-19" rx="18" ry="5" fill="${C.wood}"/><rect x="-28" y="-10" width="9" height="3" rx="1" fill="${C.wood}"/><rect x="-27" y="-8" width="2" height="8" fill="${C.woodD}"/><rect x="-22" y="-8" width="2" height="8" fill="${C.woodD}"/><rect x="19" y="-10" width="9" height="3" rx="1" fill="${C.wood}"/><rect x="20" y="-8" width="2" height="8" fill="${C.woodD}"/><rect x="25" y="-8" width="2" height="8" fill="${C.woodD}"/><circle cx="-4" cy="-22" r="2.5" fill="#fffaf0"/><rect x="4" y="-26" width="3" height="5" fill="#e8834f"/>` }),
  campfire: () => ({
    body: `${sh(16, 4)}${[-12, -6, 0, 6, 12].map((x, i) => `<ellipse cx="${x}" cy="${-1 - (i % 2)}" rx="4" ry="3" fill="${C.rockD}"/>`).join('')}<path d="M-10,-4 L10,-9 M-10,-9 L10,-4" stroke="${C.woodD}" stroke-width="4" stroke-linecap="round"/><g class="lw-flicker"><path d="M0,-30 C6,-22 9,-16 6,-9 C3,-6 -3,-6 -6,-9 C-9,-16 -4,-20 0,-30Z" fill="#f29a45"/><path d="M0,-22 C3,-17 4,-13 3,-10 C1,-9 -1,-9 -3,-10 C-4,-14 -2,-17 0,-22Z" fill="#ffd56b"/></g>`,
    glow: `${glowAt(0, -14, 46, 0.85)}`,
  }),
  hut: () => ({
    body: `${sh(34, 7)}<rect x="-24" y="-28" width="48" height="28" fill="${C.wall}"/><rect x="-24" y="-28" width="10" height="28" fill="${C.wallD}"/><path d="M-30,-26 L0,-52 L30,-26Z" fill="${C.roof}"/><path d="M-30,-26 L0,-52 L0,-26Z" fill="${C.roofD}" opacity=".5"/><rect x="-5" y="-16" width="10" height="16" rx="2" fill="${C.woodD}"/><rect x="9" y="-20" width="9" height="8" fill="#7d9fb0"/>`,
    glow: `${glowAt(13.5, -16, 30, 0.8)}<rect x="9" y="-20" width="9" height="8" fill="#ffe3a0"/>`,
  }),
  house: () => ({
    body: `${sh(48, 9)}<rect x="-36" y="-44" width="72" height="44" fill="${C.wall}"/><rect x="-36" y="-44" width="14" height="44" fill="${C.wallD}"/><rect x="18" y="-80" width="9" height="20" fill="#9b8a7a"/><path d="M-44,-42 L0,-78 L44,-42Z" fill="#6f8fa8"/><path d="M-44,-42 L0,-78 L0,-42Z" fill="#577690" opacity=".6"/><rect x="-7" y="-22" width="14" height="22" rx="2" fill="${C.woodD}"/><rect x="-28" y="-34" width="12" height="11" fill="#7d9fb0"/><rect x="16" y="-34" width="12" height="11" fill="#7d9fb0"/><rect x="-5" y="-60" width="10" height="9" rx="4" fill="#7d9fb0"/>`,
    glow: `${glowAt(0, -30, 60, 0.75)}<rect x="-28" y="-34" width="12" height="11" fill="#ffe3a0"/><rect x="16" y="-34" width="12" height="11" fill="#ffe3a0"/><rect x="-5" y="-60" width="10" height="9" rx="4" fill="#ffe3a0"/>`,
  }),
  well: () => ({ body: `${sh(22, 5)}<rect x="-16" y="-44" width="3" height="32" fill="${C.woodD}"/><rect x="13" y="-44" width="3" height="32" fill="${C.woodD}"/><path d="M-22,-42 L0,-56 L22,-42Z" fill="${C.roof}"/><rect x="-18" y="-16" width="36" height="16" rx="3" fill="${C.rock}"/><ellipse cx="0" cy="-16" rx="18" ry="5" fill="${C.rockL}"/><ellipse cx="0" cy="-16" rx="13" ry="3" fill="#3f6b7a"/><path d="M0,-42 L0,-26" stroke="#5d5247" stroke-width="1.2"/><rect x="-3" y="-27" width="6" height="5" fill="${C.wood}"/>` }),
  windmill: () => ({ body: `${sh(30, 6)}<path d="M-18,0 L-11,-70 L11,-70 L18,0Z" fill="${C.wall}"/><path d="M-18,0 L-11,-70 L-4,-70 L-6,0Z" fill="${C.wallD}"/><path d="M-14,-68 L0,-84 L14,-68Z" fill="${C.roof}"/><rect x="-5" y="-16" width="10" height="16" rx="4" fill="${C.woodD}"/><g class="lw-spin" style="transform-origin:0px -72px"><g fill="#f6ecd6" stroke="${C.woodD}" stroke-width="1.5">${[0, 90, 180, 270].map((a) => `<path transform="rotate(${a} 0 -72)" d="M-2,-72 L-6,-118 L6,-118 L2,-72Z"/>`).join('')}</g></g><circle cx="0" cy="-72" r="4" fill="${C.woodD}"/>` }),
  lighthouse: () => ({
    body: `${sh(24, 6)}<path d="M-16,0 L-10,-92 L10,-92 L16,0Z" fill="#f7f1e3"/><path d="M-15,-20 L15,-20 L14,-36 L-14,-36Z M-12,-56 L12,-56 L11,-72 L-11,-72Z" fill="#cf6a55"/><rect x="-12" y="-104" width="24" height="12" fill="#5d5247"/><rect x="-8" y="-102" width="16" height="8" fill="#fff3c4"/><path d="M-14,-104 L0,-116 L14,-104Z" fill="#cf6a55"/><rect x="-4" y="-12" width="8" height="12" rx="3" fill="${C.woodD}"/>`,
    glow: `${glowAt(0, -98, 70, 0.9)}<rect x="-8" y="-102" width="16" height="8" fill="#fff3c4"/>`,
  }),
  rabbit: () => ({ body: `${sh(9, 2.5)}<ellipse cx="0" cy="-6" rx="8" ry="6" fill="#f4ede2"/><circle cx="6" cy="-12" r="4.5" fill="#f4ede2"/><ellipse cx="5" cy="-20" rx="1.6" ry="5" fill="#f4ede2"/><ellipse cx="8" cy="-19" rx="1.6" ry="5" fill="#efe3d3"/><circle cx="7.5" cy="-12.5" r=".9" fill="#3b3330"/><circle cx="-8" cy="-6" r="2.2" fill="#fff"/>` }),
  cat: () => ({ body: `${sh(8, 2.5)}<path d="M-6,0 Q-8,-12 -2,-14 L4,-14 Q8,-12 6,0Z" fill="#e3a35f"/><circle cx="1" cy="-18" r="5.5" fill="#e3a35f"/><path d="M-4,-21 L-3,-27 L0,-22Z M2,-22 L5,-27 L6,-21Z" fill="#e3a35f"/><path d="M6,-2 Q14,-4 12,-12" stroke="#e3a35f" stroke-width="2.5" fill="none" stroke-linecap="round"/><circle cx="-1" cy="-18.5" r=".8" fill="#3b3330"/><circle cx="3" cy="-18.5" r=".8" fill="#3b3330"/>` }),
  deer: () => ({ body: `${sh(16, 3.5)}${[-9, -5, 6, 10].map((x) => `<rect x="${x - 1}" y="-14" width="2.2" height="14" fill="#9a6a45"/>`).join('')}<ellipse cx="0" cy="-17" rx="14" ry="7" fill="#b98059"/><path d="M10,-20 L15,-32 L19,-31 L16,-18Z" fill="#b98059"/><ellipse cx="18" cy="-33" rx="5" ry="3.5" fill="#b98059"/><path d="M16,-36 l-2,-7 m2,7 l3,-8 m-1,3 l3,-2" stroke="#7d5638" stroke-width="1.4" fill="none"/>${[[-6, -19], [0, -21], [5, -18]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3" fill="#f4e6d3"/>`).join('')}<circle cx="20" cy="-34" r=".8" fill="#3b3330"/>` }),
  duck: () => ({ body: `<ellipse cx="0" cy="0" rx="14" ry="3" fill="#ffffff" opacity=".35"/><g class="lw-bob"><path d="M-11,-3 Q-12,-11 -2,-10 L6,-10 Q11,-10 9,-3Z" fill="#f2ead8"/><circle cx="7" cy="-14" r="4.5" fill="#4f8a68"/><path d="M11,-14 L15,-13 L11,-12Z" fill="#e8a64f"/><path d="M-6,-7 Q0,-9 4,-6" stroke="#cbbd9f" stroke-width="1.5" fill="none"/></g>` }),
  cloud: () => ({ body: `<g class="lw-bob-slow" opacity=".92"><ellipse cx="0" cy="-12" rx="40" ry="12" fill="#ffffff"/><circle cx="-14" cy="-20" r="14" fill="#ffffff"/><circle cx="8" cy="-24" r="17" fill="#ffffff"/><ellipse cx="0" cy="-6" rx="36" ry="5" fill="#e6eef3"/></g>` }),
  bird: () => ({ body: `<g class="lw-flap"><path d="M-12,-4 Q-6,-12 0,-4 Q6,-12 12,-4" stroke="#4d4a52" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>` }),
  lily: () => ({ body: `<path d="M0,0 m-11,0 a11,4.5 0 1,0 22,0 a11,4.5 0 1,0 -22,0" fill="#5f9e5c"/><path d="M0,0 L11,-1 L10,2Z" fill="${C.water}"/><path d="M-3,-1 L-5,-7 L-1,-3 L0,-9 L1,-3 L5,-7 L3,-1Z" fill="#f4b8c6"/>` }),
  boat: () => ({ body: `<ellipse cx="0" cy="1" rx="30" ry="4" fill="#ffffff" opacity=".35"/><g class="lw-bob"><path d="M-26,-8 L26,-8 L18,2 L-18,2Z" fill="${C.wood}"/><path d="M-26,-8 L26,-8 L24,-5 L-24,-5Z" fill="${C.woodD}"/><rect x="-1" y="-48" width="2.4" height="40" fill="#6b5240"/><path d="M2,-46 L22,-14 L2,-14Z" fill="#f6ecd6"/><path d="M-2,-40 L-16,-14 L-2,-14Z" fill="#e9c9a5"/></g>` }),
  pier: () => ({ body: `${[-30, -10, 10, 30].map((x) => `<rect x="${x - 2}" y="-4" width="4" height="12" fill="${C.woodD}"/>`).join('')}<path d="M-38,-6 L38,-6 L34,0 L-34,0Z" fill="${C.wood}"/>${[-28, -18, -8, 2, 12, 22].map((x) => `<path d="M${x},-6 L${x - 1},0" stroke="${C.woodD}" stroke-width="1"/>`).join('')}` }),
  // nature-only pieces
  shell: () => ({ body: `<path d="M-4,0 Q-5,-6 0,-7 Q5,-6 4,0Z" fill="#f6d9c8"/><path d="M0,0 L0,-6 M-2,0 L-2.5,-5 M2,0 L2.5,-5" stroke="#d9ab95" stroke-width=".8"/>` }),
  driftwood: () => ({ body: `<path d="M-16,-1 Q0,-6 16,-3" stroke="#b49b7d" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M6,-4 l5,-5" stroke="#b49b7d" stroke-width="2.5" stroke-linecap="round"/>` }),
  butterfly: () => ({ body: `<g class="lw-flap"><path d="M0,-18 q-6,-6 -7,0 q2,4 7,0 q6,-6 7,0 q-2,4 -7,0" fill="#f2c25e"/></g>` }),
};

export function drawItem(id, opts = {}) {
  const f = ART[id];
  return f ? f(opts) : { body: '' };
}

/** A tiny standalone SVG for menus. */
const BOX = { s: '-22 -36 44 44', m: '-34 -58 68 68', l: '-46 -84 92 92', xl: '-62 -122 124 128' };
export function thumbSVG(id, size = 'm') {
  return `<svg viewBox="${BOX[size] || BOX.m}" class="thumb" aria-hidden="true">${drawItem(id).body}</svg>`;
}
