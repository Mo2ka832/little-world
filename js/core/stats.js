// Aggregation. Sessions are split at local midnight so cross-day records count on the right day.
import { dateKey, addDays, dayStart, rangeKeys } from './util.js';

function intervals(s) {
  if (s.segments && s.segments.length) return s.segments.filter((g) => g.e != null);
  return [{ s: s.start, e: s.end }];
}
/** [{date, ms}] for one session */
export function splitByDay(s) {
  const map = new Map();
  for (const g of intervals(s)) {
    let a = g.s;
    while (a < g.e) {
      const k = dateKey(a);
      const b = Math.min(g.e, dayStart(addDays(k, 1)));
      map.set(k, (map.get(k) || 0) + (b - a));
      a = b;
    }
  }
  return [...map].map(([date, ms]) => ({ date, ms }));
}

/**
 * @param sessions all sessions
 * @param taskById Map id->task
 * @returns {total, days:[{date,ms}], byTask:Map, byCategory:Map, timerMs, manualMs, count}
 */
export function aggregate(sessions, taskById, from, to) {
  const days = new Map(rangeKeys(from, to).map((k) => [k, 0]));
  const byTask = new Map(), byCategory = new Map();
  let total = 0, timerMs = 0, manualMs = 0, count = 0;
  for (const s of sessions) {
    if (s.deleted) continue;
    if (s.end < dayStart(from) || s.start >= dayStart(addDays(to, 1))) continue;
    let used = false;
    for (const { date, ms } of splitByDay(s)) {
      if (date < from || date > to) continue;
      used = true;
      days.set(date, days.get(date) + ms);
      total += ms;
      byTask.set(s.taskId, (byTask.get(s.taskId) || 0) + ms);
      const t = taskById.get(s.taskId);
      const cat = (t && t.categoryId) || s.categoryId || null;
      byCategory.set(cat, (byCategory.get(cat) || 0) + ms);
      if (s.source === 'manual') manualMs += ms; else timerMs += ms;
    }
    if (used) count++;
  }
  return { total, days: [...days].map(([date, ms]) => ({ date, ms })), byTask, byCategory, timerMs, manualMs, count };
}
