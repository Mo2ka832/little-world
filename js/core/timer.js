// Timer state is derived purely from stored timestamps, never from a ticking counter.
// timer = { id, taskId, startedAt, segments: [{ s, e|null }] }  (last segment open => running)
import { uid } from './util.js';

export function startTimer(taskId, now = Date.now()) {
  return { id: uid('ses_'), taskId, startedAt: now, segments: [{ s: now, e: null }] };
}
export const isRunning = (t) => !!t && t.segments.length > 0 && t.segments[t.segments.length - 1].e == null;
export const isPaused = (t) => !!t && !isRunning(t);

export function pauseTimer(t, now = Date.now()) {
  if (!isRunning(t)) return t;
  const segs = t.segments.map((x) => ({ ...x }));
  const last = segs[segs.length - 1];
  last.e = Math.max(last.s, now);
  return { ...t, segments: segs };
}
export function resumeTimer(t, now = Date.now()) {
  if (!t || isRunning(t)) return t;
  const lastEnd = t.segments.length ? t.segments[t.segments.length - 1].e : now;
  return { ...t, segments: [...t.segments.map((x) => ({ ...x })), { s: Math.max(now, lastEnd), e: null }] };
}
export function segmentsMs(segs, now = Date.now()) {
  let ms = 0;
  for (const g of segs) ms += Math.max(0, (g.e ?? now) - g.s);
  return ms;
}
export const elapsedMs = (t, now = Date.now()) => (t ? segmentsMs(t.segments, now) : 0);

/** Close the timer and turn it into a session record. `endAt` may trim the end (forgotten timer). */
export function finishTimer(t, now = Date.now(), endAt = null) {
  let segs = pauseTimer(t, now).segments.map((x) => ({ ...x }));
  if (endAt != null) {
    segs = segs.filter((g) => g.s < endAt).map((g) => ({ s: g.s, e: Math.min(g.e, endAt) }));
  }
  segs = segs.filter((g) => g.e > g.s);
  const start = segs.length ? segs[0].s : t.startedAt;
  const end = segs.length ? segs[segs.length - 1].e : start;
  return {
    id: t.id, taskId: t.taskId, source: 'timer', segments: segs, start, end,
    note: '', createdAt: now, updatedAt: now, deleted: false,
  };
}
/** Relabel the running measurement to another task (no split). */
export const changeTask = (t, taskId) => ({ ...t, taskId });

/** Re-time a session's active segments to a new [start, end] (keeps pauses inside the range). */
export function retime(segments, start, end) {
  if (!(end > start)) return [];
  let segs = (segments && segments.length ? segments : [{ s: start, e: end }])
    .map((g) => ({ s: Math.max(g.s, start), e: Math.min(g.e, end) }))
    .filter((g) => g.e > g.s);
  if (!segs.length) return [{ s: start, e: end }];
  segs[0].s = start;
  segs[segs.length - 1].e = end;
  return segs;
}
/** Sessions (non-deleted) whose active time overlaps [start, end). */
export function findOverlaps(sessions, start, end, excludeId = null) {
  return sessions.filter((x) => !x.deleted && x.id !== excludeId &&
    (x.segments && x.segments.length ? x.segments : [{ s: x.start, e: x.end }]).some((g) => g.s < end && start < g.e));
}
