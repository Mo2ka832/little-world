// Backup / restore. Every record has a stable id, so merging is idempotent and never double-counts.
import { reconcileAll } from './shells.js';

export const APP_ID = 'little-world';
export const SCHEMA = 1;
export const COLLECTIONS = ['categories', 'tasks', 'sessions', 'occurrences', 'ledger', 'decor', 'templates'];

export function makeBackup(data, now = Date.now()) {
  const out = { app: APP_ID, schema: SCHEMA, exportedAt: new Date(now).toISOString(), data: {} };
  for (const c of COLLECTIONS) out.data[c] = data[c] || [];
  out.data.settings = data.settings || {};
  out.data.island = data.island || {};
  return out;
}

export function validateBackup(obj) {
  const errors = [];
  if (!obj || typeof obj !== 'object') return { ok: false, errors: ['JSONの形式が正しくありません'] };
  if (obj.app !== APP_ID) errors.push('このアプリのバックアップではありません');
  if (typeof obj.schema !== 'number' || obj.schema > SCHEMA) errors.push('未対応のバックアップ形式です');
  const counts = {};
  if (!obj.data || typeof obj.data !== 'object') errors.push('data がありません');
  else for (const c of COLLECTIONS) {
    const arr = obj.data[c] ?? [];
    if (!Array.isArray(arr)) { errors.push(`${c} が配列ではありません`); continue; }
    if (arr.some((r) => !r || typeof r.id !== 'string')) errors.push(`${c} にIDのない項目があります`);
    counts[c] = arr.length;
  }
  return { ok: errors.length === 0, errors, counts };
}

const stamp = (r) => r.updatedAt ?? r.at ?? r.createdAt ?? 0;

/** Compare incoming against local: how many are new / newer / identical-or-older. */
export function diffSummary(local, incoming) {
  const res = {};
  for (const c of COLLECTIONS) {
    const map = new Map((local[c] || []).map((r) => [r.id, r]));
    let added = 0, updated = 0, skipped = 0;
    for (const r of incoming[c] || []) {
      const l = map.get(r.id);
      if (!l) added++;
      else if (stamp(r) > stamp(l)) updated++;
      else skipped++;
    }
    res[c] = { added, updated, skipped };
  }
  return res;
}

/**
 * Merge by id: unknown ids are added, known ids keep the newer copy (updatedAt).
 * The Shells ledger is a union by id; afterwards rewards are reconciled against sessions,
 * so a restored record can never be credited twice.
 */
export function mergeData(local, incoming, now = Date.now()) {
  const out = {};
  for (const c of COLLECTIONS) {
    const map = new Map((local[c] || []).map((r) => [r.id, r]));
    for (const r of incoming[c] || []) {
      const l = map.get(r.id);
      if (!l || stamp(r) > stamp(l)) map.set(r.id, r);
    }
    out[c] = [...map.values()];
  }
  out.ledger.push(...reconcileAll(out.ledger, out.sessions, now));
  out.settings = { ...(incoming.settings || {}), ...(local.settings || {}) };
  out.island = local.island && local.island.seed ? local.island : incoming.island || {};
  return out;
}

/** Replace mode: take the backup as-is, but still make the ledger consistent. */
export function replaceData(incoming, now = Date.now()) {
  const out = {};
  for (const c of COLLECTIONS) out[c] = [...(incoming[c] || [])];
  out.ledger.push(...reconcileAll(out.ledger, out.sessions, now));
  out.settings = incoming.settings || {};
  out.island = incoming.island || {};
  return out;
}
