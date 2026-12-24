const HOUSES = {
  sklon:  { max: 6, wd: 75000, we: 98000, img: ['sklon', 'sklon2', 'sklon4', 'sklon3'], seed: 3 },
  bor:    { max: 4, wd: 55000, we: 72000, img: ['bor', 'bor1', 'bor2', 'bor3'], seed: 5 },
  aframe: { max: 2, wd: 38000, we: 52000, img: ['aframe', 'aframe2', 'aframe3'], seed: 8 },
};
const EXTRAS = { sauna: 25000, food: 4500, car: 18000 };

const $ = s => document.querySelector(s);
const DAY = 864e5;
// Даты считаем в UTC-днях, чтобы часовой пояс гостя не сдвигал календарь
const now = new Date(), today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY;
const at = d => new Date(d * DAY);
const isWe = d => [5, 6].includes(at(d).getUTCDay());
const money = n => n.toLocaleString('ru-RU').replace(/\s/g, '\u00a0') + '\u00a0₸';

let lang = 'ru';
try { lang = localStorage.getItem('qaragai-lang') || 'ru'; } catch { /* приватный режим */ }
const S = { h: 'sklon', a: null, b: null, g: 2, ex: new Set(), m: 0, warn: '' };
const t = () => T[lang];

// Занятость для примера. На рабочем сайте приходит из таблицы или учётной системы.
const busy = (h, d) => { const w = Math.floor(d / 7), r = (w * 37 + HOUSES[h].seed * 53) % 11, k = d - w * 7; return r < 7 && k >= r && k < r + 2 + (r % 3); };
const free = (a, b) => { for (let d = a; d < b; d++) if (busy(S.h, d)) return false; return true; };
const label = d => `${at(d).getUTCDate()} ${t().gen[at(d).getUTCMonth()]}`;

function bill() {
  if (S.a === null || S.b === null) return null;
  const H = HOUSES[S.h], n = S.b - S.a, L = t(), rows = [];
  let we = 0; for (let d = S.a; d < S.b; d++) we += isWe(d);
  if (n - we) rows.push([`${L.weekday}, ${n - we} × ${money(H.wd)}`, (n - we) * H.wd]);
  if (we) rows.push([`${L.weekend}, ${we} × ${money(H.we)}`, we * H.we]);
  for (const k of S.ex) rows.push([L.ex[k][0], k === 'food' ? EXTRAS.food * S.g * n : EXTRAS[k]]);
  return { n, rows, total: rows.reduce((s, r) => s + r[1], 0) };
}

function month(i) {
  const first = new Date(Date.UTC(now.getFullYear(), now.getMonth() + i, 1)), y = first.getUTCFullYear(), m = first.getUTCMonth();
  const start = first / DAY, len = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), off = (first.getUTCDay() + 6) % 7;
  let h = '<span></span>'.repeat(off);
  for (let d = start; d < start + len; d++) {
    const past = d < today, b = busy(S.h, d);
    // День, с которого дом занят, ещё можно выбрать как день отъезда
    const canEnd = S.a !== null && S.b === null && d > S.a && free(S.a, d);
    const cls = [past ? 'past' : b ? 'busy' : '', d === S.a || d === S.b ? 'end' : S.b !== null && d > S.a && d < S.b ? 'in' : ''].join(' ').trim();
    h += `<button type="button" data-d="${d}" class="${cls}" ${past || (b && !canEnd) ? 'disabled' : ''} aria-label="${label(d)}${b ? ', ' + t().lgBusy : ''}">${d - start + 1}</button>`;
  }
  return `<div class="cal"><h3>${t().months[m]} ${y}</h3><div class="days">${t().wd.map(w => `<i>${w}</i>`).join('')}${h}</div></div>`;
}

function draw() {
  const L = t(), H = HOUSES[S.h], b = bill();
  $('#cals').innerHTML = month(S.m) + month(S.m + 1);
  $('#prev').disabled = S.m === 0; $('#next').disabled = S.m >= 5;
  $('#dates').className = 'dates' + (S.warn ? ' err' : '');
  $('#dates').innerHTML = S.warn || (b ? `${label(S.a)} – ${label(S.b)}<small>${L.houses[S.h][0]}, ${b.n} ${L.nights(b.n)}</small>` : S.a === null ? L.pickStart : `${label(S.a)}<small>${L.pickEnd}</small>`);
  $('#gn').textContent = S.g;
  $('[data-g="-1"]').disabled = S.g <= 1; $('[data-g="1"]').disabled = S.g >= H.max;
  $('#rows').innerHTML = b ? b.rows.map(r => `<div class="r"><span>${r[0]}</span><span>${money(r[1])}</span></div>`).join('') + `<div class="r t"><span>${L.total}</span><span>${money(b.total)}</span></div>` : '';
}

function texts() {
  const L = t();
  document.documentElement.lang = lang; document.title = L.title; $('#lang').textContent = L.other;
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = L[e.dataset.t]; });
  $('#pick').innerHTML = Object.entries(HOUSES).map(([k, h]) => `<label><input type="radio" name="house" value="${k}" ${k === S.h ? 'checked' : ''}><img src="img/${h.img[0]}.webp" alt=""><b>${L.houses[k][0]}</b><small>${L.upto(h.max)}</small><small>${L.from(money(h.wd))}</small></label>`).join('');
  $('#extras').innerHTML = Object.entries(EXTRAS).map(([k, p]) => `<label class="ex"><input type="checkbox" value="${k}" ${S.ex.has(k) ? 'checked' : ''}><span>${L.ex[k][0]}<small>${L.ex[k][1]}</small></span><span>${money(p)}</span></label>`).join('');
  $('#doma').innerHTML = Object.entries(HOUSES).map(([k, h], i) => `<article class="house ${i % 2 ? 'flip' : ''}"><div class="m"><img src="img/${h.img[0]}.webp" alt="${L.houses[k][0]}" ${i ? 'loading="lazy"' : ''}></div>
    <div class="tx"><h2>${L.houses[k][0]}</h2><p>${L.houses[k][1]}</p><p class="sp">${L.houses[k][2]}</p><p class="pr">${L.from(money(h.wd))}</p><a class="btn" href="#bron" data-house="${k}">${L.book}</a></div>
    <div class="th">${h.img.slice(1).map((s, n) => `<button type="button" data-src="${s}" aria-label="${L.houses[k][0]}, ${L.photo.toLowerCase()} ${n + 2}"><img src="img/${s}.webp" loading="lazy" alt=""></button>`).join('')}</div></article>`).join('');
  $('#road').innerHTML = L.road.map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('');
  document.querySelectorAll('.bill em').forEach(e => e.remove());
  draw();
}

// Сразу предлагаем ближайшие свободные выходные, чтобы цена была видна без единого клика
function weekend() {
  S.a = S.b = null; S.warn = ''; S.m = 0;
  for (let d = today + 1; d < today + 90; d++) if (at(d).getUTCDay() === 5 && free(d, d + 2)) {
    S.a = d; S.b = d + 2;
    S.m = (at(d).getUTCFullYear() - now.getFullYear()) * 12 + at(d).getUTCMonth() - now.getMonth();
    break;
  }
}
function house(k) { S.h = k; S.g = Math.min(S.g, HOUSES[k].max); if (S.a === null || S.b === null || !free(S.a, S.b)) weekend(); }

$('#pick').onchange = e => { house(e.target.value); draw(); };
$('#extras').onchange = e => { e.target.checked ? S.ex.add(e.target.value) : S.ex.delete(e.target.value); draw(); };
$('#prev').onclick = () => { S.m--; draw(); };
$('#next').onclick = () => { S.m++; draw(); };
$('#lang').onclick = () => { lang = lang === 'ru' ? 'kk' : 'ru'; try { localStorage.setItem('qaragai-lang', lang); } catch { /* приватный режим */ } S.warn = ''; texts(); };
$('#cals').onclick = e => {
  if (!e.target.dataset.d) return;
  const d = +e.target.dataset.d; S.warn = '';
  if (S.a === null || S.b !== null || d <= S.a) { S.a = d; S.b = null; }
  else if (free(S.a, d)) S.b = d;
  else S.warn = t().crossed;
  draw();
  $(`[data-d="${d}"]`)?.focus();
};
$('#bill').addEventListener('click', e => { const g = +e.target.dataset.g; if (g) { S.g += g; draw(); } });
$('#doma').onclick = e => {
  const b = e.target.closest('[data-src]'), l = e.target.closest('[data-house]');
  if (b) { // меняем местами большое фото и миниатюру
    const big = b.closest('.house').querySelector('.m img'), small = b.querySelector('img'), s = big.getAttribute('src');
    big.src = small.getAttribute('src'); small.src = s;
  }
  if (l) { house(l.dataset.house); $(`#pick [value="${S.h}"]`).checked = true; draw(); }
};
$('#bill').onsubmit = e => {
  e.preventDefault();
  const L = t(), f = e.target.elements, b = bill();
  if (!b) { S.warn = L.errDates; draw(); $('#cals').scrollIntoView({ block: 'center' }); return; }
  const bad = { name: f.name.value.trim() ? '' : L.errName, phone: f.phone.value.replace(/\D/g, '').length === 11 ? '' : L.errPhone };
  let first;
  for (const k in bad) { f[k].parentNode.querySelector('em')?.remove(); f[k].setAttribute('aria-invalid', !!bad[k]); if (bad[k]) { f[k].insertAdjacentHTML('afterend', `<em>${bad[k]}</em>`); first ??= f[k]; } }
  if (first) return first.focus();
  $('#msg').textContent = `${L.msg}: ${L.houses[S.h][0]}\n${label(S.a)} – ${label(S.b)}, ${b.n} ${L.nights(b.n)}\n${L.guestsN(S.g)}\n${f.name.value.trim()}, ${f.phone.value.trim()}\n\n${b.rows.map(r => `${r[0]}: ${money(r[1])}`).join('\n')}\n${L.total}: ${money(b.total)}`;
  $('#dlg').showModal();
};

weekend(); texts();
