// Ambient sounds synthesized with the Web Audio API (no external audio files, no copyright issues).
let ctx = null, nodes = [], current = 'none';

function noiseBuffer(c, kind) {
  const len = c.sampleRate * 4, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  let last = 0, b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    else { b0 = 0.997 * b0 + 0.029 * w; b1 = 0.985 * b1 + 0.032 * w; b2 = 0.95 * b2 + 0.048 * w; d[i] = (b0 + b1 + b2 + w * 0.1) * 0.5; }
  }
  return buf;
}
function src(c, kind) { const s = c.createBufferSource(); s.buffer = noiseBuffer(c, kind); s.loop = true; return s; }
function lfo(c, freq, depth, target) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = freq; g.gain.value = depth; o.connect(g).connect(target); o.start(); return o; }

export function stopSound() { nodes.forEach((n) => { try { n.stop ? n.stop() : n.disconnect(); } catch {} }); nodes = []; current = 'none'; }
export function playSound(type, volume = 0.35) {
  stopSound();
  if (!type || type === 'none') return;
  ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
  ctx.resume();
  const master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination); nodes.push(master);
  if (type === 'waves') {
    const s = src(ctx, 'brown'), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'lowpass'; f.frequency.value = 600; g.gain.value = 0.5;
    s.connect(f).connect(g).connect(master); s.start();
    nodes.push(s, lfo(ctx, 0.09, 0.45, g.gain), lfo(ctx, 0.07, 300, f.frequency));
  } else if (type === 'rain') {
    const s = src(ctx, 'pink'), f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 900;
    const g = ctx.createGain(); g.gain.value = 0.9; s.connect(f).connect(g).connect(master); s.start(); nodes.push(s);
  } else if (type === 'wind' || type === 'forest') {
    const s = src(ctx, 'pink'), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 0.8; g.gain.value = type === 'forest' ? 0.35 : 0.7;
    s.connect(f).connect(g).connect(master); s.start();
    nodes.push(s, lfo(ctx, 0.05, 250, f.frequency), lfo(ctx, 0.11, 0.25, g.gain));
    if (type === 'forest') {
      const chirp = () => {
        if (current !== 'forest') return;
        const t = ctx.currentTime, o = ctx.createOscillator(), cg = ctx.createGain();
        const base = 2400 + Math.random() * 1600;
        o.frequency.setValueAtTime(base, t); o.frequency.exponentialRampToValueAtTime(base * 1.4, t + 0.08); o.frequency.exponentialRampToValueAtTime(base * 0.9, t + 0.16);
        cg.gain.setValueAtTime(0, t); cg.gain.linearRampToValueAtTime(0.08, t + 0.02); cg.gain.linearRampToValueAtTime(0, t + 0.18);
        o.connect(cg).connect(master); o.start(t); o.stop(t + 0.2);
        setTimeout(chirp, 1500 + Math.random() * 5000);
      };
      setTimeout(chirp, 800);
    }
  }
  current = type;
}
export const currentSound = () => current;
export const SOUNDS = [['none', 'なし'], ['waves', '波'], ['rain', '雨'], ['wind', '風'], ['forest', '森と小鳥']];
