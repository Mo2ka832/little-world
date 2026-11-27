// Shared UI pieces: task rows, timer flows (start / switch / stop), task picker.
import * as store from '../data/store.js';
import { state } from '../data/store.js';
import { esc, openSheet, toast, actions, confirmDialog, formValues } from './dom.js';
import { elapsedMs, isRunning } from '../core/timer.js';
import { fmtClock, fmtShort, fmtDuration, timeStr, dateKey, combine, fmtDateJP } from '../core/util.js';
import { describeRepeat, tasksForDate } from '../core/recurrence.js';
import { sessionMs } from '../core/shells.js';
import { STAGES } from '../core/growth.js';

export const PRIORITY = ['なし', '低', '中', '高'];
export const STATUS = { todo: '未着手', doing: '進行中', done: '完了' };

export function catChip(catId, cats = store.catById()) {
  const c = cats.get(catId);
  if (!c || c.deleted) return '';
  return `<span class="chip" style="--c:${esc(c.color)}">${esc(c.name)}</span>`;
}
export function taskTimeToday(taskId, today = dateKey()) {
  let ms = 0;
  for (const s of state.sessions) if (!s.deleted && s.taskId === taskId && dateKey(s.start) === today) ms += sessionMs(s);
  if (state.timer && state.timer.taskId === taskId) ms += elapsedMs(state.timer);
  return ms;
}
export function taskTimeTotal(taskId) {
  let ms = 0;
  for (const s of state.sessions) if (!s.deleted && s.taskId === taskId) ms += sessionMs(s);
  return ms;
}
export function taskPath(task, map = store.taskById()) {
  const names = []; let p = task.parentId ? map.get(task.parentId) : null; let guard = 0;
  while (p && guard++ < 5) { names.unshift(p.title); p = p.parentId ? map.get(p.parentId) : null; }
  return names.join(' › ');
}

/** item: { task, date, carried, done } */
export function taskRow(item, { showPath = true, cats, map, indent = 0, today = dateKey() } = {}) {
  const t = item.task;
  const running = state.timer && state.timer.taskId === t.id;
  const done = item.done;
  const meta = [];
  const path = showPath ? taskPath(t, map) : '';
  if (path) meta.push(`<span class="path">${esc(path)}</span>`);
  meta.push(catChip(t.categoryId, cats));
  if (t.priority >= 3) meta.push('<span class="pri">!</span>');
  if (item.carried) meta.push(`<span class="carry">持ち越し ${esc(item.date.slice(5).replace('-', '/'))}</span>`);
  if (t.repeat) meta.push(`<span class="muted">↻ ${esc(describeRepeat(t.repeat))}</span>`);
  if (t.due && !t.repeat) meta.push(`<span class="${t.due < today && !done ? 'overdue' : 'muted'}">期限 ${esc(t.due.slice(5).replace('-', '/'))}</span>`);
  const todayMs = taskTimeToday(t.id, today);
  const plan = t.plannedMin ? `${fmtShort(todayMs)} / ${t.plannedMin}分` : todayMs ? fmtShort(todayMs) : '';
  if (plan) meta.push(`<span class="muted" ${running ? 'data-task-elapsed' : ''}>${plan}</span>`);
  if (!t.repeat && t.status === 'doing' && !done) meta.push('<span class="doing">進行中</span>');
  return `<li class="task-row${done ? ' done' : ''}${running ? ' running' : ''}" style="${indent ? `--indent:${indent}` : ''}${t.color ? `;--tc:${esc(t.color)}` : ''}">
<button class="check" data-act="toggle-done" data-task="${t.id}" data-date="${item.date || ''}" aria-label="${done ? '未完了に戻す' : '完了にする'}">${done ? '✓' : ''}</button>
<button class="task-main" data-act="task-detail" data-task="${t.id}" data-date="${item.date || ''}"><span class="title">${esc(t.title)}</span><span class="meta">${meta.join('')}</span></button>
<button class="play${running ? ' on' : ''}" data-act="start" data-task="${t.id}" aria-label="${running ? '計測中' : '開始'}">${running ? (isRunning(state.timer) ? '<span class="pulse"></span>' : '❚❚') : '▶'}</button></li>`;
}

// ---------- timer flows ----------
async function afterSave(session, beforeStage) {
  if (!session) return;
  const mins = Math.floor(sessionMs(session) / 60000);
  const g = store.growth();
  toast(mins > 0 ? `${fmtDuration(sessionMs(session))}を記録しました ・ +${mins} Shells` : '記録しました（1分未満のためShellsはありません）');
  if (g.stage > beforeStage && (await store.claimStage(g.stage))) celebrate(g.stage);
}
export function celebrate(stage) {
  const st = STAGES[stage];
  openSheet(`<div class="celebrate"><div class="celebrate-badge">Stage ${stage}</div><h3>${esc(st.name)}</h3><p>${esc(st.desc)}</p><button class="btn primary block" data-act="go-island">島を見にいく</button></div>`, { title: '島が成長しました' });
}

export async function startTask(taskId) {
  const t = state.timer;
  if (!t) { await store.startTimer(taskId); toast('計測を開始しました'); return; }
  if (t.taskId === taskId) { if (!isRunning(t)) { await store.resumeTimer(); toast('再開しました'); } else openTimerSheet(); return; }
  const cur = store.taskById().get(t.taskId), next = store.taskById().get(taskId);
  const s = openSheet(`<p class="confirm-msg">「${esc(cur?.title || '不明なタスク')}」を計測中です（${fmtClock(elapsedMs(t))}）。</p>
<div class="stack-btns">
<button class="btn primary block" data-choice="switch">今の記録を保存して「${esc(next?.title || '')}」を開始</button>
<button class="btn block" data-choice="relabel">今の計測を「${esc(next?.title || '')}」の記録に変更</button>
<button class="btn ghost block" data-choice="cancel">キャンセル</button></div>`, { title: 'タスクを切り替える' });
  s.body.addEventListener('click', async (e) => {
    const c = e.target.closest('[data-choice]')?.dataset.choice; if (!c) return;
    s.close();
    if (c === 'switch') { const before = store.growth().stage; const ses = await store.stopTimer({ save: true, nextTaskId: taskId }); await afterSave(ses, before); }
    if (c === 'relabel') { await store.changeTimerTask(taskId); toast('計測中のタスクを変更しました'); }
  });
}

export function pickTask({ title = 'タスクを選ぶ', onPick, allowCreate = true }) {
  const today = dateKey();
  const todays = tasksForDate(store.live(state.tasks), state.occurrences, today, today, state.settings).filter((i) => !i.done).map((i) => i.task);
  const others = store.live(state.tasks).filter((t) => !todays.includes(t) && (t.repeat || t.status !== 'done')).sort((a, b) => b.updatedAt - a.updatedAt);
  const map = store.taskById();
  const li = (t) => `<li><button class="pick-row" data-pick="${t.id}"><span>${esc(t.title)}</span><small>${esc(taskPath(t, map))}</small></button></li>`;
  const render = (q = '') => {
    const f = (t) => !q || t.title.toLowerCase().includes(q.toLowerCase());
    const a = todays.filter(f), b = others.filter(f);
    return `${a.length ? `<h4 class="sub">今日のタスク</h4><ul class="pick-list">${a.map(li).join('')}</ul>` : ''}${b.length ? `<h4 class="sub">そのほか</h4><ul class="pick-list">${b.map(li).join('')}</ul>` : ''}
${allowCreate && q ? `<button class="btn block" data-create>「${esc(q)}」を新しいタスクとして作成</button>` : ''}${!a.length && !b.length && !q ? '<p class="empty">タスクがありません。上の欄に名前を入力して作成できます。</p>' : ''}`;
  };
  const s = openSheet(`<input class="input" type="search" placeholder="検索 / 新しいタスク名" data-q autofocus><div data-list>${render()}</div>`, { title });
  const q = s.body.querySelector('[data-q]'), list = s.body.querySelector('[data-list]');
  q.addEventListener('input', () => (list.innerHTML = render(q.value.trim())));
  s.body.addEventListener('click', async (e) => {
    const p = e.target.closest('[data-pick]');
    if (p) { s.close(); onPick(p.dataset.pick); return; }
    if (e.target.closest('[data-create]')) { const t = await store.saveTask({ title: q.value.trim(), date: today }); s.close(); onPick(t.id); }
  });
}

export function timerBar() {
  const t = state.timer;
  if (!t) return '';
  const task = store.taskById().get(t.taskId);
  const run = isRunning(t);
  return `<div class="timerbar${run ? '' : ' paused'}"><button class="tb-main" data-act="timer-sheet"><span class="tb-dot"></span><span class="tb-title">${esc(task?.title || '不明なタスク')}</span><span class="tb-time" data-elapsed>${fmtClock(elapsedMs(t))}</span></button>
<button class="icon-btn" data-act="${run ? 'timer-pause' : 'timer-resume'}" aria-label="${run ? '一時停止' : '再開'}">${run ? '❚❚' : '▶'}</button><button class="icon-btn stop" data-act="timer-stop" aria-label="終了">■</button></div>`;
}

let timerSheet = null;
function timerSheetHTML() {
  const t = state.timer;
  if (!t) return '<p class="empty">計測していません</p>';
  const task = store.taskById().get(t.taskId);
  const run = isRunning(t);
  const pomo = state.settings.pomodoro;
  return `<div class="timer-big"><div class="tb-task">${esc(task?.title || '不明なタスク')}</div><div class="tb-cat">${catChip(task?.categoryId)}</div>
${pomo.enabled ? `<div class="pomo" data-pomo></div>` : ''}
<div class="clock" data-elapsed>${fmtClock(elapsedMs(t))}</div>
<div class="tb-sub">${run ? '計測中' : '一時停止中'} ・ 開始 ${timeStr(t.startedAt)}${dateKey(t.startedAt) !== dateKey() ? `（${fmtDateJP(dateKey(t.startedAt), false)}）` : ''}</div>
<div class="timer-ctrls"><button class="btn big" data-act="${run ? 'timer-pause' : 'timer-resume'}">${run ? '一時停止' : '再開'}</button><button class="btn big primary" data-act="timer-stop">終了</button></div>
<button class="btn ghost block" data-act="timer-change">タスクを変更</button></div>`;
}
export function openTimerSheet() {
  timerSheet = openSheet(timerSheetHTML(), { title: '計測', onClose: () => (timerSheet = null) });
}
export function refreshTimerSheet() { if (timerSheet) { if (!state.timer) timerSheet.close(); else timerSheet.update(timerSheetHTML()); } }

export function openStopSheet() {
  const t = state.timer; if (!t) return;
  const task = store.taskById().get(t.taskId);
  const ms = elapsedMs(t), long = ms > 3 * 3600000;
  const now = new Date();
  const s = openSheet(`<form class="form" data-stop>
<div class="stop-summary"><div class="clock small" data-elapsed>${fmtClock(ms)}</div><div>${esc(task?.title || '')} ・ 開始 ${timeStr(t.startedAt)}</div></div>
${long ? '<p class="note">計測が長時間続いています。止め忘れの場合は終了時刻を修正できます。</p>' : ''}
<details ${long ? 'open' : ''}><summary>終了時刻を修正する</summary><label class="field"><span>終了日</span><input class="input" type="date" name="endDate" value="${dateKey(now)}"></label><label class="field"><span>終了時刻</span><input class="input" type="time" name="endTime" value=""></label><p class="hint">空欄なら現在時刻で終了します。</p></details>
<label class="field"><span>メモ（任意）</span><textarea class="input" name="note" rows="2"></textarea></label>
${task ? `<label class="check-line"><input type="checkbox" name="markDone"> タスクを完了にする</label>` : ''}
<div class="row-btns"><button type="button" class="btn ghost danger-text" data-discard>記録を破棄</button><button class="btn primary">保存する</button></div></form>`, { title: '計測を終了' });
  const form = s.body.querySelector('form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = formValues(form);
    let endAt = null;
    if (v.endTime) { endAt = combine(v.endDate || dateKey(), v.endTime); if (endAt > Date.now()) endAt = null; if (endAt != null && endAt <= t.startedAt) { toast('終了時刻が開始時刻より前です', { error: true }); return; } }
    if (endAt) {
      const clash = store.overlapsFor(t.startedAt, endAt).filter((x) => x.id !== '__timer');
      if (clash.length) { toast('この時間帯に重なる記録があります。終了時刻を見直してください', { error: true }); return; }
    } else if (store.overlapsFor(t.startedAt, Date.now()).filter((x) => x.id !== '__timer').length) {
      if (!(await confirmDialog('計測中に手動で追加した記録と時間が重なっています。重複したまま保存しますか？'))) return;
    }
    const before = store.growth().stage;
    const occDate = task?.repeat ? dateKey(t.startedAt) : null;
    s.close();
    const ses = await store.stopTimer({ save: true, note: v.note || '', endAt, markDone: !!v.markDone, doneDate: occDate });
    await afterSave(ses, before);
  });
  s.body.querySelector('[data-discard]').addEventListener('click', async () => {
    if (!(await confirmDialog('この計測を保存せずに破棄しますか？', { ok: '破棄する', danger: true }))) return;
    s.close(); await store.stopTimer({ save: false }); toast('計測を破棄しました');
  });
}

actions({
  start: (el) => startTask(el.dataset.task),
  'timer-sheet': () => openTimerSheet(),
  'timer-pause': () => store.pauseTimer(),
  'timer-resume': () => store.resumeTimer(),
  'timer-stop': () => { if (timerSheet) timerSheet.close(); setTimeout(openStopSheet, 30); },
  'timer-change': () => pickTask({ title: '計測中のタスクを変更', onPick: async (id) => { await store.changeTimerTask(id); toast('タスクを変更しました'); } }),
  'toggle-done': async (el) => {
    const task = store.taskById().get(el.dataset.task); if (!task) return;
    const date = el.dataset.date || dateKey();
    const done = task.repeat ? !!state.occurrences.find((o) => o.id === `${task.id}@${date}`)?.done : task.status === 'done';
    await store.setItemDone(task, date, !done);
    if (!done) toast(`「${task.title}」を完了しました`, { action: { label: '元に戻す', fn: () => store.setItemDone(task, date, false) } });
  },
});
