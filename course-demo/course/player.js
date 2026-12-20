// Плеер курса: рисует слайды из window.COURSE, ведёт прогресс и отдаёт результат в LMS через window.SCORM.
// Поддерживает два языка (COURSE.i18n.kk), очки за интерактивы, анимации и сертификат.
{
  const BASE = window.COURSE;
  const UIS = window.PLAYER_UI;
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const md = s => String(s ?? "").split(/\n{2,}/).map(block => {
    const lines = block.split("\n");
    const inline = t => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\*(.+?)\*/g, "<i>$1</i>");
    if (lines.every(l => /^\s*[-•]\s+/.test(l))) return "<ul>" + lines.map(l => "<li>" + inline(l.replace(/^\s*[-•]\s+/, "")) + "</li>").join("") + "</ul>";
    return "<p>" + lines.map(inline).join("<br>") + "</p>";
  }).join("");
  const shuffle = (arr, seed) => {
    const a = arr.map((v, i) => [v, i]); let x = seed * 9301 + 49297;
    for (let i = a.length - 1; i > 0; i--) { x = (x * 9301 + 49297) % 233280; const j = Math.floor(x / 233280 * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    if (a.length > 1 && a.every((p, k) => p[1] === k)) a.push(a.shift());
    return a;
  };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Состояние прохождения (не зависит от языка)
  let st = { seen: [], open: {}, done: {}, media: {}, quiz: null, name: "", pts: 0, award: {}, lang: "" };
  let cur = 0, C = BASE, U = UIS.ru, slides = [];

  const langs = () => ["ru"].concat(BASE.i18n ? Object.keys(BASE.i18n) : []);
  function setLang(l) {
    st.lang = langs().includes(l) ? l : "ru";
    C = st.lang !== "ru" && BASE.i18n && BASE.i18n[st.lang] ? Object.assign({}, BASE, BASE.i18n[st.lang], { theme: BASE.theme }) : BASE;
    U = UIS[st.lang] || UIS.ru;
    slides = C.slides.map((s, i) => Object.assign({}, s, { feature: (BASE.slides[i] || {}).feature, xp: (BASE.slides[i] || {}).xp }));
    if (C.quiz && C.quiz.questions && C.quiz.questions.length) slides.push({ type: "quiz", title: C.quiz.title || U.quizTitle, feature: BASE.quiz.feature });
    if (BASE.certificate) slides.push({ type: "certificate", title: U.certTitle, feature: BASE.certificate.feature });
    document.documentElement.lang = st.lang === "kk" ? "kk" : "ru";
    document.title = C.title;
    $("courseTitle").textContent = C.title;
    $("prev").textContent = U.prev; $("next").textContent = U.next;
    $("menuHead").textContent = U.contents; $("menuBtn").setAttribute("aria-label", U.menu);
    const lb = $("langBtn");
    lb.hidden = langs().length < 2; lb.textContent = U.langBtn; lb.setAttribute("aria-label", U.langLabel);
    $("mode").textContent = SCORM.isDemo ? U.demo : "";
    $("pts").title = U.points;
  }
  const hasQuiz = () => !!(C.quiz && C.quiz.questions && C.quiz.questions.length);

  // Очки
  const PTS = { hotspot: 15, sort: 20, order: 20, scenario: 20, process: 10, cards: 10, check: 10, video: 10 };
  const maxPts = () => slides.reduce((a, s, i) => a + pointsFor(s, i), 0) + (hasQuiz() ? 50 : 0);
  function badge() {
    const m = maxPts(), r = m ? st.pts / m : 0, lvl = r >= .9 ? 2 : r >= .7 ? 1 : 0;
    return `<div class="badge b${lvl}"><span class="medal">${["🥉", "🥈", "🥇"][lvl]}</span><div><b>${U.badges[lvl]}</b><small>${U.badgeOf(st.pts, m)}</small></div></div>`;
  }
  function award(key, n) {
    if (st.award[key] || !n) return;
    st.award[key] = n; st.pts += n;
    $("pts").textContent = "⭐ " + st.pts;
    document.querySelectorAll(".toast").forEach(x => x.remove());
    const t = document.createElement("div"); t.className = "toast"; t.textContent = `+${n} ⭐`;
    document.querySelector(".app").appendChild(t); setTimeout(() => t.remove(), 1600);
  }
  const pointsFor = (s, i) => s.xp ?? PTS[s.type] ?? 0;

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
  const reachable = () => { let k = 0; while (k < slides.length - 1 && canNext(k) && st.seen.includes(k)) k++; return k; };
  const hint = (ok, wait) => `<p class="hint" id="hint">${ok ? U.ready : esc(wait)}</p>`;

  const R = {
    title: s => `<div class="s-title">${s.image ? `<img class="hero" src="${esc(s.image)}" alt="">` : ""}<h1>${esc(s.title)}</h1>${s.subtitle ? `<p class="sub">${esc(s.subtitle)}</p>` : ""}${s.meta ? `<div class="meta">${s.meta.map(m => `<span>${esc(m)}</span>`).join("")}</div>` : ""}</div>`,
    text: s => `<h2>${esc(s.title)}</h2><div class="${s.image ? "split" : ""}"><div class="txt">${md(s.text)}</div>${s.image ? `<img src="${esc(s.image)}" alt="${esc(s.imageAlt || "")}">` : ""}</div>`,
    image: s => `<h2>${esc(s.title)}</h2><figure><img src="${esc(s.image)}" alt="${esc(s.imageAlt || s.caption || "")}">${s.caption ? `<figcaption>${esc(s.caption)}</figcaption>` : ""}</figure>`,
    video: (s, i) => `<h2>${esc(s.title)}</h2><video id="vid" controls playsinline ${s.poster ? `poster="${esc(s.poster)}"` : ""} src="${esc(s.video)}">${s.captions ? `<track kind="captions" srclang="${st.lang === "kk" ? "kk" : "ru"}" label="${st.lang === "kk" ? "Қазақша" : "Русский"}" src="${esc(s.captions)}" default>` : ""}</video>${s.text ? `<div class="txt">${md(s.text)}</div>` : ""}${s.requireWatch ? hint(st.media[i], U.watch) : ""}`,
    cards: (s, i) => `<h2>${esc(s.title)}</h2>${s.intro ? `<div class="txt">${md(s.intro)}</div>` : ""}<div class="cards">${s.cards.map((c, j) => { const o = opened(i).includes(j); return `<button class="card${o ? " open" : ""}" data-j="${j}" aria-expanded="${o}">${c.icon ? `<i class="ico">${esc(c.icon)}</i>` : ""}<b>${esc(c.title)}</b><span>${md(c.text)}</span></button>`; }).join("")}</div>${hint(canNext(i), U.openCards)}`,
    hotspot: (s, i) => `<h2>${esc(s.title)}</h2>${s.intro ? `<div class="txt">${md(s.intro)}</div>` : ""}<div class="hs"><img src="${esc(s.image)}" alt="${esc(s.imageAlt || "")}">${s.spots.map((p, j) => `<button class="spot${opened(i).includes(j) ? " seen" : ""}" style="left:${+p.x}%;top:${+p.y}%" data-j="${j}" aria-label="${esc(p.title)}">${j + 1}</button>`).join("")}</div><div class="hs-info" id="hsInfo">${opened(i).length ? "" : U.hsStart}</div><p class="hint" id="hint">${canNext(i) ? U.allFound : U.found(opened(i).length, s.spots.length)}</p>`,
    sort: (s, i) => `<h2>${esc(s.title)}</h2>${s.intro ? `<div class="txt">${md(s.intro)}</div>` : ""}<p class="muted">${U.sortHelp}</p>
      <div class="pool" data-cat="-1">${shuffle(s.items, i + 7).map(([it, k]) => `<div class="chip" draggable="true" tabindex="0" role="button" data-k="${k}">${esc(it.text)}</div>`).join("")}</div>
      <div class="bins">${s.categories.map((c, ci) => `<div class="bin" data-cat="${ci}"><b>${esc(c)}</b></div>`).join("")}</div>
      <button class="primary" id="sortBtn">${U.check}</button><div id="sortRes"></div>`,
    order: (s, i) => {
      const steps = st.done[i] ? s.steps.map((t, k) => [t, k]) : shuffle(s.steps, i + 3);
      return `<h2>${esc(s.title)}</h2>${s.intro ? `<div class="txt">${md(s.intro)}</div>` : ""}<p class="muted">${U.orderHelp}</p>
      <ol class="order" id="orderList">${steps.map(([t, k]) => `<li draggable="true" data-k="${k}"><span>${esc(t)}</span><button class="mv" data-d="-1" aria-label="${U.up}">↑</button><button class="mv" data-d="1" aria-label="${U.down}">↓</button></li>`).join("")}</ol>
      <button class="primary" id="orderBtn">${U.check}</button><div id="orderRes">${st.done[i] ? `<div class="result ok">${U.orderOk}</div>` : ""}</div>`;
    },
    scenario: (s, i) => {
      const who = s.character ? `<div class="chat"><figure class="who"><img src="${esc(s.character.image)}" alt=""><figcaption>${esc(s.character.name || "")}</figcaption></figure><div class="bubble">${md(s.situation)}</div></div>` : `<div class="${s.image ? "split" : ""}"><div class="txt situation">${md(s.situation)}</div>${s.image ? `<img src="${esc(s.image)}" alt="">` : ""}</div>`;
      return `<h2>${esc(s.title)}</h2>${who}<p class="ask"><b>${esc(s.question || U.ask)}</b></p><div class="choices">${s.choices.map((c, j) => `<button class="choice" data-j="${j}">${esc(c.text)}</button>`).join("")}</div><div id="scRes"></div>`;
    },
    process: (s, i) => {
      const k = Math.min(st.open[i] ? st.open[i].length : 1, s.steps.length) || 1;
      return `<h2>${esc(s.title)}</h2>${s.intro ? `<div class="txt">${md(s.intro)}</div>` : ""}<div class="proc">${s.steps.map((p, j) => `<div class="pstep${j < k ? " on" : ""}${j === k - 1 ? " cur" : ""}"><i>${j + 1}</i><div><b>${esc(p.title)}</b>${j < k ? `<div class="ptxt">${md(p.text)}</div>` : ""}</div></div>`).join("")}</div>${k < s.steps.length ? `<button class="primary" id="procBtn">${U.nextStep(k + 1, s.steps.length)}</button>` : hint(true, "")}`;
    },
    check: s => `<h2>${esc(s.title || U.checkTitle)}</h2><div class="q"><b>${esc(s.question)}</b>${s.options.map((o, j) => `<label><input type="radio" name="chk" value="${j}"> ${esc(o)}</label>`).join("")}</div><button class="primary" id="chkBtn">${U.answer}</button><div id="chkRes"></div>`,
    summary: s => `<h2>${esc(s.title)}</h2><ul class="points">${(s.points || []).map(p => `<li>${esc(p)}</li>`).join("")}</ul>${s.text ? `<div class="txt">${md(s.text)}</div>` : ""}`,
    quiz: () => {
      const Q = C.quiz, pass = BASE.quiz.passScore ?? 70;
      if (st.quiz && st.quiz.passed) return `<h2>${esc(Q.title || U.quizTitle)}</h2><div class="result ok">${U.passedShow(st.quiz.score)} ${BASE.certificate ? U.goCert : U.passedDone}</div>`;
      return `<h2>${esc(Q.title || U.quizTitle)}</h2><p class="muted">${U.need(pass)}${st.quiz ? U.attempt(st.quiz.tries + 1) : ""}</p>` +
        Q.questions.map((q, i) => {
          const multi = Array.isArray(BASE.quiz.questions[i].correct);
          return `<fieldset class="q" id="q${i}"><legend><b>${i + 1}. ${esc(q.question)}</b>${multi ? ` <span class="muted">${U.multi}</span>` : ""}</legend>${q.options.map((o, j) => `<label><input type="${multi ? "checkbox" : "radio"}" name="q${i}" value="${j}"> ${esc(o)}</label>`).join("")}<div class="explain"></div></fieldset>`;
        }).join("") + `<button class="primary" id="quizBtn">${U.check}</button><div id="quizRes"></div>`;
    },
    certificate: () => {
      const d = new Date(), date = `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`;
      const cert = C.certificate || BASE.certificate;
      return `<div class="cert-form"><label for="certName">${U.certName}</label><input id="certName" maxlength="60" value="${esc(st.name)}" placeholder="${U.certPh}"><button id="printBtn">${U.print}</button></div>
      <div class="cert" id="cert">${BASE.theme && BASE.theme.logo ? `<img src="${esc(BASE.theme.logo)}" alt="">` : ""}<small>${U.certTitle}</small><h1 id="certWho">${esc(st.name || U.nameDefault)}</h1><p>${U.certPassed}</p><h2>«${esc(C.title)}»</h2><p class="muted">${U.certScore}: ${st.quiz ? st.quiz.score : 0}% · ${date}</p>${badge()}${cert.issuer ? `<p class="muted">${esc(cert.issuer)}</p>` : ""}</div>`;
    }
  };

  // Персонаж-проводник: C.guide = {image, name}, реплика — slide.say (quiz.say, certificate.say)
  const guide = text => C.guide && text ? `<div class="guide"><img src="${esc(C.guide.image)}" alt=""><div class="gb"><b>${esc(C.guide.name || "")}</b>${md(text)}</div></div>` : "";
  const sayOf = s => s.type === "quiz" ? (C.quiz && (st.quiz && st.quiz.passed ? C.quiz.sayPassed || C.quiz.say : C.quiz.say)) : s.type === "certificate" ? (C.certificate || BASE.certificate || {}).say : s.say;
  function withGuide(html, s) {
    const g = guide(sayOf(s)); if (!g) return html;
    if (s.type === "title") return html + g;
    if (s.type === "certificate") return g + html;
    return /<\/h2>/.test(html) ? html.replace(/<\/h2>/, "</h2>" + g) : g + html;
  }

  function save() {
    SCORM.setLocation(cur);
    SCORM.setState(st);
    SCORM.commit();
    try { if (window.parent !== window) window.parent.postMessage({ type: "course-state", index: cur, total: slides.length, lang: st.lang, pts: st.pts, slide: { type: slides[cur].type, title: slides[cur].title || slides[cur].question || "", feature: slides[cur].feature || "" } }, "*"); } catch { }
  }

  function menu() {
    const r = reachable();
    $("menuList").innerHTML = slides.map((s, i) => {
      const done = st.seen.includes(i) && canNext(i);
      return `<li><button data-i="${i}" ${i > r ? "disabled" : ""} class="${i === cur ? "cur" : ""}"><span class="mk">${done ? "✓" : i + 1}</span>${esc(s.title || s.question || U.question)}</button></li>`;
    }).join("");
  }

  function render(i, quiet) {
    cur = i;
    const s = slides[i];
    if (!st.seen.includes(i)) st.seen.push(i);
    $("screen").innerHTML = `<section class="slide t-${esc(s.type)}${reduced || quiet ? "" : " anim"}">${withGuide(R[s.type](s, i), s)}</section>` +
      (s.audio ? `<div class="narration"><span>${U.narration}</span><audio id="aud" controls ${C.autoplayAudio ? "autoplay" : ""} src="${esc(s.audio)}"></audio>${s.requireAudio ? `<span class="hint">${U.listen}</span>` : ""}</div>` : "");
    $("counter").textContent = `${i + 1} / ${slides.length}`;
    $("bar").style.width = `${(i + 1) / slides.length * 100}%`;
    $("prev").disabled = i === 0;
    $("next").hidden = i === slides.length - 1;
    if (s.type === "process" && s.steps.length <= 1) st.done[i] = 1;
    bind(s, i);
    upd();
    if (!quiet) { $("screen").scrollTop = 0; $("screen").focus({ preventScroll: true }); }
    if (i === slides.length - 1 && !hasQuiz()) SCORM.complete();
    save();
  }
  function upd() { $("next").disabled = !canNext(cur); menu(); }
  const ready = msg => { const h = $("hint"); if (h) h.textContent = msg || U.ready; upd(); save(); };

  function bind(s, i) {
    const markMedia = () => { st.media[i] = 1; award("m" + i, pointsFor(s, i)); ready(); };
    if ($("vid")) $("vid").addEventListener("ended", markMedia);
    if ($("aud")) $("aud").addEventListener("ended", markMedia);

    if (s.type === "cards") document.querySelectorAll(".card").forEach(c => c.onclick = () => {
      const j = +c.dataset.j; c.classList.add("open"); c.setAttribute("aria-expanded", "true");
      if (!opened(i).includes(j)) opened(i).push(j);
      if (canNext(i)) { award(i, pointsFor(s, i)); ready(); } else save();
    });

    if (s.type === "hotspot") document.querySelectorAll(".spot").forEach(b => b.onclick = () => {
      const j = +b.dataset.j, p = s.spots[j];
      document.querySelectorAll(".spot").forEach(x => x.classList.remove("active"));
      b.classList.add("seen", "active");
      if (!opened(i).includes(j)) opened(i).push(j);
      const info = $("hsInfo"); info.innerHTML = `<b>${j + 1}. ${esc(p.title)}</b>${md(p.text)}`;
      if (!reduced) { info.classList.remove("pop"); void info.offsetWidth; info.classList.add("pop"); }
      $("hint").textContent = canNext(i) ? U.allFound : U.found(opened(i).length, s.spots.length);
      if (canNext(i)) award(i, pointsFor(s, i));
      upd(); save();
    });

    if (s.type === "sort") {
      let picked = null, tries = 0;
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
          const good = BASE.slides[i].items[+ch.dataset.k].cat === cat; ch.classList.toggle("good", good); ch.classList.toggle("bad", !good); if (good) ok++;
        });
        const all = ok === s.items.length;
        if (placed === s.items.length) tries++;
        $("sortRes").innerHTML = `<div class="result ${all ? "ok" : "bad"}">${all ? esc(s.success || U.sortOk) : placed < s.items.length ? U.sortLeft(s.items.length - placed) : U.sortPart(ok, s.items.length)}</div>`;
        if (all) { st.done[i] = 1; award(i, tries <= 1 ? pointsFor(s, i) : Math.ceil(pointsFor(s, i) / 2)); upd(); save(); }
      };
    }

    if (s.type === "order" && $("orderBtn")) {
      const list = $("orderList"); let dragEl = null, tries = 0;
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
        const lis = [...list.children]; let ok = 0; tries++;
        lis.forEach((li, k) => { const g = +li.dataset.k === k; li.classList.toggle("good", g); li.classList.toggle("bad", !g); if (g) ok++; });
        const all = ok === lis.length;
        $("orderRes").innerHTML = `<div class="result ${all ? "ok" : "bad"}">${all ? U.orderOk : U.orderPart(ok, lis.length)}</div>`;
        if (all) { st.done[i] = 1; award(i, tries <= 1 ? pointsFor(s, i) : Math.ceil(pointsFor(s, i) / 2)); upd(); save(); }
      };
    }

    if (s.type === "scenario") document.querySelectorAll(".choice").forEach(b => b.onclick = () => {
      const c = s.choices[+b.dataset.j], good = !!BASE.slides[i].choices[+b.dataset.j].correct;
      document.querySelectorAll(".choice").forEach(x => x.classList.remove("picked", "good", "bad"));
      b.classList.add("picked", good ? "good" : "bad");
      $("scRes").innerHTML = `<div class="result ${good ? "ok" : "bad"}"><b>${good ? U.good : U.bad}</b> ${esc(c.result)}</div>`;
      if (!st.done[i]) st.award["sc" + i] = good ? 1 : -1;
      if (good) award(i, st.award["sc" + i] === 1 ? pointsFor(s, i) : 5);
      st.done[i] = 1; upd(); save();
    });

    if (s.type === "process" && $("procBtn")) $("procBtn").onclick = () => {
      const k = (st.open[i] || [0]).length;
      st.open[i] = Array.from({ length: k + 1 }, (_, n) => n);
      if (k + 1 >= s.steps.length) { st.done[i] = 1; award(i, pointsFor(s, i)); }
      render(i, true);
      const last = document.querySelector(".pstep.cur"); if (last && !reduced) last.classList.add("pop");
    };

    if (s.type === "check") $("chkBtn").onclick = () => {
      const sel = document.querySelector("input[name=chk]:checked");
      if (!sel) { $("chkRes").innerHTML = `<p class="hint">${U.pick}</p>`; return; }
      const ok = +sel.value === BASE.slides[i].correct;
      $("chkRes").innerHTML = `<div class="result ${ok ? "ok" : "bad"}">${ok ? U.right : U.notQuite} ${esc(s.explain || "")}</div>`;
      if (!st.done[i] && ok) award(i, pointsFor(s, i));
      st.done[i] = 1; upd(); save();
    };

    if (s.type === "quiz" && $("quizBtn")) $("quizBtn").onclick = checkQuiz;

    if (s.type === "certificate") {
      $("certName").oninput = e => { st.name = e.target.value; $("certWho").textContent = st.name || U.nameDefault; save(); };
      $("printBtn").onclick = () => { try { window.print(); } catch { } };
    }
  }

  function checkQuiz() {
    const Q = C.quiz, BQ = BASE.quiz;
    let right = 0;
    Q.questions.forEach((q, i) => {
      const chosen = [...document.querySelectorAll(`input[name=q${i}]:checked`)].map(x => +x.value).sort();
      const want = (Array.isArray(BQ.questions[i].correct) ? BQ.questions[i].correct : [BQ.questions[i].correct]).slice().sort();
      const ok = chosen.length === want.length && chosen.every((v, k) => v === want[k]);
      if (ok) right++;
      const box = $("q" + i);
      box.classList.toggle("right", ok); box.classList.toggle("wrong", !ok);
      box.querySelector(".explain").textContent = ok ? "" : (q.explain || "");
    });
    const score = Math.round(right / Q.questions.length * 100);
    const passed = score >= (BQ.passScore ?? 70);
    st.quiz = { score, passed, tries: ((st.quiz && st.quiz.tries) || 0) + 1 };
    SCORM.setScore(score);
    SCORM.setResult(passed);
    if (passed) { award("quiz", Math.round(score / 2)); confetti(); }
    upd(); save();
    $("quizRes").innerHTML = `<div class="result ${passed ? "ok" : "bad"}">${U.result(score)} ${passed ? (BASE.certificate ? U.passedCert : U.passedDone) : U.failed}</div>`;
    if (passed) $("quizBtn").disabled = true;
  }

  function confetti() {
    if (reduced) return;
    const box = document.createElement("div"); box.className = "confetti";
    const colors = [getComputedStyle(document.documentElement).getPropertyValue("--accent"), getComputedStyle(document.documentElement).getPropertyValue("--primary"), "#ff5a5f", "#4cc9f0", "#7ae582"];
    box.innerHTML = Array.from({ length: 70 }, (_, k) => `<i style="left:${Math.random() * 100}%;background:${colors[k % colors.length]};animation-delay:${(Math.random() * .6).toFixed(2)}s;animation-duration:${(1.6 + Math.random()).toFixed(2)}s;transform:rotate(${Math.random() * 360}deg)"></i>`).join("");
    document.querySelector(".app").appendChild(box); setTimeout(() => box.remove(), 3200);
  }

  // Старт
  const T = BASE.theme || {};
  [["primary", "--primary"], ["accent", "--accent"], ["background", "--bg"], ["surface", "--surface"], ["text", "--ink"], ["font", "--font"]]
    .forEach(([k, v]) => { if (T[k]) document.documentElement.style.setProperty(v, T[k]); });
  if (T.logo) { const l = $("logo"); l.src = T.logo; l.hidden = false; }
  window.addEventListener("message", e => {
    const d = e.data || {};
    if (d.type === "course-theme" && d.theme) Object.entries({ primary: "--primary", accent: "--accent", background: "--bg" })
      .forEach(([k, v]) => { if (/^#[0-9a-f]{3,8}$/i.test(d.theme[k] || "")) document.documentElement.style.setProperty(v, d.theme[k]); });
  });

  SCORM.init();
  st = Object.assign(st, SCORM.getState());
  if (!st.award) st.award = {};
  setLang(st.lang || BASE.defaultLang || "ru");
  $("pts").textContent = "⭐ " + (st.pts || 0);
  $("langBtn").onclick = () => { const L = langs(); setLang(L[(L.indexOf(st.lang) + 1) % L.length]); render(cur, true); };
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
