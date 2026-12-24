// Цены в тенге за погонный метр, если не указано другое.
const OPT = {
  layout: {
    line:   { t: 'Прямая',     walls: { a: 'Стена' } },
    corner: { t: 'Угловая',    walls: { a: 'Стена А', b: 'Стена Б' } },
    u:      { t: 'Буквой П',   walls: { a: 'Стена А', b: 'Стена Б', c: 'Стена В' } },
    island: { t: 'С островом', walls: { a: 'Стена', i: 'Остров' } },
  },
  front: {
    ldsp:  { t: 'ЛДСП',         price: 145000, css: '#cdb491' },
    film:  { t: 'МДФ в плёнке', price: 175000, css: '#dcd8cf' },
    enamel:{ t: 'МДФ в эмали',  price: 230000, css: '#64786f' },
    veneer:{ t: 'Шпон',         price: 290000, css: '#80573a' },
  },
  top: {
    ldsp:    { t: 'ЛДСП 38 мм',     price: 28000 },
    acrylic: { t: 'Акрил',          price: 95000 },
    quartz:  { t: 'Кварц',          price: 135000 },
  },
  upper: {
    std:  { t: 'До 2,2 м',     k: 0 },
    high: { t: 'До потолка',   k: 0.18 },
    none: { t: 'Без верхних',  k: -0.32 },
  },
};
const TECH = {
  oven:   ['Духовой шкаф', 25000],
  dish:   ['Посудомоечная машина', 30000],
  fridge: ['Холодильник', 45000],
  hood:   ['Вытяжка', 18000],
};
const LIMIT = { a: [180, 480], b: [150, 420], c: [150, 420], i: [120, 280] };
const DEPTH = 60;

const S = { layout: 'corner', a: 300, b: 240, c: 240, i: 180, front: 'enamel', top: 'quartz', upper: 'std', tech: new Set(['oven', 'dish']) };

const WORKS = [
  { img: 'grafit', alt: 'Серые матовые фасады и медный фартук', t: 'Графит и медь', d: 'Прямая, 3,2 м. МДФ в эмали, до потолка', s: { layout: 'line', a: 320, front: 'enamel', top: 'quartz', upper: 'high' } },
  { img: 'bezh', alt: 'Бежевая угловая кухня', t: 'Угловая в бежевом', d: 'Угловая, 3,6 × 2,4 м. МДФ в плёнке, кварц', s: { layout: 'corner', a: 360, b: 240, front: 'film', top: 'quartz', upper: 'std' } },
  { img: 'orekh', alt: 'Белые фасады и колонна под дерево с двумя духовками', t: 'Белая с колонной', d: 'Прямая, 3 м. ЛДСП, акриловая столешница', s: { layout: 'line', a: 300, front: 'ldsp', top: 'acrylic', upper: 'std' } },
  { img: 'dub', alt: 'Светлая деревянная кухня с белым островом', t: 'Дуб с островом', d: 'Остров 2 м, стена 4,2 м. Шпон, кварц', s: { layout: 'island', a: 420, i: 200, front: 'veneer', top: 'quartz', upper: 'high' } },
  { img: 'belaya', alt: 'Белая кухня буквой П', t: 'Белая буквой П', d: '2,4 × 3 × 2,1 м. МДФ в плёнке, акрил', s: { layout: 'u', a: 300, b: 240, c: 210, front: 'film', top: 'acrylic', upper: 'std' } },
  { img: 'mramor', alt: 'Кухня с большим островом из светлого камня', t: 'Каменный остров', d: 'Остров 2,6 м, стена 4,8 м. Эмаль, кварц', s: { layout: 'island', a: 480, i: 260, front: 'enamel', top: 'quartz', upper: 'high' } },
];

const $ = s => document.querySelector(s);
const money = n => (Math.round(n / 1000) * 1000).toLocaleString('ru-RU').replace(/\s/g, '\u00a0') + '\u00a0₸';
const metres = cm => (cm / 100).toLocaleString('ru-RU', { maximumFractionDigits: 1 }) + '\u00a0м';

function estimate() {
  const wall = { line: S.a, corner: S.a + S.b - DEPTH, u: S.a + S.b + S.c - DEPTH * 2, island: S.a }[S.layout] / 100;
  const isl = S.layout === 'island' ? S.i / 100 : 0;
  const f = OPT.front[S.front], t = OPT.top[S.top], u = OPT.upper[S.upper];
  const rows = [['Шкафы и фасады', `${f.t}, ${metres(wall * 100)}`, wall * f.price * (1 + u.k)]];
  // Остров глубже обычной тумбы, но без верхних шкафов
  if (isl) rows.push(['Остров', metres(S.i), isl * f.price * 0.95]);
  rows.push(['Столешница', t.t, (wall + isl * 1.5) * t.price]);
  const tech = [...S.tech].reduce((n, k) => n + TECH[k][1], 0);
  if (tech) rows.push(['Встройка техники', [...S.tech].map(k => TECH[k][0].toLowerCase()).join(', '), tech]);
  const sum = rows.reduce((n, r) => n + r[2], 0);
  rows.push(['Доставка и монтаж', '8% от суммы', sum * 0.08]);
  rows.forEach(r => r[2] = Math.round(r[2] / 1000) * 1000);
  return { rows, total: rows.reduce((n, r) => n + r[2], 0) };
}

// План сверху в сантиметрах: 1 единица SVG = 1 см
function plan() {
  const { layout, a, b, c, i } = S;
  const h = { line: 190, corner: Math.max(b, 190), u: Math.max(b, c, 190), island: 250 }[layout];
  const col = OPT.front[S.front].css, out = [];
  const box = (x, y, w, d) => `<rect x="${x}" y="${y}" width="${w}" height="${d}" fill="${col}" stroke="#1c2321" stroke-width="1.6"/>`;
  const run = (x, y, len, vert) => {
    out.push(vert ? box(x, y, DEPTH, len) : box(x, y, len, DEPTH));
    for (let p = 60; p < len - 14; p += 60) out.push(vert
      ? `<path d="M${x} ${y + p}h${DEPTH}" stroke="#1c2321" stroke-width=".9"/>`
      : `<path d="M${x + p} ${y}v${DEPTH}" stroke="#1c2321" stroke-width=".9"/>`);
  };
  const dim = (x1, y1, x2, y2, t) => {
    const v = x1 === x2, mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    out.push(`<path d="M${x1} ${y1}L${x2} ${y2}M${x1 - 5} ${y1 + 5}l10 -10M${x2 - 5} ${y2 + 5}l10 -10" stroke="#a9552d" stroke-width="1.4"/>
      <text x="${mx}" y="${my - 8}" ${v ? `transform="rotate(-90 ${mx} ${my})"` : ''}>${t}</text>`);
  };
  out.push(`<path d="M-8 ${h}V-8H${a + 8}V${h}" fill="none" stroke="#1c2321" stroke-width="10"/>`);
  run(0, 0, a);
  if (layout === 'corner' || layout === 'u') run(0, DEPTH, b - DEPTH, true);
  if (layout === 'u') run(a - DEPTH, DEPTH, c - DEPTH, true);
  if (layout === 'island') { const x = (a - i) / 2; out.push(box(x, 160, i, 90)); dim(x, 274, x + i, 274, ''); out.push(`<text x="${a / 2}" y="294">${metres(i)}</text>`); }
  // Мойка на стене А, варочная панель правее неё
  const sx = Math.max(layout === 'line' || layout === 'island' ? 30 : 75, a * 0.3 - 25), hx = Math.min(a * 0.68 - 28, a - (layout === 'u' ? 122 : 62));
  out.push(`<rect x="${sx}" y="12" width="48" height="36" rx="5" fill="#fff" stroke="#1c2321" stroke-width="1.4"/><circle cx="${sx + 24}" cy="30" r="3" fill="#1c2321"/>`);
  if (hx > sx + 50) out.push(`<rect x="${hx}" y="6" width="56" height="48" fill="#1c2321"/>` + [[16, 14], [40, 14], [16, 34], [40, 34]].map(([x, y]) => `<circle cx="${hx + x}" cy="${6 + y}" r="7" fill="none" stroke="#fff" stroke-width="1.3"/>`).join(''));
  dim(0, -30, a, -30, metres(a));
  if (layout === 'corner' || layout === 'u') dim(-30, 0, -30, b, metres(b));
  if (layout === 'u') { const x = a + 46; dim(x, 0, x, c, metres(c)); }
  const el = $('#plan');
  el.setAttribute('viewBox', `-62 -62 ${a + 124} ${h + (layout === 'island' ? 116 : 78)}`);
  el.innerHTML = out.join('');
}

function summary() {
  const L = OPT.layout[S.layout];
  return `${L.t}: ${Object.keys(L.walls).map(k => metres(S[k])).join(' × ')}. ${OPT.front[S.front].t}, столешница: ${OPT.top[S.top].t[0] === 'Л' ? OPT.top[S.top].t : OPT.top[S.top].t.toLowerCase()}. Предварительно ${money(estimate().total)}.`;
}

function render() {
  const e = estimate();
  $('#smeta tbody').innerHTML = e.rows.map(r => `<tr><td>${r[0]}<small>${r[1]}</small></td><td>${money(r[2])}</td></tr>`).join('');
  $('#total').textContent = money(e.total);
  $('#bar b').textContent = money(e.total);
  $('#mini').textContent = summary();
  plan();
}

function sizes() {
  const w = OPT.layout[S.layout].walls;
  $('#sizes').innerHTML = '<legend>Размеры по стенам</legend>' + Object.keys(w).map(k =>
    `<label class="size"><span>${w[k]}</span><input type="range" name="${k}" min="${LIMIT[k][0]}" max="${LIMIT[k][1]}" step="10" value="${S[k]}"><output>${metres(S[k])}</output></label>`).join('');
}

function controls() {
  document.querySelectorAll('[data-name]').forEach(box => {
    const n = box.dataset.name;
    box.innerHTML = Object.entries(OPT[n]).map(([k, o]) => n === 'front'
      ? `<label><input type="radio" name="front" value="${k}" ${S.front === k ? 'checked' : ''}><span style="background:${o.css}"></span>${o.t}<small>${money(o.price)}/м</small></label>`
      : `<label><input type="radio" name="${n}" value="${k}" ${S[n] === k ? 'checked' : ''}><span>${o.t}</span></label>`).join('');
  });
  $('#tech').innerHTML = Object.entries(TECH).map(([k, [t, p]]) =>
    `<label><input type="checkbox" name="tech" value="${k}" ${S.tech.has(k) ? 'checked' : ''}>${t}<small>${money(p)}</small></label>`).join('');
  sizes();
}

$('#calc').addEventListener('input', ({ target: t }) => {
  if (t.name === 'tech') t.checked ? S.tech.add(t.value) : S.tech.delete(t.value);
  else if (t.type === 'range') { S[t.name] = +t.value; t.nextElementSibling.textContent = metres(+t.value); }
  else { S[t.name] = t.value; if (t.name === 'layout') sizes(); }
  render();
});
$('#calc').addEventListener('submit', e => e.preventDefault());

$('#works').innerHTML = WORKS.map((w, i) => `<article class="work"><img src="img/${w.img}.webp" loading="lazy" alt="${w.alt}"><h3>${w.t}</h3><p>${w.d}</p><button type="button" data-i="${i}">Взять за основу</button></article>`).join('');
$('#works').addEventListener('click', e => {
  const i = e.target.dataset.i;
  if (i === undefined) return;
  Object.assign(S, WORKS[i].s);
  controls(); render();
  $('#raschet').scrollIntoView();
});

$('#lead').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target;
  const bad = { name: f.elements.name.value.trim() ? '' : 'Напишите, как к вам обращаться', phone: f.phone.value.replace(/\D/g, '').length === 11 ? '' : 'Нужен номер из 11 цифр, например +7 701 123 45 67' };
  let first;
  for (const k in bad) {
    const el = f.elements[k];
    el.parentNode.querySelector('em')?.remove();
    el.setAttribute('aria-invalid', !!bad[k]);
    if (bad[k]) { el.insertAdjacentHTML('afterend', `<em>${bad[k]}</em>`); first ??= el; }
  }
  if (first) return first.focus();
  const place = f.place.value.trim();
  $('#msg').textContent = `Новая заявка на замер\n${f.elements.name.value.trim()}, ${f.phone.value.trim()}${place ? '\n' + place : ''}\n\n${summary()}`;
  $('#sent').showModal();
});

// На телефоне итог виден, пока человек меняет параметры
new IntersectionObserver(([x]) => { $('#bar').hidden = !x.isIntersecting; }, { rootMargin: '-40% 0px -40% 0px' }).observe($('#calc'));

controls();
render();
