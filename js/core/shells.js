// Shells ledger. Balance is always the sum of ledger entries, so it can be recomputed from history.
// Session rewards are reconciled: expected(session) - credited(session) => a correcting entry.
import { segmentsMs } from './timer.js';
import { uid } from './util.js';

export const SHELLS_PER_MINUTE = 1;

export function sessionMs(s) {
  if (!s || s.deleted) return 0;
  if (s.segments && s.segments.length) return segmentsMs(s.segments);
  return Math.max(0, (s.end ?? 0) - (s.start ?? 0));
}
export const sessionMinutes = (s) => Math.floor(sessionMs(s) / 60000);
export const expectedShells = (s) => sessionMinutes(s) * SHELLS_PER_MINUTE;

export const balance = (ledger) => ledger.reduce((a, e) => a + e.amount, 0);
export function totals(ledger) {
  let earned = 0, spent = 0;
  for (const e of ledger) {
    if (e.kind === 'spend') spent -= e.amount;
    else earned += e.amount;
  }
  return { earned, spent, balance: earned - spent };
}
export function creditedFor(ledger, sessionId) {
  let c = 0;
  for (const e of ledger) if (e.sessionId === sessionId) c += e.amount;
  return c;
}

/** Returns a ledger entry that brings this session's credit to the expected value, or null. */
export function reconcileSession(ledger, session, now = Date.now(), reason = '') {
  const credited = creditedFor(ledger, session.id);
  const exp = expectedShells(session);
  const delta = exp - credited;
  if (delta === 0) return null;
  const first = !ledger.some((e) => e.sessionId === session.id);
  return {
    id: first ? `earn_${session.id}` : uid('adj_'),
    kind: first ? 'earn' : 'adjust',
    amount: delta,
    sessionId: session.id,
    taskId: session.taskId,
    at: now,
    reason: reason || (first ? '活動の記録' : session.deleted ? '記録の削除' : '記録の修正'),
  };
}
/** Reconcile every session (and sessions that no longer exist). */
export function reconcileAll(ledger, sessions, now = Date.now()) {
  const out = [];
  const work = [...ledger];
  const ids = new Set(sessions.map((s) => s.id));
  for (const s of sessions) {
    const e = reconcileSession(work, s, now);
    if (e) { out.push(e); work.push(e); }
  }
  const orphan = new Map();
  for (const e of work) if (e.sessionId && !ids.has(e.sessionId)) orphan.set(e.sessionId, (orphan.get(e.sessionId) || 0) + e.amount);
  for (const [sid, amt] of orphan) {
    if (amt !== 0) out.push({ id: uid('adj_'), kind: 'adjust', amount: -amt, sessionId: sid, at: now, reason: '整合性の修正' });
  }
  return out;
}
export function spendEntry(decorId, item, now = Date.now()) {
  return { id: `spend_${decorId}`, kind: 'spend', amount: -item.price, itemId: item.id, decorId, at: now, reason: `${item.name}を購入` };
}
