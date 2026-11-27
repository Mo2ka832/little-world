// Pure helpers (no DOM). Shared by UI and tests.
export const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const pad = (n) => String(n).padStart(2, '0');
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function dateKey(d = new Date()) {
  d = d instanceof Date ? d : new Date(d);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function parseDateKey(k) {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(k, n) {
  const d = parseDateKey(k);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}
export const dayStart = (k) => parseDateKey(k).getTime();
export const dayEnd = (k) => parseDateKey(addDays(k, 1)).getTime(); // exclusive
/** whole days from a to b (b - a), DST-safe */
export function diffDays(a, b) {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}
export const weekday = (k) => parseDateKey(k).getDay();
export function weekStart(k, startsOn = 1) {
  const wd = weekday(k);
  return addDays(k, -((wd - startsOn + 7) % 7));
}
export const monthStart = (k) => k.slice(0, 8) + '01';
export function daysInMonth(y, m /* 1-12 */) {
  return new Date(y, m, 0).getDate();
}
export function addMonths(k, n) {
  const d = parseDateKey(monthStart(k));
  d.setMonth(d.getMonth() + n);
  return dateKey(d);
}
export function rangeKeys(from, to) {
  const out = [];
  for (let k = from; k <= to; k = addDays(k, 1)) out.push(k);
  return out;
}

export const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

export function fmtDuration(ms) {
  const m = Math.floor(Math.max(0, ms) / 60000);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  if (h === 0) return `${mm}分`;
  return mm ? `${h}時間${mm}分` : `${h}時間`;
}
export function fmtShort(ms) {
  const m = Math.floor(Math.max(0, ms) / 60000);
  const h = Math.floor(m / 60);
  return h ? `${h}h${pad(m % 60)}m` : `${m}m`;
}
export function fmtClock(ms) {
  const s = Math.floor(Math.max(0, ms) / 1000);
  const h = Math.floor(s / 3600);
  return `${h}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}
export function timeStr(ts) {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function fmtDateJP(k, withWeekday = true) {
  const d = parseDateKey(k);
  return `${d.getMonth() + 1}月${d.getDate()}日` + (withWeekday ? `（${WEEKDAYS[d.getDay()]}）` : '');
}
/** combine "YYYY-MM-DD" + "HH:MM" into a local timestamp */
export function combine(k, hm) {
  const [h, m] = hm.split(':').map(Number);
  const d = parseDateKey(k);
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

/** Deterministic PRNG for the island layout */
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
