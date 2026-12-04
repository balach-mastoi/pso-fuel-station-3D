/* ORDERING UI (WS8.2) shared by the kiosks (wide DOM panel mirroring the kiosk
   screen) and the phone's PSO app (compact). Every button carries data-act so
   the click-every-button test can find it. EN/UR toggle, categories, illustrated
   tiles, customisation, cart, combos, five payment methods, then live status. */
import { CATEGORIES, MENU, OPTIONS, COMBOS, PAY, STATUS_LABEL, itemById, defaultOptions, linePrice, comboLines, cartTotal, describeLine, fmt, FUEL } from '../sim/orders.js';
import { iconURL } from './icons.js';

const L = {
  en: { cart: 'Your order', empty: 'Tap an item to add it.', total: 'Total', pay: 'Checkout', add: 'Add to order', back: 'Back', combos: 'Combo deals', choose: 'Choose payment', confirm: 'Confirm payment',
    newOrder: 'New order', num: 'Your order number', eta: 'Ready in about', min: 'min', toCar: 'Delivered to your car window', counter: 'Collect at the VIBE counter', sim: 'Prices SIMULATED', offer: 'Offer', lang: 'اردو', hc: 'High contrast', large: 'Large text', discount: 'Discount' },
  ur: { cart: 'آپ کا آرڈر', empty: 'شامل کرنے کے لیے آئٹم دبائیں', total: 'کل', pay: 'ادائیگی', add: 'آرڈر میں شامل کریں', back: 'واپس', combos: 'کومبو ڈیلز', choose: 'ادائیگی کا طریقہ', confirm: 'ادائیگی کی تصدیق',
    newOrder: 'نیا آرڈر', num: 'آپ کا آرڈر نمبر', eta: 'تقریباً', min: 'منٹ', toCar: 'آپ کی گاڑی کی کھڑکی پر', counter: 'وائب کاؤنٹر سے لیں', sim: 'قیمتیں فرضی', offer: 'آفر', lang: 'English', hc: 'ہائی کنٹراسٹ', large: 'بڑا متن', discount: 'رعایت' },
};
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function mountOrderUI(el, D, opt = {}) {
  const ctx = D.ctx;
  const S = { lang: ctx.settings.language === 'ur' ? 'ur' : 'en', cat: 'hot', cart: [], step: 'browse', item: null, opts: null, pay: null, order: null,
    hc: ctx.settings.colorBlind === 'highContrast', large: !!ctx.settings.largeText };
  const offBus = ctx.bus.on('order:status', (p) => { if (S.order && p.id === S.order.id) render(); });
  const t = (k) => L[S.lang][k];
  const nm = (o) => esc(S.lang === 'ur' ? o.ur : o.en);
  function changed() { opt.onState && opt.onState(S); }

  function render() {
    const tot = cartTotal(S.cart, D.book.activeOffer);
    let main = '';
    if (S.step === 'browse') {
      main = `<div class="c7cats" role="tablist">${CATEGORIES.map(c => `<button data-act="cat:${c.id}" class="${c.id === S.cat ? 'on' : ''}">${nm(c)}</button>`).join('')}</div>
        <div class="c7grid">${MENU.filter(m => m.cat === S.cat).map(m => `<button class="c7tile" data-act="item:${m.id}">${m.tag ? `<span class="tg">${esc(m.tag)}</span>` : ''}<img alt="" src="${iconURL(m.icon, 128)}"><span class="nm">${nm(m)}</span><span class="pr">PKR ${fmt(m.price)}</span></button>`).join('')}</div>
        <h4 style="margin:12px 0 4px">${t('combos')}</h4>
        <div class="c7combo">${COMBOS.map(c => `<button data-act="combo:${c.id}"><b>${nm(c)}</b><br><small>${esc(c.blurb)}</small></button>`).join('')}</div>`;
    } else if (S.step === 'custom') {
      const it = S.item;
      main = `<div class="c7opt"><div class="row" style="display:flex;gap:12px;align-items:center"><img alt="" src="${iconURL(it.icon, 128)}" width="96" height="96"><div><h3 style="margin:0">${nm(it)}</h3><div>PKR ${fmt(linePrice({ kind: 'item', id: it.id, qty: 1, options: S.opts }))}</div></div></div>
        ${(it.custom || []).map(g => `<div class="grp"><b>${esc(OPTIONS[g][S.lang])}</b>${OPTIONS[g].choices.map(c => `<button class="c7chip ${S.opts[g] === c.id ? 'on' : ''}" data-act="opt:${g}:${c.id}">${esc(c[S.lang])}${c.d ? ` (${c.d > 0 ? '+' : ''}${c.d})` : ''}</button>`).join('')}</div>`).join('') || `<div class="note">—</div>`}
        <div style="display:flex;gap:8px"><button class="c7big ghost" data-act="back">${t('back')}</button><button class="c7big" data-act="addItem">${t('add')}</button></div></div>`;
    } else if (S.step === 'pay') {
      main = `<h3 style="margin:0 0 8px">${t('choose')}</h3><div class="c7pay">${Object.entries(PAY).map(([k, p]) => `<button data-act="pay:${k}">${esc(p[S.lang])}</button>`).join('')}</div>
        <div style="margin-top:10px"><button class="c7big ghost" data-act="back">${t('back')}</button></div>`;
    } else if (S.step === 'paying') {
      const p = S.pay; let inner = '';
      if (p === 'raast') inner = `<canvas class="qr" width="200" height="200" style="background:#fff;border-radius:8px"></canvas><div>Raast QR · PKR ${fmt(tot.total)}</div>`;
      else if (p === 'card') inner = `<div style="font-size:48px">💳</div><div>Tap, insert or swipe your card · PKR ${fmt(tot.total)}</div>`;
      else if (p === 'fuelink') inner = `<div style="font-size:42px">⛽</div><div>Fuelink card •••• 4821 · limit OK · PKR ${fmt(tot.total)}</div>`;
      else if (p === 'digicash') inner = `<div style="font-size:42px">📲</div><div>DIGICASH wallet · balance PKR ${fmt(D.digicash.balance)}</div>`;
      else inner = `<div style="font-size:42px">💵</div><div>Pay PKR ${fmt(tot.total)} in cash at the window when it arrives</div>`;
      main = `<div class="c7status">${inner}<div style="display:flex;gap:8px;width:100%"><button class="c7big ghost" data-act="back">${t('back')}</button><button class="c7big" data-act="confirm">${t('confirm')}</button></div></div>`;
    } else if (S.step === 'done' && S.order) {
      const o = D.book.get(S.order.id) || S.order;
      const steps = ['received', 'preparing', 'ready', o.bay ? 'outToCar' : 'atCounter', 'delivered'];
      const idx = steps.indexOf(o.status);
      const eta = Math.max(0, Math.ceil((o.etaAt - D.book.now) / 60));
      main = `<div class="c7status"><div>${t('num')}</div><div class="num">${esc(o.number)}</div>
        <div><b>${esc(STATUS_LABEL[o.status]?.[S.lang] || o.status)}</b>${o.status !== 'delivered' ? ` · ${t('eta')} ${eta} ${t('min')}` : ''}</div>
        <div class="c7steps">${steps.map((s, i) => `<i class="${i <= idx ? 'on' : ''}" title="${esc(STATUS_LABEL[s][S.lang])}"></i>`).join('')}</div>
        <div class="note">${o.bay ? t('toCar') : t('counter')} · ${esc(PAY[o.pay][S.lang])}${o.payDue ? ' (due)' : ''}${o.offer ? ` · ${t('offer')}: ${esc(o.offer.title)}` : ''}</div>
        <button class="c7big alt" data-act="new">${t('newOrder')}</button></div>`;
    }
    const cartHtml = `<div class="c7cart"><h3>${t('cart')}</h3>${S.cart.length ? S.cart.map((l, i) => `<div class="ln"><span>${esc(describeLine(l, S.lang))}</span><b>${fmt(linePrice(l))}</b><button data-act="rm:${i}" aria-label="remove">✕</button></div>`).join('') : `<div class="empty">${t('empty')}</div>`}
      ${tot.discount ? `<div class="ln"><span>${t('discount')}: ${esc(D.book.activeOffer?.title || '')}</span><b>−${fmt(tot.discount)}</b></div>` : ''}
      <div class="tot"><span>${t('total')}</span><span>PKR ${fmt(tot.total)}</span></div>
      <button class="c7big" data-act="checkout" ${S.cart.length && S.step === 'browse' ? '' : 'disabled'}>${t('pay')}</button>
      <div class="note">${t('sim')} · ${opt.channelLabel || ''}</div></div>`;
    el.innerHTML = `<div class="c7k ${S.hc ? 'hc' : ''} ${S.large ? 'large' : ''}" ${S.lang === 'ur' ? 'dir="rtl"' : ''} style="${opt.compact ? 'grid-template-columns:1fr;min-height:0' : ''}">
      <div class="top"><span class="brand"><canvas width="68" height="68"></canvas>${opt.title || 'PSO · VIBE · Shop Stop'}</span><span class="sp"></span>
      <button class="c7chip" data-act="lang">${t('lang')}</button>${opt.compact ? '' : `<button class="c7chip ${S.large ? 'on' : ''}" data-act="large">${t('large')}</button><button class="c7chip ${S.hc ? 'on' : ''}" data-act="hc">${t('hc')}</button>`}</div>
      <div class="main">${main}</div>${S.step === 'done' && opt.compact ? '' : cartHtml}
      <div class="c7mock" style="grid-column:1/-1">Concept mock-up for a student project — not the live PSO app</div></div>`;
    const bc = el.querySelector('.brand canvas'); if (bc) ctx.tex.drawRoundel(bc.getContext('2d'), 34, 34, 66);
    const q = el.querySelector('canvas.qr'); if (q) { const x = q.getContext('2d'); ctx.tex.drawQR(x, 12, 12, 176, 4821 + Math.round(tot.total)); }
    changed();
  }
  function act(a) {
    const [k, v, w] = a.split(':');
    ctx.services.audio?.play?.('uiClick');
    if (k === 'cat') { S.cat = v; }
    else if (k === 'item') { const it = itemById(v); if ((it.custom || []).length) { S.item = it; S.opts = defaultOptions(it); S.step = 'custom'; } else S.cart.push({ kind: 'item', id: it.id, qty: 1, options: {} }); }
    else if (k === 'opt') { S.opts[v] = w; }
    else if (k === 'addItem') { S.cart.push({ kind: 'item', id: S.item.id, qty: 1, options: { ...S.opts } }); S.step = 'browse'; }
    else if (k === 'combo') { S.cart.push(...comboLines(v)); }
    else if (k === 'rm') { S.cart.splice(+v, 1); }
    else if (k === 'back') { S.step = S.step === 'paying' ? 'pay' : 'browse'; }
    else if (k === 'checkout') { if (S.cart.length) S.step = 'pay'; }
    else if (k === 'pay') { S.pay = v; S.step = 'paying'; }
    else if (k === 'confirm') {
      const total = cartTotal(S.cart, D.book.activeOffer).total;
      if (S.pay === 'digicash' && D.digicash.balance < total) { ctx.hud.toast('DIGICASH balance too low — top up in the Fuelink app', { kind: 'warn' }); return; }
      if (S.pay === 'digicash') D.digicash.balance -= total;
      const where = opt.where ? opt.where() : {};
      try {
        S.order = D.book.create({ items: S.cart.map(l => ({ ...l })), channel: opt.channel || 'kiosk', pay: S.pay, plate: where.plate || '', bay: where.bay || null, customer: ctx.settings.playerName || 'Guest' });
        D.onPlayerOrder?.(S.order, opt.channel);
        S.cart = []; S.step = 'done';
        ctx.services.audio?.play?.('kioskBeep');
      } catch (e) { ctx.hud.toast('Order could not be placed: ' + e.message, { kind: 'bad' }); }
    }
    else if (k === 'new') { S.order = null; S.step = 'browse'; }
    else if (k === 'lang') { S.lang = S.lang === 'en' ? 'ur' : 'en'; }
    else if (k === 'hc') { S.hc = !S.hc; }
    else if (k === 'large') { S.large = !S.large; }
    render();
  }
  const onClick = (e) => { const b = e.target.closest('[data-act]'); if (!b || b.disabled || !el.contains(b)) return; e.stopPropagation(); act(b.dataset.act); };
  el.addEventListener('click', onClick);
  render();
  return { S, render, act, destroy() { offBus(); el.removeEventListener('click', onClick); } };
}
export { FUEL };
