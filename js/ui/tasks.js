// Tasks tab: hierarchical list grouped by category, task detail, task editor.
import * as store from '../data/store.js';
import { state } from '../data/store.js';
import { esc, openSheet, toast, actions, confirmDialog, formValues } from './dom.js';
import { taskRow, taskTimeTotal, PRIORITY, STATUS, taskPath, startTask } from './shared.js';
import { dateKey, fmtDuration, fmtDateJP, timeStr, WEEKDAYS } from '../core/util.js';
import { describeRepeat, occKey } from '../core/recurrence.js';
import { sessionMs } from '../core/shells.js';
import { openRecordEditor } from './records.js';

const ui = { filter: 'open', q: '', collapsed: new Set() };
export const COLORS = ['#e57373', '#f0a35e', '#e6c35c', '#7cbf6b', '#4fb3a9', '#5b8def', '#9a7fe0', '#d77fa1'];

function isDone(t, today) {
  return t.repeat ? !!state.occurrences.find((o) => o.id === occKey(t.id, today))?.done : t.status === 'done';
}

export function renderTasks() {
  const today = dateKey();
  const cats = store.catById(), map = store.taskById();
  const all = store.live(state.tasks);
  const kids = new Map();
  for (const t of all) { const p = t.parentId && map.get(t.parentId) && !map.get(t.parentId).deleted ? t.parentId : null; if (!kids.has(p)) kids.set(p, []); kids.get(p).push(t); }
  const sort = (a, b) => (isDone(a, today) - isDone(b, today)) || (b.priority - a.priority) || (a.order - b.order);
  const q = ui.q.toLowerCase();
  const visible = (t) => {
    const self = (!q || t.title.toLowerCase().includes(q) || (t.tags || []).some((g) => g.toLowerCase().includes(q))) &&
      (ui.filter === 'all' || (ui.filter === 'open' ? !isDone(t, today) : isDone(t, today)));
    return self || (kids.get(t.id) || []).some(visible);
  };
  const tree = (t, depth) => {
    if (!visible(t)) return '';
    const ch = (kids.get(t.id) || []).sort(sort);
    const total = taskTimeTotal(t.id);
    let html = taskRow({ task: t, date: today, done: isDone(t, today) }, { showPath: false, cats, map, indent: depth, today });
    if (total && depth === 0 && ch.length) html = html.replace('</span></button>', ` <span class="muted">計 ${fmtDuration(total + ch.reduce((a, c) => a + taskTimeTotal(c.id), 0))}</span></span></button>`);
    return html + ch.map((c) => tree(c, depth + 1)).join('');
  };
  const roots = (kids.get(null) || []).sort(sort);
  const groups = [...store.live(state.categories).sort((a, b) => a.order - b.order), { id: null, name: 'カテゴリなし', color: '#999' }];
  let body = '';
  for (const g of groups) {
    const rs = roots.filter((t) => (t.categoryId && cats.get(t.categoryId) && !cats.get(t.categoryId).deleted ? t.categoryId : null) === g.id);
    const inner = rs.map((t) => tree(t, 0)).join('');
    if (!inner) continue;
    const key = g.id || '_none';
    const col = ui.collapsed.has(key);
    body += `<section class="group"><button class="group-head" data-act="toggle-group" data-key="${key}"><span class="dot" style="background:${esc(g.color)}"></span>${esc(g.name)}<span class="muted">${rs.length}</span><span class="chev">${col ? '▸' : '▾'}</span></button>${col ? '' : `<ul class="task-list">${inner}</ul>`}</section>`;
  }
  return `<header class="view-head"><h1>タスク</h1><button class="btn primary sm" data-act="new-task">＋ 新規</button></header>
<div class="toolbar"><div class="seg">${[['open', '未完了'], ['all', 'すべて'], ['done', '完了']].map(([k, l]) => `<button class="${ui.filter === k ? 'on' : ''}" data-act="task-filter" data-f="${k}">${l}</button>`).join('')}</div>
<input class="input search" type="search" placeholder="検索" value="${esc(ui.q)}" data-task-search></div>
${body || `<div class="empty-card"><p>${all.length ? '該当するタスクはありません' : 'まだタスクがありません。<br>「＋ 新規」から、名前だけで追加できます。'}</p></div>`}`;
}
export function mountTasks(root) {
  const s = root.querySelector('[data-task-search]');
  if (s) s.addEventListener('input', () => {
    ui.q = s.value;
    const pos = s.selectionStart;
    root.dispatchEvent(new CustomEvent('rerender'));
    const n = document.querySelector('[data-task-search]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); }
  });
}

// ---------- task editor ----------
function parentOptions(task) {
  const exclude = new Set(task?.id ? [task.id, ...store.descendants(task.id).map((t) => t.id)] : []);
  const map = store.taskById();
  return store.live(state.tasks).filter((t) => !exclude.has(t.id) && store.taskDepth(t.id) < store.MAX_DEPTH)
    .sort((a, b) => (taskPath(a, map) + a.title).localeCompare(taskPath(b, map) + b.title, 'ja'))
    .map((t) => `<option value="${t.id}" ${task?.parentId === t.id ? 'selected' : ''}>${esc((taskPath(t, map) ? taskPath(t, map) + ' › ' : '') + t.title)}</option>`).join('');
}
export function openTaskEditor(task = null, defaults = {}) {
  const t = { ...defaults, ...(task || {}) };
  const r = t.repeat || null;
  const rtype = r ? (r.type === 'weekly' ? 'weekly' : r.type) : 'none';
  const cats = store.live(state.categories).sort((a, b) => a.order - b.order);
  const html = `<form class="form" data-task-form>
<label class="field"><span>タスク名</span><input class="input" name="title" value="${esc(t.title || '')}" placeholder="例：洗濯物を畳む" autofocus required maxlength="120"></label>
<label class="field"><span>カテゴリ</span><select class="input" name="categoryId"><option value="">なし</option>${cats.map((c) => `<option value="${c.id}" ${t.categoryId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
<div class="field-row"><label class="field"><span>実施日</span><input class="input" type="date" name="date" value="${esc(t.date || '')}"></label><label class="field"><span>予定時間（分）</span><input class="input" type="number" min="0" max="1440" inputmode="numeric" name="plannedMin" value="${t.plannedMin ?? ''}"></label></div>
<details ${task && (t.repeat || t.parentId || t.due || t.note || t.priority) ? 'open' : ''}><summary>詳細設定</summary>
<label class="field"><span>親タスク（サブタスクにする）</span><select class="input" name="parentId"><option value="">なし</option>${parentOptions(task || t)}</select></label>
${t.repeat ? '' : `<div class="field"><span>状態</span><div class="seg">${Object.entries(STATUS).map(([k, l]) => `<label><input type="radio" name="status" value="${k}" ${(t.status || 'todo') === k ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></div>`}
<div class="field"><span>優先度</span><div class="seg">${PRIORITY.map((l, i) => `<label><input type="radio" name="priority" value="${i}" ${(t.priority || 0) === i ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></div>
<div class="field-row"><label class="field"><span>期限</span><input class="input" type="date" name="due" value="${esc(t.due || '')}"></label><label class="field"><span>目標時間（分）</span><input class="input" type="number" min="0" max="100000" inputmode="numeric" name="targetMin" value="${t.targetMin ?? ''}"></label></div>
<label class="field"><span>繰り返し</span><select class="input" name="rtype">${[['none', 'なし'], ['daily', '毎日'], ['weekly', '毎週（曜日を選択）'], ['monthly', '毎月'], ['interval', '◯日ごと']].map(([k, l]) => `<option value="${k}" ${rtype === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
<div class="rep" data-rep="weekly"><div class="weekdays">${WEEKDAYS.map((w, i) => `<label><input type="checkbox" name="days" data-multi="1" value="${i}" ${r?.days?.includes(i) ? 'checked' : ''}><span>${w}</span></label>`).join('')}</div></div>
<div class="rep" data-rep="monthly"><label class="field"><span>毎月の日</span><input class="input" type="number" min="1" max="31" name="mday" value="${r?.day || new Date().getDate()}"></label></div>
<div class="rep" data-rep="interval"><label class="field"><span>間隔（日）</span><input class="input" type="number" min="1" max="365" name="every" value="${r?.every || 2}"></label></div>
<div class="rep" data-rep="any"><label class="field"><span>繰り返しの開始日</span><input class="input" type="date" name="repeatStart" value="${esc(t.repeatStart || t.date || dateKey())}"></label></div>
<label class="field"><span>未完了のとき</span><select class="input" name="carryOver"><option value="">設定に従う</option><option value="1" ${t.carryOver === true ? 'selected' : ''}>翌日以降の「今日」に持ち越す</option><option value="0" ${t.carryOver === false ? 'selected' : ''}>持ち越さない（その日だけ表示）</option></select></label>
<label class="field"><span>タグ（読点・カンマ区切り）</span><input class="input" name="tags" value="${esc((t.tags || []).join(', '))}"></label>
<div class="field"><span>色</span><div class="swatches"><label><input type="radio" name="color" value="" ${!t.color ? 'checked' : ''}><span class="sw none">なし</span></label>${COLORS.map((c) => `<label><input type="radio" name="color" value="${c}" ${t.color === c ? 'checked' : ''}><span class="sw" style="background:${c}"></span></label>`).join('')}</div></div>
<label class="field"><span>メモ</span><textarea class="input" name="note" rows="3">${esc(t.note || '')}</textarea></label>
</details>
<div class="row-btns">${task ? '<button type="button" class="btn ghost danger-text" data-del>削除</button>' : ''}<button class="btn primary">${task ? '保存' : '追加'}</button></div></form>`;
  const s = openSheet(html, { title: task ? 'タスクを編集' : '新しいタスク' });
  const form = s.body.querySelector('form');
  const sync = () => {
    const v = form.rtype.value;
    s.body.querySelectorAll('.rep').forEach((d) => (d.hidden = !(d.dataset.rep === v || (d.dataset.rep === 'any' && v !== 'none'))));
  };
  form.rtype.addEventListener('change', sync); sync();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = formValues(form);
    let repeat = null;
    if (v.rtype === 'daily') repeat = { type: 'daily' };
    if (v.rtype === 'weekly') repeat = { type: 'weekly', days: (v.days || []).map(Number).length ? v.days.map(Number) : [new Date().getDay()] };
    if (v.rtype === 'monthly') repeat = { type: 'monthly', day: Math.min(31, Math.max(1, +v.mday || 1)) };
    if (v.rtype === 'interval') repeat = { type: 'interval', every: Math.max(1, +v.every || 1) };
    const num = (x) => (x === '' || x == null ? null : Math.max(0, Math.round(+x)));
    const rec = await store.saveTask({
      ...(task || {}), ...defaults, id: task?.id,
      title: v.title, categoryId: v.categoryId || null, date: v.date || null, plannedMin: num(v.plannedMin),
      parentId: v.parentId || null, status: repeat ? 'todo' : v.status || task?.status || 'todo', priority: +v.priority || 0,
      due: v.due || null, targetMin: num(v.targetMin), repeat, repeatStart: repeat ? v.repeatStart || dateKey() : null,
      carryOver: v.carryOver === '' ? null : v.carryOver === '1',
      tags: (v.tags || '').split(/[,、，]/).map((x) => x.trim()).filter(Boolean), color: v.color || null, note: v.note || '',
    });
    s.close();
    toast(task ? '保存しました' : `「${rec.title}」を追加しました`);
  });
  s.body.querySelector('[data-del]')?.addEventListener('click', async () => {
    const n = store.descendants(task.id).length;
    if (!(await confirmDialog(`「${esc(task.title)}」${n ? `とサブタスク${n}件` : ''}を削除しますか？<br><small>時間の記録とShellsは残ります。</small>`, { ok: '削除する', danger: true }))) return;
    await store.deleteTask(task.id); s.close(); closeDetail(); toast('削除しました');
  });
}

// ---------- task detail ----------
let detail = null;
function detailHTML(id, date) {
  const map = store.taskById(), t = map.get(id);
  if (!t || t.deleted) return '<p class="empty">このタスクは削除されました</p>';
  const cats = store.catById();
  const kids = store.live(state.tasks).filter((x) => x.parentId === id).sort((a, b) => a.order - b.order);
  const sessions = state.sessions.filter((s) => !s.deleted && s.taskId === id).sort((a, b) => b.start - a.start);
  const total = sessions.reduce((a, s) => a + sessionMs(s), 0);
  const depthOk = store.taskDepth(id) < store.MAX_DEPTH;
  const path = taskPath(t, map);
  const info = [
    path && `<div><dt>親</dt><dd>${esc(path)}</dd></div>`,
    t.categoryId && cats.get(t.categoryId) && `<div><dt>カテゴリ</dt><dd>${esc(cats.get(t.categoryId).name)}</dd></div>`,
    t.date && `<div><dt>実施日</dt><dd>${fmtDateJP(t.date)}</dd></div>`,
    t.due && `<div><dt>期限</dt><dd>${fmtDateJP(t.due)}</dd></div>`,
    t.repeat && `<div><dt>繰り返し</dt><dd>${esc(describeRepeat(t.repeat))}</dd></div>`,
    t.plannedMin && `<div><dt>予定</dt><dd>${t.plannedMin}分</dd></div>`,
    t.targetMin && `<div><dt>目標</dt><dd>${t.targetMin}分（達成 ${Math.min(100, Math.round((total / 60000 / t.targetMin) * 100))}%）</dd></div>`,
    t.priority && `<div><dt>優先度</dt><dd>${PRIORITY[t.priority]}</dd></div>`,
    t.tags?.length && `<div><dt>タグ</dt><dd>${t.tags.map((g) => `<span class="tag">#${esc(g)}</span>`).join(' ')}</dd></div>`,
  ].filter(Boolean).join('');
  return `<div class="detail">
<h3 class="detail-title">${esc(t.title)}</h3>
${t.repeat ? '' : `<div class="seg wide">${Object.entries(STATUS).map(([k, l]) => `<button class="${t.status === k ? 'on' : ''}" data-act="set-status" data-task="${t.id}" data-s="${k}">${l}</button>`).join('')}</div>`}
<div class="detail-actions"><button class="btn primary" data-act="start" data-task="${t.id}">▶ 開始</button><button class="btn" data-act="manual-for" data-task="${t.id}">手動で記録</button><button class="btn" data-act="edit-task" data-task="${t.id}">編集</button></div>
<div class="stat-line"><span>累計</span><strong>${fmtDuration(total)}</strong><span class="muted">${sessions.length}件の記録</span></div>
${info ? `<dl class="info">${info}</dl>` : ''}
${t.note ? `<p class="note-box">${esc(t.note)}</p>` : ''}
<h4 class="sub">サブタスク</h4>
${kids.length ? `<ul class="task-list">${kids.map((k) => taskRow({ task: k, date: dateKey(), done: k.repeat ? !!state.occurrences.find((o) => o.id === occKey(k.id, dateKey()))?.done : k.status === 'done' }, { showPath: false, cats, map })).join('')}</ul>` : ''}
${depthOk ? `<form class="inline-add" data-sub-add="${t.id}"><input class="input" name="title" placeholder="サブタスクを追加" maxlength="120"><button class="btn sm">追加</button></form>` : '<p class="hint">階層が深くなりすぎないよう、ここにはサブタスクを追加できません。</p>'}
<h4 class="sub">記録</h4>
${sessions.length ? `<ul class="rec-list">${sessions.slice(0, 30).map((s) => `<li><button class="rec" data-act="edit-record" data-id="${s.id}"><span>${fmtDateJP(dateKey(s.start), false)} ${timeStr(s.start)}–${timeStr(s.end)}</span><span class="badge ${s.source}">${s.source === 'manual' ? '手動' : 'タイマー'}</span><strong>${fmtDuration(sessionMs(s))}</strong></button></li>`).join('')}</ul>` : '<p class="empty">まだ記録はありません</p>'}
</div>`;
}
export function openTaskDetail(id, date) {
  detail = openSheet(detailHTML(id, date), { title: 'タスク', onClose: () => (detail = null), onMount: (s) => mountDetail(s) });
  detail.taskId = id; detail.date = date;
}
function mountDetail(s) {
  const f = s.body.querySelector('[data-sub-add]');
  if (f) f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = f.title.value.trim(); if (!title) return;
    const parent = store.taskById().get(f.dataset.subAdd);
    await store.saveTask({ title, parentId: parent.id, categoryId: parent.categoryId, date: parent.repeat ? null : parent.date });
    s.body.querySelector('[data-sub-add] input')?.focus();
  });
}
export function refreshDetail() { if (detail) detail.update(detailHTML(detail.taskId, detail.date)); }
function closeDetail() { if (detail) detail.close(); }

actions({
  'new-task': () => openTaskEditor(null, {}),
  'edit-task': (el) => openTaskEditor(store.taskById().get(el.dataset.task)),
  'task-detail': (el) => openTaskDetail(el.dataset.task, el.dataset.date),
  'set-status': (el) => store.setTaskStatus(el.dataset.task, el.dataset.s),
  'task-filter': (el) => { ui.filter = el.dataset.f; document.getElementById('view').dispatchEvent(new CustomEvent('rerender')); },
  'toggle-group': (el) => { const k = el.dataset.key; ui.collapsed.has(k) ? ui.collapsed.delete(k) : ui.collapsed.add(k); document.getElementById('view').dispatchEvent(new CustomEvent('rerender')); },
  'manual-for': (el) => openRecordEditor(null, { taskId: el.dataset.task }),
  'start-detail': (el) => startTask(el.dataset.task),
});
