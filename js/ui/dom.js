// Small DOM helpers: escaping, delegated actions, bottom sheets (Android back closes them), toasts.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const ACTIONS = {};
export const actions = (obj) => Object.assign(ACTIONS, obj);
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = ACTIONS[el.dataset.act];
  if (!fn) return;
  if (el.tagName === 'A') e.preventDefault();
  Promise.resolve(fn(el, e)).catch(showError);
});
window.addEventListener('unhandledrejection', (e) => { e.preventDefault(); showError(e.reason); });
export function showError(err) {
  console.warn(err);
  toast(err && err.message ? err.message : String(err), { error: true });
}

// ---- sheets
// One history entry represents "a sheet is open", so the Android back gesture closes sheets
// instead of leaving the app, and programmatic closes can never navigate out of the app.
const stack = [];
let ignorePop = false;
const onSheetEntry = () => !!(history.state && history.state.lwSheet);
function ensureEntry() { if (!onSheetEntry()) history.pushState({ lwSheet: 1 }, ''); }
window.addEventListener('popstate', () => {
  if (ignorePop) { ignorePop = false; if (stack.length) ensureEntry(); return; }
  const s = stack.pop();
  if (s) destroy(s);
  if (stack.length) ensureEntry();
});
function leaveEntry() { if (!stack.length && onSheetEntry()) { ignorePop = true; history.back(); } }
function destroy(s) {
  s.el.classList.add('closing');
  setTimeout(() => s.el.remove(), 160);
  s.opts.onClose && s.opts.onClose();
}
/** Open a bottom sheet. Returns { el, body, close, update } */
export function openSheet(html, opts = {}) {
  const el = document.createElement('div');
  el.className = 'sheet-wrap' + (opts.full ? ' full' : '');
  el.innerHTML = `<div class="sheet-backdrop"></div><section class="sheet" role="dialog" aria-modal="true" aria-label="${esc(opts.title || '')}">
<header class="sheet-head"><h2>${esc(opts.title || '')}</h2><button class="icon-btn" data-close aria-label="閉じる">✕</button></header>
<div class="sheet-body"></div></section>`;
  const body = el.querySelector('.sheet-body');
  body.innerHTML = html;
  const s = { el, body, opts };
  s.close = () => {
    const i = stack.indexOf(s);
    if (i < 0) return;
    stack.splice(i, 1); destroy(s);
    leaveEntry();
  };
  s.update = (h) => { body.innerHTML = h; opts.onMount && opts.onMount(s); };
  el.querySelector('.sheet-backdrop').addEventListener('click', () => s.close());
  el.querySelector('[data-close]').addEventListener('click', () => s.close());
  document.getElementById('sheets').append(el);
  stack.push(s);
  ensureEntry();
  opts.onMount && opts.onMount(s);
  const f = body.querySelector('[autofocus]');
  if (f) setTimeout(() => f.focus(), 60);
  return s;
}
export const sheetsOpen = () => stack.length;
export function closeAllSheets() {
  while (stack.length) destroy(stack.pop());
  leaveEntry();
}

export function confirmDialog(message, { ok = 'OK', cancel = 'キャンセル', danger = false, title = '確認' } = {}) {
  return new Promise((resolve) => {
    let answered = false;
    const s = openSheet(`<p class="confirm-msg">${message}</p><div class="row-btns"><button class="btn ghost" data-no>${esc(cancel)}</button><button class="btn ${danger ? 'danger' : 'primary'}" data-yes>${esc(ok)}</button></div>`,
      { title, onClose: () => { if (!answered) resolve(false); } });
    s.body.querySelector('[data-yes]').onclick = () => { answered = true; s.close(); resolve(true); };
    s.body.querySelector('[data-no]').onclick = () => { answered = true; s.close(); resolve(false); };
  });
}

let toastTimer = null;
export function toast(msg, { action = null, error = false, ms = 3200 } = {}) {
  const el = document.getElementById('toast');
  el.className = 'toast show' + (error ? ' error' : '');
  el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button class="toast-btn">${esc(action.label)}</button>` : ''}`;
  if (action) el.querySelector('button').onclick = () => { el.className = 'toast'; action.fn(); };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.className = 'toast'), action ? ms + 2000 : ms);
}

export function formValues(form) {
  const o = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') { if (el.dataset.multi) { (o[el.name] ||= []); if (el.checked) o[el.name].push(el.value); } else o[el.name] = el.checked; }
    else if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
    else o[el.name] = el.value;
  }
  return o;
}
export function download(filename, text, type = 'application/json') {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
