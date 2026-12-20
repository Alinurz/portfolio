// Плеер курса: рисует слайды из window.COURSE, ведёт прогресс и отдаёт результат в LMS через window.SCORM.
{
  const C = window.COURSE;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Мини-разметка: **жирный**, *курсив*, строки с "- " превращаются в список, пустая строка — новый абзац
  const md = s => String(s ?? "").split(/\n{2,}/).map(block => {
    const lines = block.split("\n");
    const inline = t => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\*(.+?)\*/g, "<i>$1</i>");
    if (lines.every(l => /^\s*[-•]\s+/.test(l))) return "<ul>" + lines.map(l => "<li>" + inline(l.replace(/^\s*[-•]\s+/, "")) + "</li>").join("") + "</ul>";
    return "<p>" + lines.map(inline).join("<br>") + "</p>";
  }).join("");

  const slides = C.slides.slice();
  if (C.quiz && C.quiz.questions && C.quiz.questions.length) slides.push({ type: "quiz", title: C.quiz.title || "Итоговый тест" });

  // Состояние, которое переживает перезапуск курса
  let st = { seen: [], cards: {}, media: {}, quiz: null };
  let cur = 0;

  const mediaDone = s => !!st.media[slides.indexOf(s)];
  const cardsDone = (s, i) => s.type !== "cards" || (st.cards[i] || []).length >= s.cards.length;
  const canNext = i => {
    const s = slides[i];
    if (!cardsDone(s, i)) return false;
    if ((s.requireWatch && s.video) || (s.requireAudio && s.audio)) return mediaDone(s);
    if (s.type === "check" && !(st.cards["c" + i])) return false;
    return true;
  };

  const R = {
    title: s => `<div class="s-title">${s.image ? `<img class="hero" src="${esc(s.image)}" alt="">` : ""}<h1>${esc(s.title)}</h1>${s.subtitle ? `<p class="sub">${esc(s.subtitle)}</p>` : ""}</div>`,
    text: s => `<h2>${esc(s.title)}</h2><div class="${s.image ? "split" : ""}"><div class="txt">${md(s.text)}</div>${s.image ? `<img src="${esc(s.image)}" alt="${esc(s.imageAlt || "")}">` : ""}</div>`,
    image: s => `<h2>${esc(s.title)}</h2><figure><img src="${esc(s.image)}" alt="${esc(s.imageAlt || s.caption || "")}">${s.caption ? `<figcaption>${esc(s.caption)}</figcaption>` : ""}</figure>`,
    video: s => `<h2>${esc(s.title)}</h2><video id="vid" controls playsinline ${s.poster ? `poster="${esc(s.poster)}"` : ""} src="${esc(s.video)}">${s.captions ? `<track kind="captions" srclang="ru" label="Русский" src="${esc(s.captions)}" default>` : ""}</video>${s.text ? `<div class="txt">${md(s.text)}</div>` : ""}${s.requireWatch ? `<p class="hint" id="hint">Досмотрите видео, чтобы продолжить.</p>` : ""}`,
    cards: (s, i) => `<h2>${esc(s.title)}</h2>${s.intro ? `<div class="txt">${md(s.intro)}</div>` : ""}<div class="cards">${s.cards.map((c, j) => `<button class="card${(st.cards[i] || []).includes(j) ? " open" : ""}" data-j="${j}" aria-expanded="${(st.cards[i] || []).includes(j)}"><b>${esc(c.title)}</b><span>${md(c.text)}</span></button>`).join("")}</div><p class="hint" id="hint">${cardsDone(s, i) ? "Готово, можно продолжать." : "Откройте все карточки, чтобы продолжить."}</p>`,
    check: (s, i) => `<h2>${esc(s.title || "Проверьте себя")}</h2><div class="q"><b>${esc(s.question)}</b>${s.options.map((o, j) => `<label><input type="radio" name="chk" value="${j}"> ${esc(o)}</label>`).join("")}</div><button class="primary" id="chkBtn">Ответить</button><div id="chkRes"></div>`,
    summary: s => `<h2>${esc(s.title)}</h2><ul class="points">${(s.points || []).map(p => `<li>${esc(p)}</li>`).join("")}</ul>${s.text ? `<div class="txt">${md(s.text)}</div>` : ""}`,
    quiz: () => {
      const Q = C.quiz;
      if (st.quiz && st.quiz.passed) return `<h2>${esc(Q.title || "Итоговый тест")}</h2><div class="result ok">Тест сдан: ${st.quiz.score}%. Курс завершён ✅</div>`;
      return `<h2>${esc(Q.title || "Итоговый тест")}</h2><p class="muted">Для зачёта нужно ${Q.passScore ?? 70}% правильных ответов.</p>` +
        Q.questions.map((q, i) => {
          const multi = Array.isArray(q.correct);
          return `<fieldset class="q" id="q${i}"><legend><b>${i + 1}. ${esc(q.question)}</b>${multi ? ` <span class="muted">(несколько ответов)</span>` : ""}</legend>${q.options.map((o, j) => `<label><input type="${multi ? "checkbox" : "radio"}" name="q${i}" value="${j}"> ${esc(o)}</label>`).join("")}<div class="explain"></div></fieldset>`;
        }).join("") + `<button class="primary" id="quizBtn">Проверить</button><div id="quizRes"></div>`;
    }
  };

  function save() {
    SCORM.setLocation(cur);
    SCORM.setState(st);
    SCORM.commit();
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
    updateNext();
    bind(s, i);
    $("screen").scrollTop = 0;
    $("screen").focus({ preventScroll: true });
    if (i === slides.length - 1 && !C.quiz) SCORM.complete();
    save();
  }

  function updateNext() { $("next").disabled = !canNext(cur); }

  function bind(s, i) {
    const markMedia = () => { st.media[i] = 1; const h = $("hint"); if (h) h.textContent = "Готово, можно продолжать."; updateNext(); save(); };
    if ($("vid")) $("vid").addEventListener("ended", markMedia);
    if ($("aud")) $("aud").addEventListener("ended", markMedia);
    if (s.type === "cards") document.querySelectorAll(".card").forEach(c => c.onclick = () => {
      const j = +c.dataset.j, list = st.cards[i] || (st.cards[i] = []);
      c.classList.add("open"); c.setAttribute("aria-expanded", "true");
      if (!list.includes(j)) list.push(j);
      if (cardsDone(s, i)) $("hint").textContent = "Готово, можно продолжать.";
      updateNext(); save();
    });
    if (s.type === "check") $("chkBtn").onclick = () => {
      const sel = document.querySelector("input[name=chk]:checked");
      if (!sel) { $("chkRes").innerHTML = `<p class="hint">Выберите вариант ответа.</p>`; return; }
      const ok = +sel.value === s.correct;
      $("chkRes").innerHTML = `<div class="result ${ok ? "ok" : "bad"}">${ok ? "Верно!" : "Не совсем."} ${esc(s.explain || "")}</div>`;
      st.cards["c" + i] = 1; updateNext(); save();
    };
    if (s.type === "quiz" && $("quizBtn")) $("quizBtn").onclick = checkQuiz;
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
    save();
    $("quizRes").innerHTML = `<div class="result ${passed ? "ok" : "bad"}">Результат: ${score}%. ${passed ? "Тест сдан, курс завершён ✅" : "Пока не хватает до зачёта, попробуйте ещё раз."}</div>`;
    if (passed) $("quizBtn").disabled = true;
  }

  // Старт
  document.title = C.title;
  $("courseTitle").textContent = C.title;
  if (C.theme && C.theme.logo) { const l = $("logo"); l.src = C.theme.logo; l.hidden = false; }
  const T = C.theme || {};
  const root = document.documentElement.style;
  [["primary", "--primary"], ["accent", "--accent"], ["background", "--bg"], ["surface", "--surface"], ["text", "--ink"], ["font", "--font"]]
    .forEach(([k, v]) => { if (T[k]) root.setProperty(v, T[k]); });

  SCORM.init();
  $("mode").textContent = SCORM.isDemo ? "Демо-режим, без LMS" : "";
  st = Object.assign(st, SCORM.getState());
  $("prev").onclick = () => render(cur - 1);
  $("next").onclick = () => { if (canNext(cur)) render(cur + 1); };
  document.addEventListener("keydown", e => {
    if (e.target.closest("input,textarea,video,audio")) return;
    if (e.key === "ArrowRight" && !$("next").disabled && !$("next").hidden) render(cur + 1);
    if (e.key === "ArrowLeft" && cur > 0) render(cur - 1);
  });
  window.addEventListener("pagehide", () => { save(); SCORM.finish(); });
  window.addEventListener("beforeunload", () => { save(); SCORM.finish(); });
  const start = parseInt(SCORM.getLocation(), 10);
  render(Number.isFinite(start) && start >= 0 && start < slides.length ? start : 0);
}
