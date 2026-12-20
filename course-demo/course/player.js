// Плеер курса: рисует слайды из window.COURSE, ведёт прогресс и отдаёт результат в LMS через window.SCORM.
{
  const C = window.COURSE;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Мини-разметка: **жирный**, *курсив*, строки с "- " — список, пустая строка — новый абзац
  const md = s => String(s ?? "").split(/\n{2,}/).map(block => {
    const lines = block.split("\n");
    const inline = t => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\*(.+?)\*/g, "<i>$1</i>");
    if (lines.every(l => /^\s*[-•]\s+/.test(l))) return "<ul>" + lines.map(l => "<li>" + inline(l.replace(/^\s*[-•]\s+/, "")) + "</li>").join("") + "</ul>";
    return "<p>" + lines.map(inline).join("<br>") + "</p>";
  }).join("");
  // Перемешивание, одинаковое при каждом открытии слайда
  const shuffle = (arr, seed) => {
    const a = arr.map((v, i) => [v, i]); let x = seed * 9301 + 49297;
    for (let i = a.length - 1; i > 0; i--) { x = (x * 9301 + 49297) % 233280; const j = Math.floor(x / 233280 * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    if (a.length > 1 && a.every((p, k) => p[1] === k)) a.push(a.shift());
    return a;
  };

  const slides = C.slides.slice();
  const hasQuiz = !!(C.quiz && C.quiz.questions && C.quiz.questions.length);
  if (hasQuiz) slides.push({ type: "quiz", title: C.quiz.title || "Итоговый тест", feature: C.quiz.feature });
  if (C.certificate) slides.push({ type: "certificate", title: "Сертификат", feature: C.certificate.feature });

  let st = { seen: [], open: {}, done: {}, media: {}, quiz: null, name: "" };
  let cur = 0;
  const opened = i => st.open[i] || (st.open[i] = []);

  const canNext = i => {
    const s = slides[i];
    if ((s.requireWatch && s.video) || (s.requireAudio && s.audio)) if (!st.media[i]) return false;
    switch (s.type) {
      case "cards": return opened(i).length >= s.cards.length;
      case "hotspot": return opened(i).length >= s.spots.length;
      case "check": case "sort": case "order": case "scenario": case "process": return !!st.done[i];
      case "quiz": return !!(st.quiz && st.quiz.passed);
      default: return true;
    }
  };
  // До какого слайда можно дойти: всё пройденное подряд + следующий
  const reachable = () => { let k = 0; while (k < slides.length - 1 && canNext(k) && st.seen.includes(k)) k++; return k; };
  const hint = (ok, wait) => `<p class="hint" id="hint">${ok ? "Готово, можно продолжать." : esc(wait)}</p>`;

  const R = {
    title: s => `<div class="s-title">${s.image ? `<img class="hero" src="${esc(s.image)}" alt="">` : ""}<h1>${esc(s.title)}</h1>${s.subtitle ? `<p class="sub">${esc(s.subtitle)}</p>` : ""}${s.meta ? `<div class="meta">${s.meta.map(m => `<span>${esc(m)}</span>`).join("")}</div>` : ""}</div>`,
    text: s => `<h2>${esc(s.title)}</h2><div class="${s.image ? "split" : ""}"><div class="txt">${md(s.text)}</div>${s.image ? `<img src="${esc(s.image)}" alt="${esc(s.imageAlt || "")}">` : ""}</div>`,
    image: s => `<h2>${esc(s.title)}</h2><figure><img src="${esc(s.image)}" alt="${esc(s.imageAlt || s.caption || "")}">${s.caption ? `<figcaption>${esc(s.caption)}</figcaption>` : ""}</figure>`,
    video: (s, i) => `<h2>${esc(s.title)}</h2><video id="vid" controls playsinline ${s.poster ? `poster="${esc(s.poster)}"` : ""} src="${esc(s.video)}">${s.captions ? `<track kind="captions" srclang="ru" label="Русский" src="${esc(s.captions)}" default>` : ""}</video>${s.text ? `<div class="txt">${md(s.text)}</div>` : ""}${s.requireWatch ? hint(st.media[i], "Досмотрите видео, чтобы продолжить.") : ""}`,
    cards: (s, i) => `<h2>${esc(s.title)}</h2>${s.intro ? `<div class="txt">${md(s.intro)}</div>` : ""}<div class="cards">${s.cards.map((c, j) => { const o = opened(i).includes(j); return `<button class="card${o ? " open" : ""}" data-j="${j}" aria-expanded="${o}">${c.icon ? `<i class="ico">${esc(c.icon)}</i>` : ""}<b>${esc(c.title)}</b><span>${md(c.text)}</span></button>`; }).join("")}</div>${hint(canNext(i), "Откройте все карточки, чтобы продолжить.")}`,
    hotspot: (s, i) => `<h2>${esc(s.title)}</h2>${s.intro ? `<div class="txt">${md(s.intro)}</div>` : ""}<div class="hs"><img src="${esc(s.image)}" alt="${esc(s.imageAlt || "")}">${s.spots.map((p, j) => `<button class="spot${opened(i).includes(j) ? " seen" : ""}" style="left:${+p.x}%;top:${+p.y}%" data-j="${j}" aria-label="${esc(p.title)}">${j + 1}</button>`).join("")}</div><div class="hs-info" id="hsInfo">${opened(i).length ? "" : "Нажмите на точку на картинке."}</div><p class="hint" id="hint">Найдено ${opened(i).length} из ${s.spots.length}</p>`,
    sort: (s, i) => {
      const items = shuffle(s.items, i + 7);
      return `<h2>${esc(s.title)}</h2>${s.intro ? `<div class="txt">${md(s.intro)}</div>` : ""}<p class="muted">Перетащите карточки в нужную колонку. На телефоне: нажмите карточку, потом колонку.</p>
      <div class="pool" data-cat="-1">${items.map(([it, k]) => `<div class="chip" draggable="true" tabindex="0" data-k="${k}">${esc(it.text)}</div>`).join("")}</div>
      <div class="bins">${s.categories.map((c, ci) => `<div class="bin" data-cat="${ci}"><b>${esc(c)}</b></div>`).join("")}</div>
      <button class="primary" id="sortBtn">Проверить</button><div id="sortRes"></div>`;
    },
    order: (s, i) => {
      const steps = st.done[i] ? s.steps.map((t, k) => [t, k]) : shuffle(s.steps, i + 3);
      return `<h2>${esc(s.title)}</h2>${s.intro ? `<div class="txt">${md(s.intro)}</div>` : ""}<p class="muted">Расставьте шаги по порядку: перетащите или используйте стрелки.</p>
      <ol class="order" id="orderList">${steps.map(([t, k]) => `<li draggable="true" data-k="${k}"><span>${esc(t)}</span><button class="mv" data-d="-1" aria-label="Выше">↑</button><button class="mv" data-d="1" aria-label="Ниже">↓</button></li>`).join("")}</ol>
      <button class="primary" id="orderBtn">Проверить</button><div id="orderRes">${st.done[i] ? `<div class="result ok">Верный порядок ✅</div>` : ""}</div>`;
    },
    scenario: (s, i) => `<h2>${esc(s.title)}</h2><div class="${s.image ? "split" : ""}"><div class="txt situation">${md(s.situation)}</div>${s.image ? `<img src="${esc(s.image)}" alt="">` : ""}</div><p class="ask"><b>${esc(s.question || "Как вы поступите?")}</b></p><div class="choices">${s.choices.map((c, j) => `<button class="choice" data-j="${j}">${esc(c.text)}</button>`).join("")}</div><div id="scRes"></div>`,
    process: (s, i) => {
      const k = Math.min(st.open[i] ? st.open[i].length : 1, s.steps.length) || 1;
      return `<h2>${esc(s.title)}</h2>${s.intro ? `<div class="txt">${md(s.intro)}</div>` : ""}<div class="proc">${s.steps.map((p, j) => `<div class="pstep${j < k ? " on" : ""}${j === k - 1 ? " cur" : ""}"><i>${j + 1}</i><div><b>${esc(p.title)}</b>${j < k ? `<div class="ptxt">${md(p.text)}</div>` : ""}</div></div>`).join("")}</div>${k < s.steps.length ? `<button class="primary" id="procBtn">Следующий шаг (${k + 1} из ${s.steps.length})</button>` : hint(true, "")}`;
    },
    check: (s, i) => `<h2>${esc(s.title || "Проверьте себя")}</h2><div class="q"><b>${esc(s.question)}</b>${s.options.map((o, j) => `<label><input type="radio" name="chk" value="${j}"> ${esc(o)}</label>`).join("")}</div><button class="primary" id="chkBtn">Ответить</button><div id="chkRes"></div>`,
    summary: s => `<h2>${esc(s.title)}</h2><ul class="points">${(s.points || []).map(p => `<li>${esc(p)}</li>`).join("")}</ul>${s.text ? `<div class="txt">${md(s.text)}</div>` : ""}`,
    quiz: () => {
      const Q = C.quiz;
      if (st.quiz && st.quiz.passed) return `<h2>${esc(Q.title || "Итоговый тест")}</h2><div class="result ok">Тест сдан: ${st.quiz.score}%. ${C.certificate ? "Перейдите к сертификату →" : "Курс завершён ✅"}</div>`;
      return `<h2>${esc(Q.title || "Итоговый тест")}</h2><p class="muted">Для зачёта нужно ${Q.passScore ?? 70}% правильных ответов.${st.quiz ? ` Попытка ${st.quiz.tries + 1}.` : ""}</p>` +
        Q.questions.map((q, i) => {
          const multi = Array.isArray(q.correct);
          return `<fieldset class="q" id="q${i}"><legend><b>${i + 1}. ${esc(q.question)}</b>${multi ? ` <span class="muted">(несколько ответов)</span>` : ""}</legend>${q.options.map((o, j) => `<label><input type="${multi ? "checkbox" : "radio"}" name="q${i}" value="${j}"> ${esc(o)}</label>`).join("")}<div class="explain"></div></fieldset>`;
        }).join("") + `<button class="primary" id="quizBtn">Проверить</button><div id="quizRes"></div>`;
    },
    certificate: () => {
      const d = new Date(), date = `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
      return `<div class="cert-form"><label for="certName">Ваше имя для сертификата</label><input id="certName" maxlength="60" value="${esc(st.name)}" placeholder="Имя и фамилия"><button id="printBtn">Распечатать или сохранить PDF</button></div>
      <div class="cert" id="cert">${C.theme && C.theme.logo ? `<img src="${esc(C.theme.logo)}" alt="">` : ""}<small>Сертификат</small><h1 id="certWho">${esc(st.name || "Имя Фамилия")}</h1><p>успешно прошёл(-ла) курс</p><h2>«${esc(C.title)}»</h2><p class="muted">Результат теста: ${st.quiz ? st.quiz.score : 0}% · ${date}</p>${C.certificate.issuer ? `<p class="muted">${esc(C.certificate.issuer)}</p>` : ""}</div>`;
    }
  };

  function save() {
    SCORM.setLocation(cur);
    SCORM.setState(st);
    SCORM.commit();
    // Сообщение для витрины-обёртки (если курс открыт внутри неё)
    try { if (window.parent !== window) window.parent.postMessage({ type: "course-state", index: cur, total: slides.length, slide: { type: slides[cur].type, title: slides[cur].title || slides[cur].question || "", feature: slides[cur].feature || "" } }, "*"); } catch { }
  }

  function menu() {
    const r = reachable();
    $("menuList").innerHTML = slides.map((s, i) => {
      const done = st.seen.includes(i) && canNext(i);
      return `<li><button data-i="${i}" ${i > r ? "disabled" : ""} class="${i === cur ? "cur" : ""}"><span class="mk">${done ? "✓" : i + 1}</span>${esc(s.title || s.question || "Вопрос")}</button></li>`;
    }).join("");
  }

  function render(i) {
    cur = i;
    const s = slides[i];
    if (!st.seen.includes(i)) st.seen.push(i);
    $("screen").innerHTML = `<section class="slide t-${esc(s.type)}">${R[s.type](s, i)}</section>` +
      (s.audio ? `<div class="narration"><span>🔊 Озвучка</span><audio id="aud" controls ${C.autoplayAudio ? "autoplay" : ""} src="${esc(s.audio)}"></audio>${s.requireAudio ? `<span class="hint">Дослушайте, чтобы продолжить</span>` : ""}</div>` : "");
    $("counter").textContent = `${i + 1} / ${slides.length}`;
    $("bar").style.width = `${(i + 1) / slides.length * 100}%`;
    $("prev").disabled = i === 0;
    $("next").hidden = i === slides.length - 1;
    if (s.type === "process" && s.steps.length <= 1) st.done[i] = 1;
    bind(s, i);
    upd();
    $("screen").scrollTop = 0;
    $("screen").focus({ preventScroll: true });
    if (i === slides.length - 1 && !hasQuiz) SCORM.complete();
    save();
  }
  function upd() { $("next").disabled = !canNext(cur); menu(); }
  const ready = msg => { const h = $("hint"); if (h) h.textContent = msg || "Готово, можно продолжать."; upd(); save(); };

  function bind(s, i) {
    const markMedia = () => { st.media[i] = 1; ready(); };
    if ($("vid")) $("vid").addEventListener("ended", markMedia);
    if ($("aud")) $("aud").addEventListener("ended", markMedia);

    if (s.type === "cards") document.querySelectorAll(".card").forEach(c => c.onclick = () => {
      const j = +c.dataset.j; c.classList.add("open"); c.setAttribute("aria-expanded", "true");
      if (!opened(i).includes(j)) opened(i).push(j);
      if (canNext(i)) ready(); else save();
    });

    if (s.type === "hotspot") document.querySelectorAll(".spot").forEach(b => b.onclick = () => {
      const j = +b.dataset.j, p = s.spots[j];
      document.querySelectorAll(".spot").forEach(x => x.classList.remove("active"));
      b.classList.add("seen", "active");
      if (!opened(i).includes(j)) opened(i).push(j);
      $("hsInfo").innerHTML = `<b>${j + 1}. ${esc(p.title)}</b>${md(p.text)}`;
      $("hint").textContent = canNext(i) ? "Все точки найдены, можно продолжать." : `Найдено ${opened(i).length} из ${s.spots.length}`;
      upd(); save();
    });

    if (s.type === "sort") {
      let picked = null;
      const chips = () => [...document.querySelectorAll(".chip")];
      const drop = (zone, chip) => { if (!chip) return; zone.appendChild(chip); chip.classList.remove("picked", "bad", "good"); picked = null; };
      chips().forEach(ch => {
        ch.ondragstart = e => { e.dataTransfer.setData("text/plain", ch.dataset.k); ch.classList.add("dragging"); };
        ch.ondragend = () => ch.classList.remove("dragging");
        ch.onclick = () => { chips().forEach(x => x.classList.remove("picked")); picked = picked === ch ? null : ch; if (picked) ch.classList.add("picked"); };
        ch.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ch.click(); } };
      });
      document.querySelectorAll(".bin,.pool").forEach(z => {
        z.ondragover = e => { e.preventDefault(); z.classList.add("over"); };
        z.ondragleave = () => z.classList.remove("over");
        z.ondrop = e => { e.preventDefault(); z.classList.remove("over"); drop(z, document.querySelector(`.chip[data-k="${e.dataTransfer.getData("text/plain")}"]`)); };
        z.onclick = e => { if (picked && !e.target.closest(".chip")) drop(z, picked); };
      });
      $("sortBtn").onclick = () => {
        let ok = 0, placed = 0;
        chips().forEach(ch => {
          const cat = +ch.parentElement.dataset.cat; if (cat < 0) return; placed++;
          const good = s.items[+ch.dataset.k].cat === cat; ch.classList.toggle("good", good); ch.classList.toggle("bad", !good); if (good) ok++;
        });
        const all = ok === s.items.length;
        $("sortRes").innerHTML = `<div class="result ${all ? "ok" : "bad"}">${all ? esc(s.success || "Всё разложено верно ✅") : placed < s.items.length ? `Разложите все карточки: осталось ${s.items.length - placed}.` : `Верно ${ok} из ${s.items.length}. Красные карточки переложите.`}</div>`;
        if (all) { st.done[i] = 1; upd(); save(); }
      };
    }

    if (s.type === "order" && $("orderBtn")) {
      const list = $("orderList"); let dragEl = null;
      list.querySelectorAll("li").forEach(li => {
        li.ondragstart = () => { dragEl = li; li.classList.add("dragging"); };
        li.ondragend = () => { li.classList.remove("dragging"); dragEl = null; };
        li.ondragover = e => { e.preventDefault(); if (!dragEl || dragEl === li) return; const r = li.getBoundingClientRect(); list.insertBefore(dragEl, e.clientY < r.top + r.height / 2 ? li : li.nextSibling); };
      });
      list.onclick = e => {
        const b = e.target.closest(".mv"); if (!b) return; const li = b.closest("li");
        if (+b.dataset.d < 0 && li.previousElementSibling) list.insertBefore(li, li.previousElementSibling);
        if (+b.dataset.d > 0 && li.nextElementSibling) list.insertBefore(li.nextElementSibling, li);
        b.focus();
      };
      $("orderBtn").onclick = () => {
        const lis = [...list.children]; let ok = 0;
        lis.forEach((li, k) => { const g = +li.dataset.k === k; li.classList.toggle("good", g); li.classList.toggle("bad", !g); if (g) ok++; });
        const all = ok === lis.length;
        $("orderRes").innerHTML = `<div class="result ${all ? "ok" : "bad"}">${all ? "Верный порядок ✅" : `На своём месте ${ok} из ${lis.length}. Попробуйте ещё.`}</div>`;
        if (all) { st.done[i] = 1; upd(); save(); }
      };
    }

    if (s.type === "scenario") document.querySelectorAll(".choice").forEach(b => b.onclick = () => {
      const c = s.choices[+b.dataset.j];
      document.querySelectorAll(".choice").forEach(x => x.classList.remove("picked", "good", "bad"));
      b.classList.add("picked", c.correct ? "good" : "bad");
      $("scRes").innerHTML = `<div class="result ${c.correct ? "ok" : "bad"}"><b>${c.correct ? "Хорошее решение." : "Последствия:"}</b> ${esc(c.result)}</div>`;
      st.done[i] = 1; upd(); save();
    });

    if (s.type === "process" && $("procBtn")) $("procBtn").onclick = () => {
      const k = (st.open[i] || [0]).length;
      st.open[i] = Array.from({ length: k + 1 }, (_, n) => n);
      if (k + 1 >= s.steps.length) st.done[i] = 1;
      render(i);
    };

    if (s.type === "check") $("chkBtn").onclick = () => {
      const sel = document.querySelector("input[name=chk]:checked");
      if (!sel) { $("chkRes").innerHTML = `<p class="hint">Выберите вариант ответа.</p>`; return; }
      const ok = +sel.value === s.correct;
      $("chkRes").innerHTML = `<div class="result ${ok ? "ok" : "bad"}">${ok ? "Верно!" : "Не совсем."} ${esc(s.explain || "")}</div>`;
      st.done[i] = 1; upd(); save();
    };

    if (s.type === "quiz" && $("quizBtn")) $("quizBtn").onclick = checkQuiz;

    if (s.type === "certificate") {
      $("certName").oninput = e => { st.name = e.target.value; $("certWho").textContent = st.name || "Имя Фамилия"; save(); };
      $("printBtn").onclick = () => { try { window.print(); } catch { } };
    }
  }

  function checkQuiz() {
    const Q = C.quiz;
    let right = 0;
    Q.questions.forEach((q, i) => {
      const chosen = [...document.querySelectorAll(`input[name=q${i}]:checked`)].map(x => +x.value).sort();
      const want = (Array.isArray(q.correct) ? q.correct : [q.correct]).slice().sort();
      const ok = chosen.length === want.length && chosen.every((v, k) => v === want[k]);
      if (ok) right++;
      const box = $("q" + i);
      box.classList.toggle("right", ok); box.classList.toggle("wrong", !ok);
      box.querySelector(".explain").textContent = ok ? "" : (q.explain || "");
    });
    const score = Math.round(right / Q.questions.length * 100);
    const passed = score >= (Q.passScore ?? 70);
    st.quiz = { score, passed, tries: ((st.quiz && st.quiz.tries) || 0) + 1 };
    SCORM.setScore(score);
    SCORM.setResult(passed);
    upd(); save();
    $("quizRes").innerHTML = `<div class="result ${passed ? "ok" : "bad"}">Результат: ${score}%. ${passed ? (C.certificate ? "Тест сдан! Дальше — ваш сертификат." : "Тест сдан, курс завершён ✅") : "Пока не хватает до зачёта, исправьте ответы и проверьте ещё раз."}</div>`;
    if (passed) $("quizBtn").disabled = true;
  }

  // Старт
  document.title = C.title;
  $("courseTitle").textContent = C.title;
  if (C.theme && C.theme.logo) { const l = $("logo"); l.src = C.theme.logo; l.hidden = false; }
  const T = C.theme || {};
  [["primary", "--primary"], ["accent", "--accent"], ["background", "--bg"], ["surface", "--surface"], ["text", "--ink"], ["font", "--font"]]
    .forEach(([k, v]) => { if (T[k]) document.documentElement.style.setProperty(v, T[k]); });

  // Витрина может менять фирменные цвета на лету
  window.addEventListener("message", e => {
    const d = e.data || {};
    if (d.type === "course-theme" && d.theme) Object.entries({ primary: "--primary", accent: "--accent", background: "--bg" })
      .forEach(([k, v]) => { if (/^#[0-9a-f]{3,8}$/i.test(d.theme[k] || "")) document.documentElement.style.setProperty(v, d.theme[k]); });
  });

  SCORM.init();
  $("mode").textContent = SCORM.isDemo ? "Демо-режим, без LMS" : "";
  st = Object.assign(st, SCORM.getState());
  $("prev").onclick = () => render(cur - 1);
  $("next").onclick = () => { if (canNext(cur)) render(cur + 1); };
  $("menuBtn").onclick = () => { const o = document.body.classList.toggle("menu-open"); $("menuBtn").setAttribute("aria-expanded", o); };
  $("menuList").onclick = e => { const b = e.target.closest("button[data-i]"); if (b && !b.disabled) { render(+b.dataset.i); if (innerWidth < 900) document.body.classList.remove("menu-open"); } };
  document.addEventListener("keydown", e => {
    if (e.target.closest("input,textarea,video,audio,.chip,.order")) return;
    if (e.key === "ArrowRight" && !$("next").disabled && !$("next").hidden) render(cur + 1);
    if (e.key === "ArrowLeft" && cur > 0) render(cur - 1);
  });
  window.addEventListener("pagehide", () => { save(); SCORM.finish(); });
  window.addEventListener("beforeunload", () => { save(); SCORM.finish(); });
  const start = parseInt(SCORM.getLocation(), 10);
  render(Number.isFinite(start) && start >= 0 && start < slides.length ? Math.min(start, reachable()) : 0);
}
