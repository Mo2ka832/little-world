// Recurrence rules and "which tasks show on a given day".
// rule: { type: 'daily' } | { type: 'weekly', days: [0..6] } | { type: 'monthly', day: 1..31 } | { type: 'interval', every: n }
import { diffDays, weekday, parseDateKey, daysInMonth, addDays, WEEKDAYS } from './util.js';

export function occursOn(task, k) {
  const r = task.repeat;
  if (!r) return false;
  const start = task.repeatStart || (task.createdAt ? new Date(task.createdAt).toISOString().slice(0, 10) : k);
  if (k < start) return false;
  if (task.repeatEnd && k > task.repeatEnd) return false;
  switch (r.type) {
    case 'daily': return true;
    case 'weekly': return (r.days && r.days.length ? r.days : [weekday(start)]).includes(weekday(k));
    case 'monthly': {
      const d = parseDateKey(k);
      const dim = daysInMonth(d.getFullYear(), d.getMonth() + 1);
      return d.getDate() === Math.min(r.day || 1, dim);
    }
    case 'interval': return diffDays(start, k) % Math.max(1, r.every || 1) === 0;
    default: return false;
  }
}
export function prevOccurrence(task, k, maxBack = 62) {
  for (let i = 1; i <= maxBack; i++) {
    const p = addDays(k, -i);
    if (occursOn(task, p)) return p;
  }
  return null;
}
export function describeRepeat(r) {
  if (!r) return '';
  switch (r.type) {
    case 'daily': return '毎日';
    case 'weekly': return r.days && r.days.length === 7 ? '毎日' : '毎週 ' + (r.days || []).slice().sort().map((d) => WEEKDAYS[d]).join('・');
    case 'monthly': return `毎月${r.day}日`;
    case 'interval': return `${r.every}日ごと`;
    default: return '';
  }
}
export const occKey = (taskId, k) => `${taskId}@${k}`;

/**
 * Items shown for a date.
 * @returns [{ task, date, carried, done }]
 */
export function tasksForDate(tasks, occurrences, k, today, settings = {}) {
  const occ = occurrences instanceof Map ? occurrences : new Map(occurrences.map((o) => [o.id, o]));
  const out = [];
  for (const t of tasks) {
    if (t.deleted) continue;
    const carry = t.carryOver ?? (t.repeat ? settings.carryRepeat ?? false : settings.carrySingle ?? true);
    if (t.repeat) {
      if (occursOn(t, k)) out.push({ task: t, date: k, carried: false, done: !!occ.get(occKey(t.id, k))?.done });
      else if (k === today && carry) {
        const p = prevOccurrence(t, k);
        if (p && !occ.get(occKey(t.id, p))?.done) out.push({ task: t, date: p, carried: true, done: false });
      }
    } else {
      const when = t.date || t.due;
      if (!when) continue;
      if (when === k) out.push({ task: t, date: k, carried: false, done: t.status === 'done' });
      else if (k === today && when < today && t.status !== 'done' && carry) out.push({ task: t, date: when, carried: true, done: false });
    }
  }
  return out;
}
