// Island tab: view the world, shop, place / move / store decorations, growth history.
import * as store from '../data/store.js';
import { state } from '../data/store.js';
import { esc, openSheet, toast, actions, confirmDialog } from './dom.js';
import { renderIsland, clampPos, defaultPos, PHASES } from '../island/render.js';
import { ITEMS, GROUPS, itemById } from '../island/catalog.js';
import { thumbSVG } from '../island/art.js';
import { STAGES, stageHistory, BLOOM_EVERY } from '../core/growth.js';
import { totals } from '../core/shells.js';
import { fmtDuration, fmtDateJP, dateKey } from '../core/util.js';
import { playSound, stopSound, currentSound, SOUNDS } from './sound.js';
import { shellIcon } from './records.js';

const ui = { mode: 'view', selected: null, pending: null, dragging: false };
const rerender = () => document.getElementById('view').dispatchEvent(new CustomEvent('rerender'));
export const islandBusy = () => ui.dragging;
export function enterEdit(pendingDecorId = null) { ui.mode = 'edit'; ui.pending = pendingDecorId; ui.selected = null; }

const sky = () => (state.settings.sky === 'auto' ? null : state.settings.sky);
function sceneSVG() {
  const g = store.growth();
  return renderIsland({ stage: g.stage, bloom: g.bloom, totalMin: g.totalMin, seed: state.island.seed, decor: state.decor, selectedId: ui.mode === 'edit' ? ui.selected : null, phase: sky() });
}

export function renderIslandView() {
  const g = store.growth();
  const inv = new Map();
  for (const d of state.decor) if (!d.placed) { if (!inv.has(d.itemId)) inv.set(d.itemId, []); inv.get(d.itemId).push(d); }
  const sel = ui.selected && state.decor.find((d) => d.id === ui.selected);
  const pendingItem = ui.pending && itemById(state.decor.find((d) => d.id === ui.pending)?.itemId);
  const snd = currentSound();
  let tray = '';
  if (ui.mode === 'edit') {
    if (sel) {
      tray = `<div class="tray-sel"><span class="tray-thumb">${thumbSVG(sel.itemId, itemById(sel.itemId)?.size)}</span><strong>${esc(itemById(sel.itemId)?.name || '')}</strong>
<button class="btn sm" data-act="decor-flip">左右反転</button><button class="btn sm" data-act="decor-store">しまう</button><button class="btn sm ghost" data-act="decor-deselect">選択解除</button></div><p class="hint">ドラッグで移動できます。</p>`;
    } else if (pendingItem) {
      tray = `<p class="hint strong">島の好きな場所をタップして「${esc(pendingItem.name)}」を置きます</p><div class="row-btns"><button class="btn ghost" data-act="decor-cancel">やめる</button><button class="btn" data-act="decor-auto">おまかせで置く</button></div>`;
    } else {
      tray = inv.size
        ? `<p class="hint">置きたいものを選んでください。置いたものはタップで選択・ドラッグで移動できます。</p><div class="inv">${[...inv].map(([id, list]) => `<button class="inv-item" data-act="decor-pick" data-id="${list[0].id}">${thumbSVG(id, itemById(id)?.size)}<span>${esc(itemById(id)?.name || id)}</span>${list.length > 1 ? `<b>×${list.length}</b>` : ''}</button>`).join('')}</div>`
        : `<p class="hint">しまってある装飾はありません。置いたものはタップで選択・ドラッグで移動できます。</p><button class="btn block" data-act="shop">ショップを見る</button>`;
    }
  }
  return `<div class="island-view${ui.mode === 'edit' ? ' editing' : ''}">
<div class="island-hud"><div><strong>${esc(g.name)}</strong> <span class="muted">Stage ${g.stage}${g.bloom ? ` ・ 開花${g.bloom}` : ''}</span></div>
<div class="bar"><span style="width:${(g.progress * 100).toFixed(1)}%"></span></div><small>累計 ${fmtDuration(g.totalMin * 60000)} ・ 「${esc(g.nextName)}」まで あと${fmtDuration(g.remainingMin * 60000)}</small></div>
<div class="island-stage" data-island>${sceneSVG()}</div>
${ui.mode === 'edit'
    ? `<div class="tray"><div class="tray-head"><strong>配置モード</strong><button class="btn primary sm" data-act="decor-done">完了</button></div>${tray}</div>`
    : `<div class="island-actions"><button class="btn" data-act="shop">${shellIcon()} ショップ <span class="muted">${store.shellBalance()}</span></button><button class="btn" data-act="decor-edit">配置する</button><button class="btn" data-act="growth">成長の記録</button><button class="btn${snd !== 'none' ? ' on' : ''}" data-act="sound" aria-label="自然音">♪ ${snd !== 'none' ? esc(SOUNDS.find((x) => x[0] === snd)?.[1] || '') : '音'}</button></div>`}
</div>`;
}

function svgPoint(svg, e) {
  const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
  return pt.matrixTransform(svg.getScreenCTM().inverse());
}
export function mountIsland(root) {
  const host = root.querySelector('[data-island]');
  if (!host || ui.mode !== 'edit') return;
  const stage = () => store.growth().stage;
  let drag = null;
  host.addEventListener('pointerdown', (e) => {
    const svg = host.querySelector('svg');
    const p = svgPoint(svg, e);
    const g = e.target.closest('[data-decor]');
    if (g) {
      const d = state.decor.find((x) => x.id === g.dataset.decor);
      if (!d) return;
      if (ui.selected !== d.id) { ui.selected = d.id; ui.pending = null; rerender(); }
      const el = host.querySelector(`[data-decor="${d.id}"]`);
      drag = { id: d.id, el, dx: d.x - p.x, dy: d.y - p.y, x: d.x, y: d.y, moved: false, layer: itemById(d.itemId)?.layer || 'land', flip: d.flip };
      ui.dragging = true;
      host.setPointerCapture(e.pointerId);
      e.preventDefault();
      return;
    }
    if (ui.pending) {
      const d = state.decor.find((x) => x.id === ui.pending);
      const [x, y] = clampPos(itemById(d.itemId)?.layer || 'land', p.x, p.y, stage());
      const id = ui.pending; ui.pending = null; ui.selected = id;
      store.placeDecor(id, x, y).then(() => toast('配置しました'));
      return;
    }
    if (ui.selected) { ui.selected = null; rerender(); }
  });
  host.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const svg = host.querySelector('svg');
    const p = svgPoint(svg, e);
    const [x, y] = clampPos(drag.layer, p.x + drag.dx, p.y + drag.dy, stage());
    drag.x = x; drag.y = y; drag.moved = true;
    const el = host.querySelector(`[data-decor="${drag.id}"]`);
    if (el) el.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${drag.flip ? -1 : 1},1)`);
  });
  const end = () => {
    if (!drag) return;
    const d = drag; drag = null; ui.dragging = false;
    if (d.moved) store.placeDecor(d.id, d.x, d.y); else rerender();
  };
  host.addEventListener('pointerup', end);
  host.addEventListener('pointercancel', end);
}

// ---------- shop ----------
function shopHTML() {
  const g = store.growth(), bal = store.shellBalance();
  const owned = new Map();
  for (const d of state.decor) owned.set(d.itemId, (owned.get(d.itemId) || 0) + 1);
  return `<div class="shop-bal">${shellIcon()} 残高 <strong>${bal}</strong> Shells</div>
${GROUPS.map((grp) => `<h4 class="sub">${grp}</h4><div class="shop-grid">${ITEMS.filter((i) => i.group === grp).map((i) => {
    const locked = g.stage < i.stage;
    return `<button class="shop-item${locked ? ' locked' : ''}" data-buy="${i.id}" ${locked ? 'disabled' : ''}>${thumbSVG(i.id, i.size)}<span class="nm">${esc(i.name)}</span><span class="pr">${locked ? `Stage ${i.stage}で解放` : `${i.price} Shells`}</span>${owned.get(i.id) ? `<span class="own">所持 ${owned.get(i.id)}</span>` : ''}</button>`;
  }).join('')}</div>`).join('')}
<p class="hint">購入した装飾はなくなりません。しまっても、いつでも置き直せます。</p>`;
}
function openShop() {
  const s = openSheet(shopHTML(), { title: 'ショップ', full: true });
  s.body.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-buy]'); if (!b) return;
    const item = itemById(b.dataset.buy), bal = store.shellBalance();
    if (bal < item.price) { toast(`Shellsが足りません（あと${item.price - bal}）`, { error: true }); return; }
    const ok = await confirmDialog(`<span class="confirm-thumb">${thumbSVG(item.id, item.size)}</span>「${esc(item.name)}」を <strong>${item.price} Shells</strong> で購入しますか？<br><small>残高 ${bal} → ${bal - item.price}</small>`, { ok: '購入する', title: '購入の確認' });
    if (!ok) return;
    try {
      const d = await store.buyItem(item.id);
      s.update(shopHTML());
      toast(`${item.name}を購入しました`, { action: { label: '配置する', fn: () => { s.close(); enterEdit(d.id); goIsland(); } } });
    } catch (err) { toast(err.message, { error: true }); }
  });
}
const goIsland = () => document.dispatchEvent(new CustomEvent('lw-nav', { detail: 'island' }));

// ---------- growth history ----------
function openGrowth() {
  const g = store.growth();
  const hist = stageHistory(state.sessions);
  const reached = new Map(hist.map((h) => [h.stage, h.at]));
  const tt = totals(state.ledger);
  const buys = state.ledger.filter((e) => e.kind === 'spend').sort((a, b) => b.at - a.at);
  openSheet(`<div class="tiles"><div class="tile"><small>累積活動時間</small><strong>${fmtDuration(g.totalMin * 60000)}</strong></div><div class="tile"><small>累積獲得Shells</small><strong>${tt.earned}</strong></div></div>
<p class="muted small">島は「活動時間の合計」だけで成長します。Shellsを使っても成長が遅くなることはなく、使わない日があっても島が荒れることはありません。草花は約20〜30分ごとに少しずつ増えていきます。</p>
<ol class="stages">${STAGES.map((st, i) => `<li class="${i <= g.stage ? 'got' : ''}${i === g.stage ? ' cur' : ''}"><div class="st-n">${i}</div><div><strong>${esc(st.name)}</strong><small>${esc(st.desc)}</small><small class="muted">${i <= g.stage ? (reached.get(i) ? `${fmtDateJP(dateKey(reached.get(i)))}に到達` : '到達済み') : `累計 ${st.at / 60}時間で到達（あと${fmtDuration((st.at - g.totalMin) * 60000)}）`}</small></div></li>`).join('')}
<li class="${g.bloom ? 'got' : ''}"><div class="st-n">✿</div><div><strong>開花</strong><small>最終段階のあとも、${BLOOM_EVERY / 60}時間ごとに花や木が増え続けます。${g.bloom ? `現在 開花${g.bloom}` : ''}</small></div></li></ol>
<h4 class="sub">解放されている装飾</h4><p class="small">${ITEMS.filter((i) => i.stage <= g.stage).map((i) => esc(i.name)).join('・')}</p>
<h4 class="sub">購入履歴</h4>${buys.length ? `<ul class="ledger">${buys.map((e) => `<li><div><span>${esc(e.reason)}</span><small>${fmtDateJP(dateKey(e.at), false)}</small></div><strong class="minus">${e.amount}</strong></li>`).join('')}</ul>` : '<p class="empty">まだ購入はありません</p>'}`, { title: '成長の記録' });
}

function openSound() {
  const cur = currentSound();
  const s = openSheet(`<p class="muted small">端末内で合成した自然音です（外部の音源は使用していません）。</p><div class="stack-btns">${SOUNDS.map(([k, l]) => `<button class="btn block${cur === k ? ' primary' : ''}" data-snd="${k}">${l}</button>`).join('')}</div>
<label class="field"><span>音量</span><input type="range" min="0" max="1" step="0.05" value="${state.settings.sound.volume}" data-vol></label>`, { title: '自然音' });
  s.body.addEventListener('click', (e) => {
    const b = e.target.closest('[data-snd]'); if (!b) return;
    const type = b.dataset.snd;
    playSound(type, state.settings.sound.volume);
    store.updateSettings({ sound: { ...state.settings.sound, type } });
    s.close();
  });
  s.body.querySelector('[data-vol]').addEventListener('change', (e) => {
    const volume = +e.target.value;
    store.updateSettings({ sound: { ...state.settings.sound, volume } });
    if (currentSound() !== 'none') playSound(currentSound(), volume);
  });
}

actions({
  shop: () => openShop(),
  growth: () => openGrowth(),
  sound: () => openSound(),
  'decor-edit': () => { enterEdit(); rerender(); },
  'decor-done': () => { ui.mode = 'view'; ui.selected = null; ui.pending = null; rerender(); },
  'decor-pick': (el) => { ui.pending = el.dataset.id; ui.selected = null; rerender(); },
  'decor-cancel': () => { ui.pending = null; rerender(); },
  'decor-auto': async () => {
    const d = state.decor.find((x) => x.id === ui.pending); if (!d) return;
    const [x, y] = defaultPos(itemById(d.itemId)?.layer || 'land', store.growth().stage, state.decor.filter((v) => v.placed).length);
    ui.pending = null; ui.selected = d.id; await store.placeDecor(d.id, x, y);
  },
  'decor-flip': async () => { const d = state.decor.find((x) => x.id === ui.selected); if (d) await store.updateDecor(d.id, { flip: !d.flip }); },
  'decor-store': async () => { const id = ui.selected; ui.selected = null; await store.storeDecor(id); toast('しまいました（いつでも置き直せます）'); },
  'decor-deselect': () => { ui.selected = null; rerender(); },
});
export { stopSound, PHASES };
