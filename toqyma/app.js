const $ = (s, r = document) => r.querySelector(s);
const app = $('#app'), cartEl = $('#cart'), modal = $('#modal');
const money = n => n.toLocaleString('ru-RU').replace(/\s/g, '\u00a0') + '\u00a0₸';
const byId = id => PRODUCTS.find(p => p.id === id);
const FREE = 60000;
const SHIP = { courier: ['Курьер по Алматы, завтра', 1500], post: ['Казпочта, 3–6 дней', 2000], pickup: ['Самовывоз, ул. Панфилова', 0] };
const PAY = { kaspi: 'Счёт в Kaspi', card: 'Карта онлайн', cash: 'Наличными при получении' };
const SIZES = { XS: [80, 84], S: [84, 90], M: [90, 97], L: [97, 104], XL: [104, 112] };

// Корзина и избранное переживают перезагрузку страницы
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('toqyma-' + k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem('toqyma-' + k, JSON.stringify(v)); } catch { /* приватный режим */ } };
let cart = load('cart', []), fav = load('fav', []);
const F = { cat: '', size: '', sort: '', q: '' };

const count = () => cart.reduce((n, i) => n + i.n, 0);
const subtotal = () => cart.reduce((n, i) => n + i.n * byId(i.id).price, 0);
function badges() { $('#cartN').textContent = count() || ''; $('#favN').textContent = fav.length || ''; }

const img = (p, i, attr = '') => `<img src="img/${p.img[i]}.webp" alt="${i ? '' : p.t}" ${p.pos ? `style="object-position:${p.pos[i]}"` : ''} ${attr}>`;
const price = p => `<span class="price ${p.old ? 'sale' : ''}">${p.old ? `<s>${money(p.old)}</s>` : ''}${money(p.price)}</span>`;
const card = (p, mod = '') => {
  const last = Object.values(p.sizes).reduce((a, b) => a + b, 0) <= 4;
  return `<article class="card ${mod}">
    <a class="ph" href="#/p/${p.id}">${img(p, 0, 'loading="lazy"')}${img(p, 1, 'loading="lazy"')}</a>
    <button class="fav" data-fav="${p.id}" aria-pressed="${fav.includes(p.id)}" aria-label="В избранное: ${p.t}"><svg viewBox="0 0 24 24"><path d="M12 20S3.5 15 3.5 8.9A4.6 4.6 0 0 1 12 6.5a4.6 4.6 0 0 1 8.5 2.4C20.5 15 12 20 12 20Z"/></svg></button>
    <a class="cap" href="#/p/${p.id}"><span>${p.t}</span>${price(p)}</a>${last ? '<p class="left">Осталось мало</p>' : ''}</article>`;
};

function listing(group) {
  let l = PRODUCTS.filter(p => (group === 'women' || group === 'men' ? p.g === group : group === 'sale' ? p.old : group === 'fav' ? fav.includes(p.id) : true)
    && (!F.cat || p.cat === F.cat) && (!F.size || p.sizes[F.size] > 0)
    && (!F.q || (p.t + ' ' + CATS[p.cat] + ' ' + p.made).toLowerCase().includes(F.q.toLowerCase())));
  if (F.sort) l = [...l].sort((a, b) => F.sort === 'up' ? a.price - b.price : b.price - a.price);
  return l;
}
function drawGrid(group) {
  const l = listing(group), plain = !F.cat && !F.size && !F.sort && !F.q && !group;
  $('#grid').innerHTML = l.length ? `<div class="grid">${l.map((p, i) => card(p, plain ? ({ 0: 'big', 7: 'big', 11: 'wide' }[i] || '') : '')).join('')}</div>`
    : `<div class="empty"><h2>${group === 'fav' && !fav.length ? 'Здесь пока пусто' : 'Ничего не подошло'}</h2><p>${group === 'fav' && !fav.length ? 'Нажмите на сердечко у вещи, и она появится здесь.' : 'Уберите размер или категорию, чтобы увидеть больше вещей.'}</p><button class="txt" data-reset>Сбросить фильтры</button></div>`;
  document.querySelectorAll('[data-cat]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cat === F.cat));
}
function catalog(group) {
  const title = { women: 'Женское', men: 'Мужское', sale: 'Скидки', fav: 'Избранное' }[group] || 'Все вещи';
  const cats = [...new Set(PRODUCTS.filter(p => !['women', 'men'].includes(group) || p.g === group).map(p => p.cat))];
  app.innerHTML = (group ? '' : `<section class="hero"><img src="img/hero.webp" width="2200" height="1467" alt="Девушка в синем платье-рубашке сидит на стуле" fetchpriority="high"><div>
      <h1>Двенадцать вещей на всю зиму</h1><p>Каждая сочетается минимум с тремя другими. На странице вещи показываем, с чем её носить.</p><a class="btn" href="#/katalog/women">Смотреть женское</a></div></section>`)
    + `<div class="bar"><h2>${title}</h2>
      <input type="search" id="q" placeholder="Найти вещь" aria-label="Поиск" value="${F.q.replace(/"/g, '&quot;')}">
      <select id="size" aria-label="Размер"><option value="">Любой размер</option>${Object.keys(SIZES).map(s => `<option ${F.size === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <select id="sort" aria-label="Порядок"><option value="">Сначала новые</option><option value="up" ${F.sort === 'up' ? 'selected' : ''}>Сначала дешевле</option><option value="down" ${F.sort === 'down' ? 'selected' : ''}>Сначала дороже</option></select></div>
    <div class="cats"><button data-cat="">Всё</button>${cats.map(c => `<button data-cat="${c}">${CATS[c]}</button>`).join('')}</div><div id="grid"></div>`;
  drawGrid(group);
  $('#q').oninput = e => { F.q = e.target.value.trim(); drawGrid(group); };
  $('#size').onchange = e => { F.size = e.target.value; drawGrid(group); };
  $('#sort').onchange = e => { F.sort = e.target.value; drawGrid(group); };
}

function product(p) {
  let size = '';
  const wide = [7760012, 7760032, 7760033, 7760243, 7760235, 7760242, 7760237, 7764016, 7764011, 7752454, 7762477];
  const tall = p.img.filter(i => !wide.includes(i)), land = p.img.filter(i => wide.includes(i));
  if (tall.length % 2) land.unshift(...tall.splice(tall.length - 1)); // без дырок в сетке
  app.innerHTML = `<div class="product"><div class="gal">${[...tall, ...land].map((i, n) => `<img src="img/${i}.webp" alt="${p.t}, фото ${n + 1}" class="${n >= tall.length ? 'w' : ''}" ${n >= tall.length && !wide.includes(i) ? 'style="aspect-ratio:3/4"' : ''}>`).join('')}</div>
    <div class="info"><a class="back" href="#/katalog/${p.g}">← ${p.g === 'men' ? 'Мужское' : 'Женское'}</a><h1>${p.t}</h1>${price(p)}<p>${p.about}</p>
      <div class="row"><span>Размер</span><button class="txt" id="fit">Подобрать размер</button></div>
      <div class="sizes">${Object.entries(p.sizes).map(([s, n]) => `<button data-size="${s}" aria-pressed="false" ${n ? '' : 'disabled aria-label="' + s + ', нет в наличии"'}>${s}</button>`).join('')}</div>
      <p class="hint" id="hint" aria-live="polite"></p>
      <button class="btn full" id="add">Добавить в корзину</button>
      <dl><dt>Состав и уход</dt><dd>${p.made}</dd><dt>Доставка</dt><dd>По Алматы завтра, 1 500 ₸. От ${money(FREE)} бесплатно.</dd><dt>Возврат</dt><dd>14 дней, если сохранились бирки.</dd></dl></div></div>
    <section class="with"><h2>С чем носить</h2><div class="grid">${p.with.map(i => card(byId(i))).join('')}</div></section>`;
  const pick = s => {
    size = s;
    document.querySelectorAll('[data-size]').forEach(b => b.setAttribute('aria-pressed', b.dataset.size === s));
    const n = p.sizes[s];
    $('#hint').className = 'hint';
    $('#hint').textContent = n === 1 ? 'Последняя вещь этого размера' : n < 3 ? `Осталось ${n} шт.` : 'Есть в наличии';
  };
  document.querySelectorAll('[data-size]').forEach(b => b.onclick = () => pick(b.dataset.size));
  $('#add').onclick = () => {
    if (!size) { $('#hint').className = 'hint err'; $('#hint').textContent = 'Сначала выберите размер'; return; }
    const it = cart.find(i => i.id === p.id && i.s === size);
    if (it) it.n = Math.min(it.n + 1, p.sizes[size]); else cart.push({ id: p.id, s: size, n: 1 });
    save('cart', cart); drawCart(); cartEl.showModal();
  };
  $('#fit').onclick = () => fit(p, pick);
}

function fit(p, pick) {
  modal.innerHTML = `<h2>Подобрать размер</h2><p>Измерьте обхват груди по самой широкой точке.</p>
    <label class="f">Обхват груди, см<input type="number" id="bust" min="70" max="130" inputmode="numeric" placeholder="Например, 92"></label>
    <p id="adv" aria-live="polite"></p>
    <table><tr><th>Размер</th><th>Обхват груди</th><th>В наличии</th></tr>${Object.keys(p.sizes).map(s => `<tr data-r="${s}"><td>${s}</td><td>${SIZES[s].join('–')} см</td><td>${p.sizes[s] ? 'Да' : 'Нет'}</td></tr>`).join('')}</table>
    <button class="btn full" data-close>Закрыть</button>`;
  $('#bust').oninput = e => {
    const v = +e.target.value, s = Object.keys(SIZES).find(k => v >= SIZES[k][0] && v < SIZES[k][1]);
    const ok = s && p.sizes[s] > 0;
    modal.querySelectorAll('[data-r]').forEach(r => r.classList.toggle('on', r.dataset.r === s));
    $('#adv').textContent = v < 70 ? '' : ok ? `Ваш размер ${s}. Мы его уже выбрали.` : s && s in p.sizes ? `Ваш размер ${s}, но он закончился.` : 'В этой модели нет вашего размера.';
    if (ok) pick(s);
  };
  modal.showModal();
}

const line = (i, k, edit) => { const p = byId(i.id); return `<div class="item">${img(p, 0)}<div>${p.t}<small>Размер ${i.s}${edit ? '' : `, ${i.n} шт.`}</small>${edit ? `<div class="qty"><button data-q="-1" data-k="${k}" aria-label="Меньше">−</button><span>${i.n}</span><button data-q="1" data-k="${k}" aria-label="Больше">+</button></div>` : ''}</div><span>${money(p.price * i.n)}</span></div>`; };
function drawCart() {
  badges();
  const s = subtotal(), rest = FREE - s;
  cartEl.innerHTML = `<div class="dh"><h2>Корзина</h2><button data-close class="txt">Закрыть</button></div>` + (cart.length
    ? `<div class="items">${cart.map((i, k) => line(i, k, true)).join('')}</div>
      <div class="ft"><p class="ship">${rest > 0 ? `До бесплатной доставки ${money(rest)}` : 'Доставка бесплатно'}<i><b style="width:${Math.min(100, s / FREE * 100)}%"></b></i></p>
      <div class="row"><span>Итого</span><span>${money(s)}</span></div><a class="btn full" href="#/zakaz" data-close>Оформить заказ</a></div>`
    : `<div class="empty"><h2>Корзина пуста</h2><p>Добавьте вещь, и она останется здесь, даже если закрыть сайт.</p><button class="btn" data-close>Вернуться к вещам</button></div>`);
}

function checkout() {
  if (!cart.length) { location.hash = '#/'; return; }
  let ship = 'courier';
  app.innerHTML = `<form class="checkout" novalidate><div><h1>Оформление</h1>
      <fieldset><legend>Кому</legend><label class="f">Имя<input name="name" autocomplete="name"></label><label class="f">Телефон<input name="phone" type="tel" autocomplete="tel" placeholder="+7 700 000 00 00"></label></fieldset>
      <fieldset><legend>Доставка</legend>${Object.entries(SHIP).map(([k, [t, c]]) => `<label class="opt"><input type="radio" name="ship" value="${k}" ${k === ship ? 'checked' : ''}>${t}<span>${c && subtotal() < FREE ? money(c) : 'Бесплатно'}</span></label>`).join('')}
        <label class="f" id="addr" style="margin-top:14px">Адрес<input name="addr" autocomplete="street-address" placeholder="Улица, дом, квартира"></label></fieldset>
      <fieldset><legend>Оплата</legend>${Object.entries(PAY).map(([k, t], i) => `<label class="opt"><input type="radio" name="pay" value="${k}" ${i ? '' : 'checked'}>${t}</label>`).join('')}</fieldset></div>
    <aside class="sum">${cart.map((i, k) => line(i, k)).join('')}<div id="tot"></div><button class="btn full">Подтвердить заказ</button></aside></form>`;
  const f = $('.checkout'), cost = () => subtotal() >= FREE ? 0 : SHIP[ship][1];
  const tot = () => { $('#tot').innerHTML = `<div class="row"><span>Доставка</span><span>${cost() ? money(cost()) : 'Бесплатно'}</span></div><div class="row tot"><span>Итого</span><span>${money(subtotal() + cost())}</span></div>`; $('#addr').hidden = ship === 'pickup'; };
  tot();
  f.onchange = e => { if (e.target.name === 'ship') { ship = e.target.value; tot(); } };
  f.onsubmit = e => {
    e.preventDefault();
    const v = k => f.elements[k].value.trim();
    const bad = { name: v('name') ? '' : 'Напишите имя получателя', phone: v('phone').replace(/\D/g, '').length === 11 ? '' : 'Нужен номер из 11 цифр, например +7 701 123 45 67', addr: ship === 'pickup' || v('addr') ? '' : 'Укажите адрес, чтобы курьер доехал' };
    let first;
    for (const k in bad) { const el = f.elements[k]; el.parentNode.querySelector('em')?.remove(); el.setAttribute('aria-invalid', !!bad[k]); if (bad[k]) { el.insertAdjacentHTML('afterend', `<em>${bad[k]}</em>`); first ??= el; } }
    if (first) return first.focus();
    modal.innerHTML = '<h2>Заказ оформлен</h2><p>На рабочем сайте такое сообщение сразу придёт владельцу магазина в WhatsApp или Telegram. Здесь пример, поэтому оно никуда не отправлено.</p><pre></pre><button class="btn full" data-close>Вернуться в магазин</button>';
    $('pre', modal).textContent = `Новый заказ\n${v('name')}, ${v('phone')}\n\n${cart.map(i => `${byId(i.id).t}, ${i.s}, ${i.n} шт.: ${money(byId(i.id).price * i.n)}`).join('\n')}\n\n${SHIP[ship][0]}${ship === 'pickup' ? '' : `\n${v('addr')}`}\n${PAY[f.elements.pay.value]}\nИтого ${money(subtotal() + cost())}`;
    cart = []; save('cart', cart); drawCart();
    modal.showModal();
    modal.addEventListener('close', () => { location.hash = '#/'; }, { once: true });
  };
}

function route() {
  const [, a, b] = location.hash.split('/');
  if (cartEl.open) cartEl.close();
  const p = a === 'p' && byId(b);
  if (p) product(p); else if (a === 'zakaz') checkout(); else { Object.assign(F, { cat: '', size: '', sort: '', q: '' }); catalog(a === 'katalog' ? b : ''); }
  document.title = (p ? p.t + ', ' : '') + 'TOQYMA';
  scrollTo(0, 0);
}
addEventListener('hashchange', () => { route(); app.focus({ preventScroll: true }); });

document.addEventListener('click', e => {
  const t = e.target.closest('button,a,dialog');
  if (!t) return;
  if (t === e.target && t.tagName === 'DIALOG') return t.close();
  if (t.id === 'openCart') { drawCart(); cartEl.showModal(); }
  if ('close' in t.dataset) t.closest('dialog').close();
  if (t.dataset.fav) {
    const id = t.dataset.fav; fav = fav.includes(id) ? fav.filter(x => x !== id) : [...fav, id];
    save('fav', fav); badges(); t.setAttribute('aria-pressed', fav.includes(id));
    if (location.hash.endsWith('/fav')) drawGrid('fav');
  }
  const group = location.hash.split('/')[2] || '';
  if (t.dataset.cat !== undefined) { F.cat = t.dataset.cat; drawGrid(group); }
  if ('reset' in t.dataset) { Object.assign(F, { cat: '', size: '', sort: '', q: '' }); catalog(group); }
  if (t.dataset.q) {
    const i = cart[t.dataset.k], max = byId(i.id).sizes[i.s]; i.n = Math.min(max, i.n + +t.dataset.q);
    if (i.n < 1) cart.splice(t.dataset.k, 1);
    save('cart', cart); drawCart();
  }
});

cart = cart.filter(i => byId(i.id)); badges(); route();
