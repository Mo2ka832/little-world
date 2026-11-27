// App shell: navigation, rendering, timer ticking, theme, notifications, service worker.
import * as store from '../data/store.js';
import { state } from '../data/store.js';
import { actions, toast, showError, closeAllSheets } from './dom.js';
import { timerBar, refreshTimerSheet } from './shared.js';
import { elapsedMs, isRunning } from '../core/timer.js';
import { fmtClock, timeStr, fmtDuration } from '../core/util.js';
import { renderToday, mountToday } from './today.js';
import { renderTasks, mountTasks, refreshDetail } from './tasks.js';
import { renderIslandView, mountIsland, islandBusy } from './island.js';
import { renderRecords, showRecordsTab } from './records.js';
import { renderSettings, mountSettings } from './settings.js';
import { aggregate } from '../core/stats.js';
import { dateKey } from '../core/util.js';

const VIEWS = {
  today: { render: renderToday, mount: mountToday },
  tasks: { render: renderTasks, mount: mountTasks },
  island: { render: renderIslandView, mount: mountIsland },
  records: { render: renderRecords },
  settings: { render: renderSettings, mount: mountSettings },
};
let current = 'today';
const viewEl = document.getElementById('view');

function render() {
  if (!state.loaded) return;
  if (current === 'island' && islandBusy()) return;
  // keep form edits in Settings from being wiped by background updates
  if (current === 'settings' && viewEl.contains(document.activeElement) && document.activeElement.matches('input,select,textarea')) { renderChrome(); return; }
  const scroll = window.scrollY;
  viewEl.innerHTML = VIEWS[current].render();
  VIEWS[current].mount && VIEWS[current].mount(viewEl);
  window.scrollTo(0, scroll);
  renderChrome();
}
function renderChrome() {
  document.getElementById('timerbar').innerHTML = timerBar();
  document.body.classList.toggle('has-timer', !!state.timer);
  for (const b of document.querySelectorAll('#tabs [data-tab]')) b.classList.toggle('on', b.dataset.tab === current);
  document.title = state.timer ? `● ${fmtClock(elapsedMs(state.timer))} – ${state.settings.appName}` : state.settings.appName;
  applyTheme();
}
export function go(tab) {
  if (!VIEWS[tab]) return;
  current = tab;
  try { sessionStorage.setItem('lw-tab', tab); } catch {}
  window.scrollTo(0, 0);
  render();
}
viewEl.addEventListener('rerender', render);
document.addEventListener('lw-nav', (e) => go(e.detail));

function applyTheme() {
  const t = state.settings.theme;
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#171b1e' : '#f6f1e7');
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

// ---- ticking: only update text, computed from stored timestamps
let pomoNotified = { id: null, block: 0 };
function tick() {
  const t = state.timer;
  if (!t) return;
  const ms = elapsedMs(t);
  for (const el of document.querySelectorAll('[data-elapsed]')) el.textContent = fmtClock(ms);
  const tt = document.querySelector('[data-today-total]');
  if (tt) { const today = dateKey(); tt.textContent = fmtDuration(aggregate(state.sessions, store.taskById(), today, today).total + ms); }
  document.title = `● ${fmtClock(ms)} – ${state.settings.appName}`;
  const p = state.settings.pomodoro;
  if (p.enabled && isRunning(t)) {
    const block = Math.floor(ms / (p.focus * 60000));
    if (pomoNotified.id !== t.id) pomoNotified = { id: t.id, block };
    if (block > pomoNotified.block) {
      pomoNotified.block = block;
      const long = block % p.rounds === 0;
      navigator.vibrate?.(200);
      toast(`集中して${p.focus * block}分たちました。${long ? p.long : p.short}分ほど休憩しませんか？`, { action: { label: '一時停止する', fn: () => store.pauseTimer() }, ms: 10000 });
    }
    const ring = document.querySelector('[data-pomo]');
    if (ring) { const frac = (ms % (p.focus * 60000)) / (p.focus * 60000); ring.style.setProperty('--p', frac.toFixed(4)); ring.textContent = `${block + 1}回目の集中 ・ 残り ${Math.ceil((1 - frac) * p.focus)}分`; }
  }
}
setInterval(tick, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); if (current === 'today') render(); } });

// ---- persistent notification while measuring (Android Chrome supports this via the service worker)
let notifSig = '';
async function syncNotification() {
  if (!('serviceWorker' in navigator) || !('Notification' in window)) return;
  const want = state.settings.timerNotification && Notification.permission === 'granted' && state.timer;
  const task = state.timer && store.taskById().get(state.timer.taskId);
  const sig = want ? `${state.timer.id}|${task?.title}|${isRunning(state.timer)}` : '';
  if (sig === notifSig) return;
  notifSig = sig;
  try {
    const reg = await navigator.serviceWorker.ready;
    for (const n of await reg.getNotifications({ tag: 'lw-timer' })) n.close();
    if (want) await reg.showNotification(`${isRunning(state.timer) ? '計測中' : '一時停止中'}：${task?.title || ''}`, { body: `${timeStr(state.timer.startedAt)} から ・ タップでアプリを開く`, tag: 'lw-timer', silent: true, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' });
  } catch (e) { console.warn(e); }
}

actions({
  tab: (el) => go(el.dataset.tab),
  'go-island': () => { closeAllSheets(); go('island'); },
  'goto-shells': () => { showRecordsTab('shells'); go('records'); },
});

store.subscribe(() => { render(); refreshTimerSheet(); refreshDetail(); syncNotification(); });

async function boot() {
  try {
    const saved = (() => { try { return sessionStorage.getItem('lw-tab'); } catch { return null; } })();
    if (saved && VIEWS[saved]) current = saved;
    await store.load();
    if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
    if (state.timer && elapsedMs(state.timer) > 12 * 3600000) toast('計測が12時間以上続いています。止め忘れの場合は終了時に時刻を修正できます', { ms: 8000 });
  } catch (e) {
    viewEl.innerHTML = `<div class="empty-card"><p>データを読み込めませんでした。<br>${String(e.message || e)}</p><p class="hint">プライベートブラウズでは保存できない場合があります。</p></div>`;
    showError(e);
  }
  document.getElementById('splash')?.remove();
}
boot();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').then((reg) => {
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      nw?.addEventListener('statechange', () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) toast('新しいバージョンがあります', { action: { label: '更新', fn: () => nw.postMessage('skipWaiting') }, ms: 15000 });
      });
    });
  }).catch((e) => console.warn('SW', e));
  // reload only when an existing version is replaced (not on the very first install)
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
}
