// Records tab: calendar, statistics, Shells history. Also the manual record editor.
import * as store from '../data/store.js';
import { state } from '../data/store.js';
import { esc, openSheet, toast, actions, confirmDialog, formValues } from './dom.js';
import { pickTask, catChip, taskRow } from './shared.js';
import { barChart, hbars, lineChart } from './charts.js';
import { aggregate, splitByDay } from '../core/stats.js';
import { sessionMs, totals } from '../core/shells.js';
import { tasksForDate, occursOn } from '../core/recurrence.js';
import * as U from '../core/util.js';

const ui = { tab: 'calendar', month: U.monthStart(U.dateKey()), sel: U.dateKey(), range: 'week', anchor: U.dateKey() };
const rerender = () => document.getElementById('view').dispatchEvent(new CustomEvent('rerender'));
export const showRecordsTab = (tab, date) => { ui.tab = tab; if (date) { ui.sel = date; ui.month = U.monthStart(date); } };

export function renderRecords() {
  const tabs = [['calendar', 'カレンダー'], ['stats', '統計'], ['shells', 'Shells']];
  const body = ui.tab === 'calendar' ? calendar() : ui.tab === 'stats' ? stats() : shells();
  return `<header class="view-head"><h1>記録</h1><button class="btn sm" data-act="manual-new">＋ 手動で記録</button></header>
<div class="seg wide">${tabs.map(([k, l]) => `<button class="${ui.tab === k ? 'on' : ''}" data-act="rec-tab" data-t="${k}">${l}</button>`).join('')}</div>${body}`;
}

// ---------- calendar ----------
function dayTotals(from, to) {
  return new Map(aggregate(state.sessions, store.taskById(), from, to).days.map((d) => [d.date, d.ms]));
}
function calendar() {
  const today = U.dateKey();
  const first = ui.month, d0 = U.parseDateKey(first);
  const dim = U.daysInMonth(d0.getFullYear(), d0.getMonth() + 1);
  const last = U.addDays(first, dim - 1);
  const ws = state.settings.weekStartsOn;
  const start = U.weekStart(first, ws);
  const totalsMap = dayTotals(start, U.addDays(start, 41));
  const max = Math.max(3600000, ...totalsMap.values());
  const tasks = store.live(state.tasks);
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const k = U.addDays(start, i);
    if (i >= 35 && k > last) break;
    const ms = totalsMap.get(k) || 0;
    const inMonth = k >= first && k <= last;
    const planned = k > today && tasks.some((t) => (t.repeat ? occursOn(t, k) : (t.date || t.due) === k));
    cells += `<button class="cal-cell${inMonth ? '' : ' out'}${k === today ? ' today' : ''}${k === ui.sel ? ' sel' : ''}" data-act="cal-day" data-d="${k}" aria-label="${U.fmtDateJP(k)} ${U.fmtDuration(ms)}">
<span class="cal-n">${+k.slice(8)}</span>${ms ? `<span class="cal-heat" style="opacity:${(0.25 + 0.75 * (ms / max)).toFixed(2)}"></span><span class="cal-t">${U.fmtShort(ms)}</span>` : planned ? '<span class="cal-dot"></span>' : ''}</button>`;
  }
  const wds = Array.from({ length: 7 }, (_, i) => U.WEEKDAYS[(i + ws) % 7]);
  return `<div class="card cal"><div class="cal-head"><button class="icon-btn" data-act="cal-month" data-n="-1" aria-label="前の月">‹</button><strong>${d0.getFullYear()}年${d0.getMonth() + 1}月</strong><button class="icon-btn" data-act="cal-month" data-n="1" aria-label="次の月">›</button></div>
<div class="cal-grid">${wds.map((w) => `<span class="cal-wd">${w}</span>`).join('')}${cells}</div></div>${dayDetail(ui.sel)}`;
}
export function dayDetail(k) {
  const today = U.dateKey();
  const map = store.taskById(), cats = store.catById();
  const agg = aggregate(state.sessions, map, k, k);
  const sessions = state.sessions.filter((s) => !s.deleted && splitByDay(s).some((p) => p.date === k)).sort((a, b) => a.start - b.start);
  const items = tasksForDate(store.live(state.tasks), state.occurrences, k, today, state.settings);
  const ids = new Set(items.map((i) => i.task.id));
  for (const t of store.live(state.tasks)) if (!t.repeat && t.completedAt && U.dateKey(t.completedAt) === k && !ids.has(t.id)) items.push({ task: t, date: k, done: true });
  const planned = items.reduce((a, i) => a + (i.task.plannedMin || 0), 0) * 60000;
  const doneN = items.filter((i) => i.done).length;
  const catRows = [...agg.byCategory].map(([id, ms]) => ({ label: cats.get(id)?.name || '未分類', color: cats.get(id)?.color, value: ms })).sort((a, b) => b.value - a.value);
  const future = k > today;
  return `<div class="card"><div class="day-head"><h3>${U.fmtDateJP(k)}</h3><button class="btn sm" data-act="manual-new" data-d="${k}" ${future ? 'disabled' : ''}>＋ 記録</button></div>
<div class="tiles"><div class="tile"><small>活動時間</small><strong>${U.fmtDuration(agg.total)}</strong></div><div class="tile"><small>予定時間</small><strong>${planned ? U.fmtDuration(planned) : '—'}</strong></div><div class="tile"><small>完了</small><strong>${doneN}/${items.length}</strong></div></div>
${agg.total ? `<p class="muted small">タイマー ${U.fmtDuration(agg.timerMs)} ・ 手動 ${U.fmtDuration(agg.manualMs)}</p>${hbars(catRows, agg.total)}` : ''}
<h4 class="sub">${future ? '予定のタスク' : 'タスク'}</h4>
${items.length ? `<ul class="task-list">${items.map((i) => taskRow(i, { cats, map, today: k })).join('')}</ul>` : '<p class="empty">この日のタスクはありません</p>'}
<h4 class="sub">時間の記録</h4>
${sessions.length ? `<ul class="rec-list">${sessions.map((s) => { const t = map.get(s.taskId); return `<li><button class="rec" data-act="edit-record" data-id="${s.id}"><span>${U.timeStr(s.start)}–${U.timeStr(s.end)} ${esc(t?.title || s.taskTitle || '削除されたタスク')}</span><span class="badge ${s.source}">${s.source === 'manual' ? '手動' : 'タイマー'}</span><strong>${U.fmtShort(sessionMs(s))}</strong></button></li>`; }).join('')}</ul>` : `<p class="empty">${future ? '未来の日付です' : '記録はありません'}</p>`}</div>`;
}

// ---------- stats ----------
function rangeOf() {
  if (ui.range === 'week') { const from = U.weekStart(ui.anchor, state.settings.weekStartsOn); return { from, to: U.addDays(from, 6), label: `${U.fmtDateJP(from, false)} 〜 ${U.fmtDateJP(U.addDays(from, 6), false)}` }; }
  const from = U.monthStart(ui.anchor), d = U.parseDateKey(from);
  return { from, to: U.addDays(from, U.daysInMonth(d.getFullYear(), d.getMonth() + 1) - 1), label: `${d.getFullYear()}年${d.getMonth() + 1}月` };
}
function stats() {
  const { from, to, label } = rangeOf();
  const today = U.dateKey();
  const map = store.taskById(), cats = store.catById();
  const agg = aggregate(state.sessions, map, from, to);
  const days = agg.days;
  const elapsedDays = days.filter((d) => d.date <= today).length || 1;
  const bars = days.map((d) => ({ label: ui.range === 'week' ? U.WEEKDAYS[U.weekday(d.date)] : String(+d.date.slice(8)), value: d.ms, highlight: d.date === today, title: `${U.fmtDateJP(d.date)}：${U.fmtDuration(d.ms)}` }));
  let completed = 0;
  for (const t of state.tasks) if (!t.deleted && !t.repeat && t.completedAt) { const k = U.dateKey(t.completedAt); if (k >= from && k <= to) completed++; }
  for (const o of state.occurrences) if (o.done && o.date >= from && o.date <= to) completed++;
  // planned vs actual (tasks with a planned time scheduled in range)
  const plan = new Map();
  for (const k of U.rangeKeys(from, to)) for (const i of tasksForDate(store.live(state.tasks), state.occurrences, k, '0000-00-00', state.settings)) if (i.task.plannedMin) plan.set(i.task.id, (plan.get(i.task.id) || 0) + i.task.plannedMin * 60000);
  const planTotal = [...plan.values()].reduce((a, b) => a + b, 0);
  const planActual = [...plan.keys()].reduce((a, id) => a + (agg.byTask.get(id) || 0), 0);
  const catRows = [...agg.byCategory].map(([id, ms]) => ({ label: cats.get(id)?.name || '未分類', color: cats.get(id)?.color, value: ms })).sort((a, b) => b.value - a.value);
  const taskRows = [...agg.byTask].map(([id, ms]) => ({ label: map.get(id)?.title || '削除されたタスク', color: cats.get(map.get(id)?.categoryId)?.color, value: ms })).sort((a, b) => b.value - a.value).slice(0, 10);
  // cumulative all-time up to each day in range
  let before = 0;
  for (const s of state.sessions) if (!s.deleted) for (const p of splitByDay(s)) if (p.date < from) before += p.ms;
  let acc = before;
  const cum = days.filter((d) => d.date <= today).map((d) => ({ label: d.date.slice(5).replace('-', '/'), value: (acc += d.ms) }));
  return `<div class="range-nav"><div class="seg">${[['week', '週'], ['month', '月']].map(([k, l]) => `<button class="${ui.range === k ? 'on' : ''}" data-act="stat-range" data-r="${k}">${l}</button>`).join('')}</div>
<div class="range-step"><button class="icon-btn" data-act="stat-step" data-n="-1" aria-label="前へ">‹</button><span>${label}</span><button class="icon-btn" data-act="stat-step" data-n="1" aria-label="次へ">›</button></div></div>
<div class="tiles"><div class="tile"><small>合計</small><strong>${U.fmtDuration(agg.total)}</strong></div><div class="tile"><small>1日平均</small><strong>${U.fmtDuration(agg.total / elapsedDays)}</strong></div><div class="tile"><small>完了タスク</small><strong>${completed}</strong></div></div>
<div class="card"><h3>日別の活動時間</h3>${barChart(bars)}</div>
<div class="card"><h3>カテゴリ別</h3>${hbars(catRows, agg.total)}</div>
<div class="card"><h3>タスク別（上位10件）</h3>${hbars(taskRows, agg.total)}</div>
<div class="card"><h3>予定時間と実績</h3>${planTotal ? `<div class="pva"><div><small>予定</small><strong>${U.fmtDuration(planTotal)}</strong></div><div><small>実績（予定のあるタスク）</small><strong>${U.fmtDuration(planActual)}</strong></div></div><div class="pva-bar"><div style="width:${Math.min(100, (planActual / planTotal) * 100).toFixed(1)}%"></div></div><p class="muted small">予定はあくまで目安です。差があっても問題ありません。</p>` : '<p class="empty">予定時間を設定したタスクがこの期間にありません</p>'}</div>
<div class="card"><h3>累積活動時間</h3>${cum.length > 1 ? lineChart(cum) : `<p class="big-num">${U.fmtDuration(acc)}</p>`}<p class="muted small">これまでの合計：${U.fmtDuration(before + agg.total)}（タイマー ${U.fmtDuration(agg.timerMs)} / 手動 ${U.fmtDuration(agg.manualMs)}：この期間）</p></div>`;
}

// ---------- shells ----------
function shells() {
  const tt = totals(state.ledger);
  const map = store.taskById();
  const rows = [...state.ledger].sort((a, b) => b.at - a.at).slice(0, 200);
  const sesMap = new Map(state.sessions.map((x) => [x.id, x]));
  return `<div class="card shell-card"><div class="shell-big"><span class="shell-ico">${shellIcon()}</span><strong>${tt.balance}</strong><small>Shells</small></div>
<div class="tiles"><div class="tile"><small>獲得</small><strong>${tt.earned}</strong></div><div class="tile"><small>使用</small><strong>${tt.spent}</strong></div></div>
<p class="muted small">活動1分ごとに1 Shell。活動の種類による差はありません。残高は履歴から計算されます。</p></div>
<div class="card"><h3>履歴</h3>${rows.length ? `<ul class="ledger">${rows.map((e) => `<li><div><span>${esc(e.reason)}</span><small>${U.fmtDateJP(U.dateKey(e.at), false)} ${U.timeStr(e.at)}${e.taskId && map.get(e.taskId) ? ' ・ ' + esc(map.get(e.taskId).title) : ''}${e.sessionId && sesMap.get(e.sessionId) ? ` ・ 記録日 ${U.dateKey(sesMap.get(e.sessionId).start).slice(5).replace('-', '/')}` : ''}</small></div><strong class="${e.amount >= 0 ? 'plus' : 'minus'}">${e.amount >= 0 ? '+' : ''}${e.amount}</strong></li>`).join('')}</ul>` : '<p class="empty">まだ履歴はありません。タスクを記録するとShellsがたまります。</p>'}</div>`;
}
export const shellIcon = () => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c-4.5 0-8 4-8 9 0 2.5 1.5 4.6 3 6l1 1.6h8L17 18c1.5-1.4 3-3.5 3-6 0-5-3.5-9-8-9z" fill="#f2b98f"/><path d="M12 4.5v14M8.2 6.4 10 18.6M15.8 6.4 14 18.6M5.6 10l3.4 8.4M18.4 10 15 18.4" stroke="#c98a62" stroke-width="1.1" fill="none" stroke-linecap="round"/></svg>`;

// ---------- manual record editor ----------
export function openRecordEditor(session = null, defaults = {}) {
  const now = Date.now();
  const date = defaults.date || (session ? U.dateKey(session.start) : U.dateKey());
  let start, end;
  if (session) { start = session.start; end = session.end; }
  else if (date === U.dateKey()) { end = Math.floor(now / 60000) * 60000; start = end - 30 * 60000; }
  else { start = U.combine(date, '12:00'); end = U.combine(date, '12:30'); }
  let taskId = session?.taskId || defaults.taskId || null;
  const map = store.taskById();
  const taskName = (id) => (id && map.get(id) ? map.get(id).title : (session?.taskTitle || 'タスクを選ぶ'));
  const html = `<form class="form" data-rec-form>
${session ? `<p class="muted small">種類：<span class="badge ${session.source}">${session.source === 'manual' ? '手動記録' : 'タイマー記録'}</span>${session.source === 'timer' && session.segments.length > 1 ? `（一時停止 ${session.segments.length - 1} 回を含む）` : ''}</p>` : ''}
<div class="field"><span>タスク</span><button type="button" class="input pick-btn" data-pick-task>${esc(taskName(taskId))}</button></div>
<label class="field"><span>日付</span><input class="input" type="date" name="date" value="${U.dateKey(start)}" max="${U.dateKey()}" required></label>
<div class="field-row"><label class="field"><span>開始</span><input class="input" type="time" name="start" value="${U.timeStr(start)}" required></label><label class="field"><span>終了</span><input class="input" type="time" name="end" value="${U.timeStr(end)}" required></label></div>
<label class="field"><span>時間（分）</span><input class="input" type="number" name="mins" min="1" max="1440" inputmode="numeric" value="${Math.round((end - start) / 60000)}"></label>
<p class="hint" data-rec-hint></p>
<label class="field"><span>メモ</span><textarea class="input" name="note" rows="2">${esc(session?.note || '')}</textarea></label>
<div class="row-btns">${session ? '<button type="button" class="btn ghost danger-text" data-del>削除</button>' : ''}<button class="btn primary">${session ? '保存' : '記録する'}</button></div></form>`;
  const s = openSheet(html, { title: session ? '記録を編集' : '手動で記録' });
  const f = s.body.querySelector('form'), hint = s.body.querySelector('[data-rec-hint]');
  const calc = () => {
    if (!f.start.value || !f.end.value || !f.date.value) return null;
    const a = U.combine(f.date.value, f.start.value);
    let b = U.combine(f.date.value, f.end.value);
    if (b <= a) b = U.combine(U.addDays(f.date.value, 1), f.end.value);
    return [a, b];
  };
  const showHint = () => {
    const r = calc(); if (!r) return;
    const mins = Math.round((r[1] - r[0]) / 60000);
    const cross = U.dateKey(r[1] - 1) !== f.date.value;
    const ov = store.overlapsFor(r[0], r[1], session?.id);
    hint.innerHTML = `${cross ? '日付をまたぐ記録です（翌日に終了）。' : ''}獲得予定：${session && session.source === 'timer' && session.segments.length > 1 ? '一時停止を除いた時間' : `${mins} Shells`}${ov.length ? '<br><strong class="warn">この時間帯にはすでに記録があります。時間を調整してください。</strong>' : ''}`;
  };
  f.mins.addEventListener('input', () => {
    const m = +f.mins.value; if (!m || !f.start.value) return;
    const a = U.combine(f.date.value, f.start.value);
    f.end.value = U.timeStr(a + m * 60000); showHint();
  });
  for (const n of ['start', 'end', 'date']) f[n].addEventListener('input', () => { const r = calc(); if (r) f.mins.value = Math.round((r[1] - r[0]) / 60000); showHint(); });
  showHint();
  s.body.querySelector('[data-pick-task]').addEventListener('click', () => pickTask({ title: '記録するタスク', onPick: (id) => { taskId = id; s.body.querySelector('[data-pick-task]').textContent = store.taskById().get(id)?.title || ''; } }));
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!taskId) { toast('タスクを選んでください', { error: true }); return; }
    const r = calc(); if (!r) return;
    const v = formValues(f);
    const before = store.growth().stage;
    const ses = await store.saveManual({ id: session?.id, taskId, start: r[0], end: r[1], note: v.note });
    s.close();
    toast(session ? '記録を更新しました' : `記録しました ・ +${Math.floor(sessionMs(ses) / 60000)} Shells`);
    if (store.growth().stage > before && (await store.claimStage(store.growth().stage))) (await import('./shared.js')).celebrate(store.growth().stage);
  });
  s.body.querySelector('[data-del]')?.addEventListener('click', async () => {
    if (!(await confirmDialog('この記録を削除しますか？<br><small>この記録で得たShellsは差し引かれます（購入済みの装飾は失われません）。</small>', { ok: '削除する', danger: true }))) return;
    await store.deleteSession(session.id); s.close(); toast('記録を削除しました');
  });
}

actions({
  'rec-tab': (el) => { ui.tab = el.dataset.t; rerender(); },
  'cal-month': (el) => { ui.month = U.addMonths(ui.month, +el.dataset.n); rerender(); },
  'cal-day': (el) => { ui.sel = el.dataset.d; rerender(); },
  'stat-range': (el) => { ui.range = el.dataset.r; rerender(); },
  'stat-step': (el) => { ui.anchor = ui.range === 'week' ? U.addDays(ui.anchor, 7 * el.dataset.n) : U.addMonths(ui.anchor, +el.dataset.n); rerender(); },
  'manual-new': (el) => openRecordEditor(null, { date: el.dataset.d }),
  'edit-record': (el) => { const s = state.sessions.find((x) => x.id === el.dataset.id); if (s) openRecordEditor(s); },
});
