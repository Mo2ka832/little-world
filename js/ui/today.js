// Today tab: the most important screen. See today's tasks and start one in a single tap.
import * as store from '../data/store.js';
import { state } from '../data/store.js';
import { esc, openSheet, toast, actions } from './dom.js';
import { taskRow } from './shared.js';
import { aggregate } from '../core/stats.js';
import { tasksForDate } from '../core/recurrence.js';
import { elapsedMs } from '../core/timer.js';
import { dateKey, fmtDateJP, fmtDuration } from '../core/util.js';
import { renderIsland } from '../island/render.js';
import { shellIcon } from './records.js';

export function todayItems(today = dateKey()) {
  const items = tasksForDate(store.live(state.tasks), state.occurrences, today, today, state.settings);
  const ids = new Set(items.map((i) => i.task.id));
  // tasks worked on or finished today also belong to today
  const extra = new Set();
  for (const s of state.sessions) if (!s.deleted && dateKey(s.start) === today) extra.add(s.taskId);
  if (state.timer) extra.add(state.timer.taskId);
  for (const t of store.live(state.tasks)) if (!t.repeat && t.completedAt && dateKey(t.completedAt) === today) extra.add(t.id);
  const map = store.taskById();
  for (const id of extra) { const t = map.get(id); if (t && !t.deleted && !ids.has(id) && !t.repeat) items.push({ task: t, date: today, carried: false, done: t.status === 'done' }); }
  return items.sort((a, b) => (a.done - b.done) || (b.task.priority - a.task.priority) || (a.carried - b.carried) || (a.task.order - b.task.order));
}

export function renderToday() {
  const today = dateKey();
  const items = todayItems(today);
  const map = store.taskById(), cats = store.catById();
  const agg = aggregate(state.sessions, map, today, today);
  const live = agg.total + (state.timer ? elapsedMs(state.timer) : 0);
  const planned = items.reduce((a, i) => a + (i.task.plannedMin || 0), 0);
  const done = items.filter((i) => i.done).length;
  const g = store.growth();
  const open = items.filter((i) => !i.done), fin = items.filter((i) => i.done);
  return `<header class="view-head today-head"><div><p class="date">${fmtDateJP(today)}</p><h1>${esc(state.settings.appName)}</h1></div>
<button class="shell-chip" data-act="goto-shells" aria-label="Shells残高">${shellIcon()}<span data-shells>${store.shellBalance()}</span></button></header>
<button class="island-card" data-act="go-island" aria-label="島をひらく">${renderIsland({ stage: g.stage, bloom: g.bloom, totalMin: g.totalMin, seed: state.island.seed, decor: state.decor, compact: true, phase: state.settings.sky === 'auto' ? null : state.settings.sky })}
<span class="ic-info"><strong>${esc(g.name)}</strong><span class="bar"><span style="width:${(g.progress * 100).toFixed(1)}%"></span></span><small>次の成長まで ${fmtDuration(g.remainingMin * 60000)}</small></span></button>
<div class="tiles"><div class="tile"><small>今日の活動</small><strong data-today-total>${fmtDuration(live)}</strong></div><div class="tile"><small>予定</small><strong>${planned ? fmtDuration(planned * 60000) : '—'}</strong></div><div class="tile"><small>完了</small><strong>${done}/${items.length}</strong></div></div>
<form class="quick-add" data-quick-add><input class="input" name="title" placeholder="＋ 今日のタスクを追加（名前だけでOK）" maxlength="120" enterkeyhint="done" autocomplete="off"><button class="btn primary" aria-label="追加">追加</button></form>
<div class="quick-links"><button class="link" data-act="new-task-today">詳しく追加</button><button class="link" data-act="templates">テンプレートから</button><button class="link" data-act="manual-new">手動で記録</button></div>
${items.length ? `<ul class="task-list">${open.map((i) => taskRow(i, { cats, map, today })).join('')}</ul>
${fin.length ? `<h4 class="sub">完了 ${fin.length}</h4><ul class="task-list">${fin.map((i) => taskRow(i, { cats, map, today })).join('')}</ul>` : ''}`
    : `<div class="empty-card"><p>今日のタスクはまだありません。<br>上の欄に名前を入れるだけで追加できます。</p></div>`}`;
}

export function mountToday(root) {
  const f = root.querySelector('[data-quick-add]');
  f?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = f.title.value.trim();
    if (!title) return;
    await store.saveTask({ title, date: dateKey() });
    const input = document.querySelector('[data-quick-add] input');
    if (input) { input.value = ''; input.focus(); }
  });
}

function openTemplates() {
  const tpls = store.live(state.templates).sort((a, b) => a.order - b.order);
  const s = openSheet(`${tpls.length ? `<ul class="pick-list">${tpls.map((t) => `<li><button class="pick-row" data-tpl="${t.id}"><span>${esc(t.name)}</span><small>${t.items.map((i) => esc(i.title)).join('・')}</small></button></li>`).join('')}</ul>` : '<p class="empty">テンプレートがありません</p>'}
<p class="hint">テンプレートは「設定」で作成・編集できます。</p>`, { title: 'テンプレートから追加' });
  s.body.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-tpl]'); if (!b) return;
    const n = await store.applyTemplate(b.dataset.tpl, dateKey());
    s.close(); toast(`${n}件のタスクを今日に追加しました`);
  });
}

actions({
  templates: () => openTemplates(),
  'new-task-today': async () => (await import('./tasks.js')).openTaskEditor(null, { date: dateKey() }),
});
