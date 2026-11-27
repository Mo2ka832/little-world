// Application state + actions. UI calls these; they persist to IndexedDB atomically.
// No DOM code here, so this layer could be reused by a native shell later.
import * as db from './db.js';
import { uid, dateKey } from '../core/util.js';
import * as T from '../core/timer.js';
import * as S from '../core/shells.js';
import { COLLECTIONS, makeBackup, mergeData, replaceData } from '../core/backup.js';
import { stageInfo, totalActiveMs } from '../core/growth.js';
import { occKey } from '../core/recurrence.js';
import { ITEMS } from '../island/catalog.js';

export const DEFAULT_SETTINGS = {
  appName: 'Little World',
  theme: 'system', // system | light | dark
  carrySingle: true,
  carryRepeat: false,
  weekStartsOn: 1,
  pomodoro: { enabled: false, focus: 25, short: 5, long: 15, rounds: 4 },
  sound: { type: 'none', volume: 0.35 },
  timerNotification: false,
  sky: 'auto', // auto | morning | day | evening | night
};

const DEFAULT_CATEGORIES = [
  ['勉強', '#5b8def'], ['大学', '#7a6ff0'], ['家事', '#e0904f'], ['掃除', '#3fb0a5'],
  ['身支度', '#d77fa1'], ['運動', '#5fae5a'], ['趣味', '#c9a03c'], ['手続き', '#8a8f98'], ['その他', '#a0907c'],
];
const DEFAULT_TEMPLATES = [
  ['朝の支度', [['顔を洗う', '身支度', 5], ['着替え', '身支度', 5], ['朝ごはん', '家事', 15]]],
  ['掃除セット', [['机の整理', '掃除', 10], ['床掃除', '掃除', 15], ['ゴミ出し', '家事', 5]]],
  ['勉強セット', [['授業の復習', '大学', 30], ['演習問題', '勉強', 45]]],
  ['就寝前の準備', [['入浴', '身支度', 20], ['明日の準備', '身支度', 10], ['ストレッチ', '運動', 10]]],
];

export const state = {
  categories: [], tasks: [], sessions: [], occurrences: [], ledger: [], decor: [], templates: [],
  settings: { ...DEFAULT_SETTINGS }, island: { seed: 1 }, timer: null, loaded: false,
};

const listeners = new Set();
export const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));
function emit() { for (const fn of listeners) fn(state); }

const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('little-world') : null;
if (channel) channel.onmessage = () => load().catch(console.error);

async function commit(ops) {
  await db.write(ops);
  emit();
  channel?.postMessage('changed');
}
const now = () => Date.now();
const upsert = (arr, rec) => {
  const i = arr.findIndex((x) => x.id === rec.id);
  if (i >= 0) arr[i] = rec; else arr.push(rec);
};

export async function load() {
  const loaded = await Promise.all(COLLECTIONS.map((c) => db.getAll(c)));
  COLLECTIONS.forEach((c, i) => (state[c] = loaded[i]));
  const [settings, island, timer, seeded] = await Promise.all(['settings', 'island', 'timer', 'seeded'].map(db.getKV));
  state.settings = { ...DEFAULT_SETTINGS, ...(settings || {}), pomodoro: { ...DEFAULT_SETTINGS.pomodoro, ...(settings?.pomodoro || {}) }, sound: { ...DEFAULT_SETTINGS.sound, ...(settings?.sound || {}) } };
  state.island = island || { seed: Math.floor(Math.random() * 1e9) };
  state.timer = timer || null;
  if (!seeded) await seed();
  state.loaded = true;
  emit();
}

async function seed() {
  const t = now();
  const cats = DEFAULT_CATEGORIES.map(([name, color], i) => ({ id: uid('cat_'), name, color, order: i, createdAt: t, updatedAt: t, deleted: false }));
  const byName = Object.fromEntries(cats.map((c) => [c.name, c.id]));
  const tpls = DEFAULT_TEMPLATES.map(([name, items], i) => ({
    id: uid('tpl_'), name, order: i, createdAt: t, updatedAt: t, deleted: false,
    items: items.map(([title, cat, plannedMin]) => ({ title, categoryId: byName[cat], plannedMin })),
  }));
  state.categories = cats; state.templates = tpls;
  await db.write([
    ...cats.map((c) => ({ store: 'categories', put: c })),
    ...tpls.map((x) => ({ store: 'templates', put: x })),
    { kv: 'island', value: state.island },
    { kv: 'seeded', value: true },
  ]);
}

// ---------- derived ----------
export const live = (arr) => arr.filter((x) => !x.deleted);
export const taskById = () => new Map(state.tasks.map((t) => [t.id, t]));
export const catById = () => new Map(state.categories.map((c) => [c.id, c]));
export const occMap = () => new Map(state.occurrences.map((o) => [o.id, o]));
export const shellBalance = () => S.balance(state.ledger);
export const growth = () => stageInfo(Math.floor(totalActiveMs(state.sessions) / 60000));
export function taskDepth(id) {
  const m = taskById(); let d = 0, t = m.get(id);
  while (t && t.parentId && d < 10) { d++; t = m.get(t.parentId); }
  return d;
}
export function descendants(id) {
  const out = []; const stack = [id];
  while (stack.length) {
    const p = stack.pop();
    for (const t of state.tasks) if (t.parentId === p && !t.deleted) { out.push(t); stack.push(t.id); }
  }
  return out;
}
export const MAX_DEPTH = 2; // root + 2 levels of subtasks

/** Returns true only the first time a stage is ever reached (used for the one-time celebration). */
export async function claimStage(stage) {
  if (stage <= (state.island.maxStage || 0)) return false;
  state.island = { ...state.island, maxStage: stage };
  await commit([{ kv: 'island', value: state.island }]);
  return true;
}

// ---------- settings ----------
export async function updateSettings(patch) {
  state.settings = { ...state.settings, ...patch };
  await commit([{ kv: 'settings', value: state.settings }]);
}

// ---------- categories ----------
export async function saveCategory(c) {
  const t = now();
  const rec = { id: c.id || uid('cat_'), name: c.name.trim() || '無題', color: c.color || '#a0907c', order: c.order ?? state.categories.length, createdAt: c.createdAt || t, updatedAt: t, deleted: false };
  upsert(state.categories, rec);
  await commit([{ store: 'categories', put: rec }]);
  return rec;
}
export async function deleteCategory(id) {
  const t = now(); const ops = [];
  const c = state.categories.find((x) => x.id === id); if (!c) return;
  const rec = { ...c, deleted: true, updatedAt: t }; upsert(state.categories, rec); ops.push({ store: 'categories', put: rec });
  for (const task of state.tasks) if (task.categoryId === id) {
    const r = { ...task, categoryId: null, updatedAt: t }; upsert(state.tasks, r); ops.push({ store: 'tasks', put: r });
  }
  await commit(ops);
}

// ---------- tasks ----------
export async function saveTask(fields) {
  const t = now();
  const prev = fields.id ? state.tasks.find((x) => x.id === fields.id) : null;
  const rec = {
    title: '', categoryId: null, parentId: null, note: '', priority: 0, plannedMin: null, targetMin: null,
    date: null, due: null, repeat: null, repeatStart: null, carryOver: null, tags: [], color: null,
    status: 'todo', completedAt: null, order: t, createdAt: t, deleted: false,
    ...(prev || {}), ...fields, id: fields.id || uid('task_'), updatedAt: t,
  };
  rec.title = (rec.title || '').trim() || '無題のタスク';
  if (rec.repeat && !rec.repeatStart) rec.repeatStart = rec.date || dateKey();
  if (rec.parentId && rec.parentId === rec.id) rec.parentId = null;
  if (rec.status === 'done' && !rec.completedAt) rec.completedAt = t;
  if (rec.status !== 'done') rec.completedAt = null;
  upsert(state.tasks, rec);
  await commit([{ store: 'tasks', put: rec }]);
  return rec;
}
export async function deleteTask(id) {
  const t = now();
  const list = [state.tasks.find((x) => x.id === id), ...descendants(id)].filter(Boolean);
  const ops = list.map((x) => { const r = { ...x, deleted: true, updatedAt: t }; upsert(state.tasks, r); return { store: 'tasks', put: r }; });
  await commit(ops);
}
export async function setTaskStatus(id, status) {
  const task = state.tasks.find((x) => x.id === id); if (!task) return;
  return saveTask({ ...task, status, completedAt: status === 'done' ? now() : null });
}
/** Complete/uncomplete a day item (recurring tasks are tracked per occurrence date). */
export async function setItemDone(task, date, done) {
  if (!task.repeat) return setTaskStatus(task.id, done ? 'done' : (hasSessions(task.id) ? 'doing' : 'todo'));
  const id = occKey(task.id, date); const t = now();
  const rec = { id, taskId: task.id, date, done, doneAt: done ? t : null, updatedAt: t };
  upsert(state.occurrences, rec);
  await commit([{ store: 'occurrences', put: rec }]);
}
export const hasSessions = (taskId) => state.sessions.some((s) => s.taskId === taskId && !s.deleted);

function markDoing(taskId, ops) {
  const task = state.tasks.find((x) => x.id === taskId);
  if (task && !task.repeat && task.status === 'todo') {
    const r = { ...task, status: 'doing', updatedAt: now() }; upsert(state.tasks, r); ops.push({ store: 'tasks', put: r });
  }
}

// ---------- timer ----------
export async function startTimer(taskId) {
  if (state.timer) throw new Error('すでに計測中です');
  state.timer = T.startTimer(taskId, now());
  const ops = [{ kv: 'timer', value: state.timer }];
  markDoing(taskId, ops);
  await commit(ops);
}
export async function pauseTimer() { if (!state.timer) return; state.timer = T.pauseTimer(state.timer, now()); await commit([{ kv: 'timer', value: state.timer }]); }
export async function resumeTimer() { if (!state.timer) return; state.timer = T.resumeTimer(state.timer, now()); await commit([{ kv: 'timer', value: state.timer }]); }
export async function changeTimerTask(taskId) {
  if (!state.timer) return;
  state.timer = T.changeTask(state.timer, taskId);
  const ops = [{ kv: 'timer', value: state.timer }]; markDoing(taskId, ops);
  await commit(ops);
}
function sessionOps(session, ops) {
  const task = state.tasks.find((x) => x.id === session.taskId);
  session.categoryId = task?.categoryId ?? null;
  session.taskTitle = task?.title ?? '';
  upsert(state.sessions, session); ops.push({ store: 'sessions', put: session });
  const e = S.reconcileSession(state.ledger, session, now());
  if (e) { state.ledger.push(e); ops.push({ store: 'ledger', put: e }); }
}
/**
 * Stop the timer. save=false discards. The session id equals the timer id, and the reward is
 * reconciled, so saving twice (e.g. two tabs) can never pay twice.
 */
export async function stopTimer({ save = true, note = '', endAt = null, markDone = false, doneDate = null, nextTaskId = null } = {}) {
  if (!state.timer) return null;
  const t = now();
  const session = T.finishTimer(state.timer, t, endAt);
  session.note = note;
  const ops = [];
  if (save && session.segments.length) sessionOps(session, ops);
  state.timer = null;
  if (nextTaskId) { state.timer = T.startTimer(nextTaskId, t); markDoing(nextTaskId, ops); ops.push({ kv: 'timer', value: state.timer }); }
  else ops.push({ kv: 'timer', del: true });
  await commit(ops);
  if (markDone && save) {
    const task = state.tasks.find((x) => x.id === session.taskId);
    if (task) await setItemDone(task, doneDate || dateKey(), true);
  }
  return save ? session : null;
}

// ---------- sessions (records) ----------
export function overlapsFor(start, end, excludeId = null) {
  const list = T.findOverlaps(state.sessions, start, end, excludeId);
  if (state.timer && T.findOverlaps([{ id: '__timer', segments: state.timer.segments.map((g) => ({ s: g.s, e: g.e ?? now() })) }], start, end).length) list.push({ id: '__timer', taskId: state.timer.taskId, start: state.timer.startedAt, end: now() });
  return list;
}
export async function saveManual({ id, taskId, start, end, note = '' }) {
  if (!(end > start)) throw new Error('終了時刻は開始時刻より後にしてください');
  if (end > now() + 60000) throw new Error('未来の時間は記録できません');
  if (overlapsFor(start, end, id).length) throw new Error('この時間帯にはすでに記録があります（二重計上を防ぐため保存できません）');
  const t = now();
  const prev = id ? state.sessions.find((x) => x.id === id) : null;
  const session = prev
    ? { ...prev, taskId, start, end, segments: T.retime(prev.segments, start, end), note, updatedAt: t }
    : { id: uid('ses_'), taskId, source: 'manual', start, end, segments: [{ s: start, e: end }], note, createdAt: t, updatedAt: t, deleted: false };
  const ops = []; sessionOps(session, ops); markDoing(taskId, ops);
  await commit(ops);
  return session;
}
export async function deleteSession(id) {
  const prev = state.sessions.find((x) => x.id === id); if (!prev) return;
  const session = { ...prev, deleted: true, updatedAt: now() };
  const ops = []; sessionOps(session, ops);
  await commit(ops);
}

// ---------- island shop ----------
export async function buyItem(itemId) {
  const item = ITEMS.find((i) => i.id === itemId);
  if (!item) throw new Error('不明なアイテムです');
  if (growth().stage < item.stage) throw new Error('まだ解放されていません');
  if (shellBalance() < item.price) throw new Error('Shellsが足りません');
  const t = now();
  const d = { id: uid('dec_'), itemId, placed: false, x: null, y: null, flip: false, purchasedAt: t, updatedAt: t };
  const e = S.spendEntry(d.id, item, t);
  state.decor.push(d); state.ledger.push(e);
  await commit([{ store: 'decor', put: d }, { store: 'ledger', put: e }]);
  return d;
}
export async function updateDecor(id, patch) {
  const d = state.decor.find((x) => x.id === id); if (!d) return;
  const rec = { ...d, ...patch, updatedAt: now() }; upsert(state.decor, rec);
  await commit([{ store: 'decor', put: rec }]);
}
export const placeDecor = (id, x, y) => updateDecor(id, { placed: true, x: Math.round(x), y: Math.round(y) });
export const storeDecor = (id) => updateDecor(id, { placed: false });

// ---------- templates ----------
export async function saveTemplate(tpl) {
  const t = now();
  const rec = { order: state.templates.length, createdAt: t, deleted: false, ...tpl, id: tpl.id || uid('tpl_'), updatedAt: t };
  upsert(state.templates, rec);
  await commit([{ store: 'templates', put: rec }]);
  return rec;
}
export async function deleteTemplate(id) {
  const x = state.templates.find((v) => v.id === id); if (!x) return;
  const rec = { ...x, deleted: true, updatedAt: now() }; upsert(state.templates, rec);
  await commit([{ store: 'templates', put: rec }]);
}
export async function applyTemplate(id, date) {
  const tpl = state.templates.find((v) => v.id === id); if (!tpl) return 0;
  const t = now(); const ops = [];
  tpl.items.forEach((it, i) => {
    const rec = { id: uid('task_'), title: it.title, categoryId: it.categoryId || null, parentId: null, note: '', priority: 0, plannedMin: it.plannedMin || null, targetMin: null, date, due: null, repeat: null, repeatStart: null, carryOver: null, tags: [], color: null, status: 'todo', completedAt: null, order: t + i, createdAt: t, updatedAt: t, deleted: false };
    state.tasks.push(rec); ops.push({ store: 'tasks', put: rec });
  });
  await commit(ops);
  return ops.length;
}

// ---------- backup ----------
export const exportBackup = () => makeBackup(state);
export async function importBackup(backup, mode = 'merge') {
  const before = makeBackup(state);
  const local = Object.fromEntries([...COLLECTIONS.map((c) => [c, state[c]]), ['settings', state.settings], ['island', state.island]]);
  const next = mode === 'replace' ? replaceData(backup.data) : mergeData(local, backup.data);
  const ops = [{ kv: 'preImportBackup', value: before }];
  for (const c of COLLECTIONS) { ops.push({ store: c, clear: true }); for (const r of next[c]) ops.push({ store: c, put: r }); }
  ops.push({ kv: 'settings', value: { ...DEFAULT_SETTINGS, ...next.settings } });
  if (next.island && next.island.seed) ops.push({ kv: 'island', value: next.island });
  await db.write(ops);
  await load();
  channel?.postMessage('changed');
}
export const getPreImportBackup = () => db.getKV('preImportBackup');
export async function eraseAll() {
  const ops = COLLECTIONS.map((c) => ({ store: c, clear: true }));
  for (const k of ['settings', 'island', 'timer', 'seeded', 'preImportBackup']) ops.push({ kv: k, del: true });
  await db.write(ops);
  await load();
}
