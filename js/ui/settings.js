// Settings: name, theme, carry-over, pomodoro, categories, templates, backup, data info.
import * as store from '../data/store.js';
import { state } from '../data/store.js';
import { esc, openSheet, toast, actions, confirmDialog, formValues, download } from './dom.js';
import { validateBackup, diffSummary, COLLECTIONS } from '../core/backup.js';
import { dateKey } from '../core/util.js';
import { COLORS } from './tasks.js';

const LABEL = { categories: 'カテゴリ', tasks: 'タスク', sessions: '時間の記録', occurrences: '繰り返しの完了', ledger: 'Shells履歴', decor: '装飾', templates: 'テンプレート' };

export function renderSettings() {
  const st = state.settings;
  const p = st.pomodoro;
  const cats = store.live(state.categories).sort((a, b) => a.order - b.order);
  const tpls = store.live(state.templates).sort((a, b) => a.order - b.order);
  const notif = 'Notification' in window ? Notification.permission : 'unsupported';
  return `<header class="view-head"><h1>設定</h1></header>
<form class="card form" data-settings>
<h3>基本</h3>
<label class="field"><span>アプリの名前</span><input class="input" name="appName" value="${esc(st.appName)}" maxlength="40"></label>
<div class="field"><span>テーマ</span><div class="seg">${[['system', '端末に合わせる'], ['light', 'ライト'], ['dark', 'ダーク']].map(([k, l]) => `<label><input type="radio" name="theme" value="${k}" ${st.theme === k ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></div>
<div class="field"><span>週の始まり</span><div class="seg">${[[1, '月曜'], [0, '日曜']].map(([k, l]) => `<label><input type="radio" name="weekStartsOn" value="${k}" ${st.weekStartsOn === k ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></div>
<label class="field"><span>島の空</span><select class="input" name="sky">${[['auto', '時刻に合わせる'], ['morning', '朝'], ['day', '昼'], ['evening', '夕方'], ['night', '夜']].map(([k, l]) => `<option value="${k}" ${st.sky === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
<h3>未完了タスク</h3>
<label class="check-line"><input type="checkbox" name="carrySingle" ${st.carrySingle ? 'checked' : ''}> 通常のタスクを翌日以降の「今日」に持ち越す</label>
<label class="check-line"><input type="checkbox" name="carryRepeat" ${st.carryRepeat ? 'checked' : ''}> 繰り返しタスクも次の回まで持ち越す</label>
<p class="hint">タスクごとの設定が優先されます。未完了のタスクが自動で完了になることはありません。</p>
<h3>ポモドーロ（任意）</h3>
<label class="check-line"><input type="checkbox" name="pEnabled" ${p.enabled ? 'checked' : ''}> 集中時間の区切りでお知らせする</label>
<div class="field-row"><label class="field"><span>集中（分）</span><input class="input" type="number" min="1" max="180" name="pFocus" value="${p.focus}"></label><label class="field"><span>短い休憩</span><input class="input" type="number" min="1" max="60" name="pShort" value="${p.short}"></label></div>
<div class="field-row"><label class="field"><span>長い休憩</span><input class="input" type="number" min="1" max="120" name="pLong" value="${p.long}"></label><label class="field"><span>長い休憩までの回数</span><input class="input" type="number" min="1" max="12" name="pRounds" value="${p.rounds}"></label></div>
<p class="hint">計測は止まりません。区切りで「休憩しませんか」と表示するだけです。</p>
<h3>通知</h3>
<label class="check-line"><input type="checkbox" name="timerNotification" ${st.timerNotification ? 'checked' : ''} ${notif === 'unsupported' ? 'disabled' : ''}> 計測中のタスクを通知に表示する</label>
<p class="hint">${notif === 'denied' ? '通知がブロックされています。端末の設定から許可してください。' : notif === 'unsupported' ? 'このブラウザは通知に対応していません。' : 'アプリを閉じていても、通知欄から計測中のタスクが分かります。'}</p>
<button class="btn primary block">設定を保存</button>
</form>
<div class="card"><div class="card-head"><h3>カテゴリ</h3><button class="btn sm" data-act="cat-new">＋ 追加</button></div>
<ul class="simple-list">${cats.map((c) => `<li><button data-act="cat-edit" data-id="${c.id}"><span class="dot" style="background:${esc(c.color)}"></span>${esc(c.name)}</button></li>`).join('')}</ul></div>
<div class="card"><div class="card-head"><h3>テンプレート</h3><button class="btn sm" data-act="tpl-new">＋ 追加</button></div>
<ul class="simple-list">${tpls.map((t) => `<li><button data-act="tpl-edit" data-id="${t.id}"><span>${esc(t.name)}</span><small class="muted">${t.items.length}件</small></button></li>`).join('')}</ul></div>
<div class="card"><h3>バックアップ</h3>
<p class="small">データはこの端末のブラウザ内（IndexedDB）にだけ保存され、外部のサーバーには送信されません。機種変更やブラウザのデータ削除に備えて、定期的にバックアップファイルを保存してください。</p>
<div class="stack-btns"><button class="btn primary block" data-act="export">バックアップを保存（JSON）</button>
<label class="btn block file-btn">バックアップから復元…<input type="file" accept="application/json,.json" data-import hidden></label>
<button class="btn ghost block" data-act="undo-import">直前の復元を取り消す</button></div>
<p class="hint" data-storage></p></div>
<div class="card"><h3>このアプリについて</h3>
<p class="small">アカウント登録・広告・外部送信はありません。Shellsは活動1分につき1枚で、活動の種類による差はありません。島は活動時間の合計で成長し、使わない日があっても荒れることはありません。</p>
<button class="btn ghost block danger-text" data-act="erase">すべてのデータを削除…</button></div>`;
}

export function mountSettings(root) {
  const f = root.querySelector('[data-settings]');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = formValues(f);
    const n = (x, d, lo, hi) => Math.min(hi, Math.max(lo, Math.round(+x || d)));
    const patch = {
      appName: v.appName.trim() || 'Little World', theme: v.theme, weekStartsOn: +v.weekStartsOn, sky: v.sky,
      carrySingle: v.carrySingle, carryRepeat: v.carryRepeat,
      pomodoro: { enabled: v.pEnabled, focus: n(v.pFocus, 25, 1, 180), short: n(v.pShort, 5, 1, 60), long: n(v.pLong, 15, 1, 120), rounds: n(v.pRounds, 4, 1, 12) },
      timerNotification: v.timerNotification,
    };
    if (patch.timerNotification && 'Notification' in window && Notification.permission === 'default') {
      const r = await Notification.requestPermission();
      if (r !== 'granted') { patch.timerNotification = false; toast('通知が許可されませんでした'); }
    }
    await store.updateSettings(patch);
    toast('設定を保存しました');
  });
  const imp = root.querySelector('[data-import]');
  imp.addEventListener('change', async () => {
    const file = imp.files[0]; imp.value = '';
    if (!file) return;
    let obj;
    try { obj = JSON.parse(await file.text()); } catch { toast('JSONを読み込めませんでした', { error: true }); return; }
    openImport(obj);
  });
  const info = root.querySelector('[data-storage]');
  if (navigator.storage?.estimate) navigator.storage.estimate().then(async (e) => {
    const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false;
    info.textContent = `使用量 約${(e.usage / 1024).toFixed(0)}KB ・ ${persisted ? '永続保存が有効（自動削除されにくい状態）' : '永続保存は未許可（ホーム画面に追加すると許可されやすくなります）'}`;
  });
}

function openImport(obj) {
  const v = validateBackup(obj);
  if (!v.ok) { toast(v.errors.join(' / '), { error: true }); return; }
  const diff = diffSummary(state, obj.data);
  const s = openSheet(`<p class="small">作成日時：${esc(new Date(obj.exportedAt).toLocaleString('ja-JP'))}</p>
<table class="mini-table"><tr><th></th><th>件数</th><th>新規</th><th>更新</th></tr>${COLLECTIONS.map((c) => `<tr><td>${LABEL[c]}</td><td>${v.counts[c]}</td><td>${diff[c].added}</td><td>${diff[c].updated}</td></tr>`).join('')}</table>
<div class="stack-btns"><button class="btn primary block" data-mode="merge">統合する（おすすめ）</button><p class="hint">同じ記録は1つにまとめ、新しい方を残します。Shellsは記録から再計算されるため二重に増えません。</p>
<button class="btn block danger-text" data-mode="replace">置き換える</button><p class="hint">現在のデータをバックアップの内容で置き換えます。</p></div>
<p class="hint">どちらの場合も、復元前の状態は自動で保存され「直前の復元を取り消す」で戻せます。</p>`, { title: 'バックアップから復元' });
  s.body.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-mode]'); if (!b) return;
    if (b.dataset.mode === 'replace' && !(await confirmDialog('現在のデータを置き換えます。よろしいですか？', { ok: '置き換える', danger: true }))) return;
    if (state.timer) { toast('計測中は復元できません。計測を終了してください', { error: true }); return; }
    await store.importBackup(obj, b.dataset.mode);
    s.close(); toast('復元しました');
  });
}

function openCategory(cat = null) {
  const c = cat || { name: '', color: COLORS[state.categories.length % COLORS.length] };
  const s = openSheet(`<form class="form"><label class="field"><span>名前</span><input class="input" name="name" value="${esc(c.name)}" required maxlength="30" autofocus></label>
<div class="field"><span>色</span><div class="swatches">${[...COLORS, '#a0907c', '#8a8f98'].map((x) => `<label><input type="radio" name="color" value="${x}" ${c.color === x ? 'checked' : ''}><span class="sw" style="background:${x}"></span></label>`).join('')}</div></div>
<div class="row-btns">${cat ? '<button type="button" class="btn ghost danger-text" data-del>削除</button>' : ''}<button class="btn primary">保存</button></div></form>`, { title: cat ? 'カテゴリを編集' : 'カテゴリを追加' });
  const f = s.body.querySelector('form');
  f.addEventListener('submit', async (e) => { e.preventDefault(); const v = formValues(f); await store.saveCategory({ ...c, name: v.name, color: v.color || c.color }); s.close(); });
  s.body.querySelector('[data-del]')?.addEventListener('click', async () => {
    if (!(await confirmDialog(`カテゴリ「${esc(cat.name)}」を削除しますか？<br><small>このカテゴリのタスクは「カテゴリなし」になります。記録は残ります。</small>`, { ok: '削除する', danger: true }))) return;
    await store.deleteCategory(cat.id); s.close();
  });
}

function openTemplate(tpl = null) {
  const t = tpl || { name: '', items: [{ title: '', categoryId: null, plannedMin: null }] };
  const cats = store.live(state.categories);
  const row = (it = {}) => `<div class="tpl-row"><input class="input" name="title" value="${esc(it.title || '')}" placeholder="タスク名"><select class="input" name="cat"><option value="">なし</option>${cats.map((c) => `<option value="${c.id}" ${it.categoryId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select><input class="input" name="min" type="number" min="0" placeholder="分" value="${it.plannedMin ?? ''}"><button type="button" class="icon-btn" data-rm aria-label="削除">✕</button></div>`;
  const s = openSheet(`<form class="form"><label class="field"><span>テンプレート名</span><input class="input" name="name" value="${esc(t.name)}" required maxlength="40"></label>
<div class="field"><span>タスク（名前・カテゴリ・予定分）</span><div data-rows>${t.items.map(row).join('')}</div><button type="button" class="btn sm" data-add>＋ 行を追加</button></div>
<div class="row-btns">${tpl ? '<button type="button" class="btn ghost danger-text" data-del>削除</button>' : ''}<button class="btn primary">保存</button></div></form>`, { title: tpl ? 'テンプレートを編集' : 'テンプレートを追加' });
  const f = s.body.querySelector('form'), rows = s.body.querySelector('[data-rows]');
  s.body.querySelector('[data-add]').onclick = () => rows.insertAdjacentHTML('beforeend', row());
  rows.addEventListener('click', (e) => { if (e.target.closest('[data-rm]')) e.target.closest('.tpl-row').remove(); });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const items = [...rows.querySelectorAll('.tpl-row')].map((r) => ({ title: r.querySelector('[name=title]').value.trim(), categoryId: r.querySelector('[name=cat]').value || null, plannedMin: +r.querySelector('[name=min]').value || null })).filter((i) => i.title);
    await store.saveTemplate({ ...t, name: f.name.value.trim() || 'テンプレート', items });
    s.close(); toast('テンプレートを保存しました');
  });
  s.body.querySelector('[data-del]')?.addEventListener('click', async () => {
    if (!(await confirmDialog(`テンプレート「${esc(tpl.name)}」を削除しますか？`, { ok: '削除する', danger: true }))) return;
    await store.deleteTemplate(tpl.id); s.close();
  });
}

actions({
  'cat-new': () => openCategory(),
  'cat-edit': (el) => openCategory(state.categories.find((c) => c.id === el.dataset.id)),
  'tpl-new': () => openTemplate(),
  'tpl-edit': (el) => openTemplate(state.templates.find((c) => c.id === el.dataset.id)),
  export: () => { download(`little-world-backup-${dateKey()}.json`, JSON.stringify(store.exportBackup(), null, 1)); toast('バックアップを保存しました'); },
  'undo-import': async () => {
    const b = await store.getPreImportBackup();
    if (!b) { toast('取り消せる復元はありません'); return; }
    if (!(await confirmDialog(`${esc(new Date(b.exportedAt).toLocaleString('ja-JP'))} 時点（復元の直前）の状態に戻しますか？`, { ok: '戻す' }))) return;
    await store.importBackup(b, 'replace'); toast('復元前の状態に戻しました');
  },
  erase: async () => {
    if (!(await confirmDialog('すべてのタスク・記録・Shells・島のデータを削除します。<br><strong>元に戻せません。</strong>先にバックアップを保存することをおすすめします。', { ok: '次へ', danger: true }))) return;
    if (!(await confirmDialog('本当に削除しますか？', { ok: 'すべて削除', danger: true }))) return;
    await store.eraseAll(); toast('データを削除しました');
  },
});
