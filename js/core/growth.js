// Island growth is driven ONLY by cumulative activity time (never by spending Shells, never decays).
import { sessionMs } from './shells.js';

export const STAGES = [
  { at: 0,    name: '小さな砂州',     desc: '海に浮かぶ小さな砂の島。ここから始まります。' },
  { at: 120,  name: '芽吹きの島',     desc: '草が生え始め、緑が広がります。' },
  { at: 360,  name: '茂みの島',       desc: '小さな植物や岩が増えます。' },
  { at: 720,  name: '小さな森',       desc: '木々が集まり、小さな森ができます。' },
  { at: 1440, name: '水辺の島',       desc: '土地が広がり、池と小川が生まれます。' },
  { at: 2400, name: '山と滝の島',     desc: '山がそびえ、滝が流れ落ちます。' },
  { at: 3600, name: '生き物の島',     desc: '鳥や動物が訪れるようになります。' },
  { at: 5400, name: '豊かな自然の島', desc: '花畑が広がる、豊かな島になりました。' },
];
/** After the last stage, a "bloom" adds more flora every BLOOM_EVERY minutes (forever). */
export const BLOOM_EVERY = 1800;

export const totalActiveMs = (sessions) => sessions.reduce((a, s) => a + sessionMs(s), 0);

export function stageInfo(totalMin) {
  let stage = 0;
  for (let i = 0; i < STAGES.length; i++) if (totalMin >= STAGES[i].at) stage = i;
  const last = STAGES.length - 1;
  let nextAt, prevAt, bloom = 0;
  if (stage < last) {
    prevAt = STAGES[stage].at; nextAt = STAGES[stage + 1].at;
  } else {
    bloom = Math.floor((totalMin - STAGES[last].at) / BLOOM_EVERY);
    prevAt = STAGES[last].at + bloom * BLOOM_EVERY; nextAt = prevAt + BLOOM_EVERY;
  }
  return {
    stage, bloom, name: STAGES[stage].name, desc: STAGES[stage].desc,
    totalMin, prevAt, nextAt,
    nextName: stage < last ? STAGES[stage + 1].name : `開花 ${bloom + 1}`,
    remainingMin: nextAt - totalMin,
    progress: (totalMin - prevAt) / (nextAt - prevAt),
  };
}

/** When was each stage reached? Derived from history, nothing stored. */
export function stageHistory(sessions) {
  const live = sessions.filter((s) => !s.deleted).sort((a, b) => a.end - b.end);
  const reached = [{ stage: 0, at: live.length ? live[0].start : null }];
  let acc = 0, next = 1;
  for (const s of live) {
    acc += sessionMs(s) / 60000;
    while (next < STAGES.length && acc >= STAGES[next].at) { reached.push({ stage: next, at: s.end }); next++; }
  }
  return reached;
}
