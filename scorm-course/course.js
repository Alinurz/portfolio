const QUIZ = [
  {q:"Вам пришло письмо «от банка» со ссылкой для срочной смены пароля. Что делать?",
   a:["Перейти по ссылке и сменить пароль","Открыть сайт банка вручную или позвонить в банк","Переслать письмо коллегам"], c:1},
  {q:"Какой пароль надёжнее?", a:["Qwerty123","Имя и год рождения","Длинная фраза из 4 случайных слов"], c:2},
  {q:"Вы нашли флешку на парковке офиса. Ваши действия?", a:["Вставить в рабочий ПК и посмотреть","Передать в ИТ-отдел, не подключая","Забрать домой"], c:1}
];
const PASS = 70;

const SLIDES = [
  () => `<h1>Основы информационной безопасности</h1>
         <p>Короткий курс на 5 минут: три главные угрозы и простые правила защиты.</p>
         <p>В конце — тест из ${QUIZ.length} вопросов. Для зачёта нужно ${PASS}%.</p>`,
  () => `<h2>Три главные угрозы</h2><p>Нажмите на каждую карточку, чтобы узнать подробности.</p>
         <div class="cards">
           ${[["Фишинг","Поддельные письма и сайты, которые выманивают пароли. Проверяйте адрес отправителя и ссылки."],
              ["Слабые пароли","Один пароль на всё = один взлом на всё. Используйте менеджер паролей и 2FA."],
              ["Чужие устройства","Флешки и кабели могут содержать вредоносный код. Не подключайте неизвестное."]]
             .map(([t,d],i)=>`<button class="card" data-i="${i}"><b>${t}</b><span>${d}</span></button>`).join("")}
         </div><p class="hint" id="hint">Откройте все 3 карточки, чтобы продолжить.</p>`,
  () => `<h2>Правило 10 секунд</h2>
         <p>Перед тем как нажать на ссылку или открыть вложение, остановитесь на 10 секунд и спросите себя:</p>
         <p>1. Я ждал это письмо?<br>2. Адрес отправителя точно правильный?<br>3. Меня торопят или пугают?</p>
         <p>Если хотя бы на один вопрос ответ «нет» или «да, торопят» — сообщите в ИТ-отдел.</p>`,
  () => `<h2>Итоговый тест</h2>` + QUIZ.map((x,i)=>`<div class="q" id="q${i}"><b>${i+1}. ${x.q}</b>
          ${x.a.map((t,j)=>`<label class="${j===x.c?"correct-opt":""}"><input type="radio" name="q${i}" value="${j}"> ${t}</label>`).join("")}</div>`).join("")
          + `<button class="primary" id="check">Проверить</button><div id="res"></div>`
];

let cur = 0, opened = new Set(), quizDone = false;
const $ = id => document.getElementById(id);

function save(){ SCORM.set("cmi.core.lesson_location", cur); SCORM.set("cmi.suspend_data", JSON.stringify({opened:[...opened], quizDone})); SCORM.commit(); }

function show(i){
  cur = i; $("screen").innerHTML = SLIDES[i]();
  $("counter").textContent = `${i+1} / ${SLIDES.length}`;
  $("bar").style.width = `${(i+1)/SLIDES.length*100}%`;
  $("prev").disabled = i === 0;
  $("next").style.visibility = i === SLIDES.length-1 ? "hidden" : "visible";
  $("next").disabled = (i === 1 && opened.size < 3);
  if (i === 1) document.querySelectorAll(".card").forEach(c => {
    if (opened.has(+c.dataset.i)) c.classList.add("open");
    c.onclick = () => { c.classList.add("open"); opened.add(+c.dataset.i); $("next").disabled = opened.size < 3;
      if (opened.size === 3) $("hint").textContent = "Готово, можно продолжать."; save(); };
  });
  if (i === SLIDES.length-1) $("check").onclick = check;
  save();
}

function check(){
  let right = 0;
  QUIZ.forEach((x,i)=>{
    const sel = document.querySelector(`input[name=q${i}]:checked`), box = $("q"+i);
    box.classList.remove("right","wrong");
    box.querySelectorAll("label").forEach((l,j)=>l.classList.toggle("correct", j===x.c));
    if (sel && +sel.value === x.c) { right++; box.classList.add("right"); } else box.classList.add("wrong");
  });
  const score = Math.round(right / QUIZ.length * 100), passed = score >= PASS;
  SCORM.set("cmi.core.score.min", 0); SCORM.set("cmi.core.score.max", 100); SCORM.set("cmi.core.score.raw", score);
  SCORM.set("cmi.core.lesson_status", passed ? "passed" : "failed");
  quizDone = true; save();
  $("res").innerHTML = `<div class="result ${passed?"ok":"bad"}">Результат: ${score}% — ${passed ? "зачёт ✅" : "попробуйте ещё раз"}</div>`;
}

SCORM.init();
$("mode").textContent = SCORM.isDemo ? "Демо-режим (без LMS)" : "Подключено к LMS";
try { const s = JSON.parse(SCORM.get("cmi.suspend_data") || "{}"); (s.opened||[]).forEach(x=>opened.add(x)); } catch {}
$("prev").onclick = () => show(cur-1);
$("next").onclick = () => show(cur+1);
window.addEventListener("beforeunload", () => { save(); SCORM.finish(); });
show(Math.min(+SCORM.get("cmi.core.lesson_location") || 0, SLIDES.length-1));
