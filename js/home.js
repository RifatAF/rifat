// Главная страница для людей (25.12.2026, Рифат): bodypassport.app открывает программу «Осанка: 4 недели», страница для специалистов живет на /pro (js/landing.js).
// Обещания по docs/strategy/free_program.md: занятия и сравнение, без «исправим осанку» и «уберем боль». Пиксель Meta здесь не работает: событие home_view, а не page_view.
import { go, ic, specBar } from './app.js';
import { track, bookLink } from './track.js';
import { langBar, langLinks } from './lang.js';
import { LANG } from './i18n.js';
import { zoneIds, loadPairs, videoSrc, posterSrc, doseText } from './pairs.js';
import { GOALS } from './cabinetdata.js';
import { PROGRAM, PER_WEEK, WEEKS } from './personplan.js';

// синий #4273C0 → #5C8DD2: фон самих роликов с 3D-моделью, поэтому кадр продолжает страницу без рамки
const CSS = `
body.hm-on{background:#F5F6FA}body.hm-on #app{max-width:none}body.hm-on #betabar{display:none}body.hm-on #app{padding-top:0!important}
.hm{--b1:#4273C0;--b2:#5C8DD2;--ink:#0B1B3B;--sub:#4E5871;--red:#C93A2B;--teal:#0F766E;background:#F5F6FA;color:var(--ink);min-height:100dvh;overflow-x:hidden;font:400 18px/1.5 Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.hm a{color:inherit}.hm .w{max-width:1080px;margin:0 auto;padding:0 20px}
.hm h1,.hm h2,.hm h3{font-family:Manrope,Inter,system-ui,sans-serif;font-weight:800;letter-spacing:-.035em;margin:0;text-wrap:balance}
.hm h1{font-size:clamp(38px,10.4vw,68px);line-height:1.03}.hm h2{font-size:clamp(29px,7.4vw,44px);line-height:1.1}.hm h3{font-size:20px;line-height:1.25;letter-spacing:-.02em}
.hm p{margin:0}.hm .lead{color:var(--sub);margin-top:12px;max-width:34em}
.hm button,.hm summary{font-family:inherit;cursor:pointer}.hm :focus-visible{outline:3px solid #FFB020;outline-offset:3px}
.hm-b{display:flex;align-items:center;justify-content:center;min-height:58px;padding:10px 26px;border-radius:16px;border:0;font-weight:700;font-size:18px;line-height:1.2;text-decoration:none;text-align:center}
.hm-b.w1{background:#fff;color:var(--ink)}.hm-b.w2{background:rgba(11,27,59,.22);color:#fff}.hm-b.k{background:var(--ink);color:#fff}.hm-b.l{background:#fff;color:var(--ink);box-shadow:inset 0 0 0 1.5px #C9D1E0}
.hm-b:active{transform:scale(.985)}
.hm-top{background:linear-gradient(180deg,var(--b1) 0%,var(--b1) 58%,var(--b2) 100%);color:#fff}
.hm-nav{display:flex;align-items:center;gap:10px;padding-top:calc(env(safe-area-inset-top) + 12px)}.hm-nav b{font:800 18px Manrope,Inter,sans-serif;letter-spacing:-.02em;flex:1}
.hm-nav button{min-height:44px;padding:0 16px;border:0;border-radius:12px;background:rgba(11,27,59,.22);color:#fff;font-weight:600;font-size:16px}
.hm-nav a{display:none;font-size:16px;padding:10px 12px;text-decoration:none}
.hm .hm-h{padding-top:36px}.hm-h .s{font-size:19px;line-height:1.45;margin-top:16px;max-width:29em}
.hm-go{display:grid;gap:10px;margin-top:24px}.hm-n{font-size:16px;margin-top:14px!important}
.hm-v{position:relative;margin:10px -20px 0}.hm-v video{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;-webkit-mask-image:linear-gradient(180deg,transparent 0,#000 12%);mask-image:linear-gradient(180deg,transparent 0,#000 12%)}
.hm-s{padding:68px 0 0}
.hm-res{display:grid;gap:26px;margin-top:0;align-items:center}.hm-ph{border-radius:20px;overflow:hidden;background:#DADADA;aspect-ratio:4/5;max-height:560px;width:100%}.hm-ph img{width:100%;height:100%;object-fit:cover;display:block}
.hm-seg{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-top:10px;padding:4px;border-radius:14px;background:#E4E8F1}.hm-seg button{min-height:44px;border:0;border-radius:11px;background:none;color:var(--sub);font-size:15px;font-weight:600;padding:0}.hm-seg button[aria-pressed=true]{background:#fff;color:var(--ink)}
.hm-ul{list-style:none;margin:20px 0 0;padding:0;display:grid;gap:12px}.hm-ul li{display:flex;gap:12px;align-items:flex-start}.hm-ul svg{flex:none;width:22px;height:22px;margin-top:3px;color:var(--b1)}
.hm-ar{display:flex;flex-wrap:wrap;gap:8px;margin-top:22px}.hm-ar button{min-height:48px;padding:0 18px;border-radius:12px;border:0;box-shadow:inset 0 0 0 1.5px #C9D1E0;background:#fff;color:var(--ink);font-size:17px;font-weight:600}.hm-ar button[aria-pressed=true]{background:var(--ink);color:#fff;box-shadow:none}
.hm-les{margin-top:16px;border-radius:24px;overflow:hidden;background:#fff}
.hm-st{background:linear-gradient(180deg,var(--b1),var(--b2));height:min(72vw,420px)}.hm-st video{width:100%;height:100%;object-fit:contain;display:block}
.hm-ex{display:flex;width:100%;align-items:center;gap:14px;padding:14px 18px;border:0;border-top:1px solid #E6EAF2;background:#fff;color:inherit;text-align:left;min-height:76px}
.hm-ex img{width:64px;height:56px;border-radius:10px;object-fit:cover;flex:none;background:var(--b1)}.hm-ex span{flex:1;min-width:0}.hm-ex b{display:block;font-size:18px;line-height:1.25}.hm-ex small{display:block;font-size:15px;color:var(--sub)}
.hm-ex i{font-style:normal;font-weight:700}.hm-ex i.r{color:var(--teal)}.hm-ex i.s{color:var(--red)}.hm-ex[aria-pressed=true]{background:#EAF0FA}
.hm-lf{padding:18px;border-top:1px solid #E6EAF2}.hm-lf p{margin-bottom:14px}
.hm-wk{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:26px;list-style:none;padding:0}.hm-wk li{background:#fff;border-radius:16px;padding:14px 6px;text-align:center;font-size:15px;color:var(--sub)}.hm-wk div{display:flex;justify-content:center;gap:5px;margin-top:10px}.hm-wk u{width:12px;height:12px;border-radius:50%;background:var(--b1)}
.hm-way{list-style:none;margin:26px 0 0;padding:0;display:grid;gap:22px}.hm-way p{color:var(--sub);margin-top:4px}.hm-way small{font-size:16px;font-weight:600;color:#315FA8;display:block}
.hm-cab{display:grid;gap:30px;align-items:center}.hm-cab img{display:block;height:auto;box-sizing:border-box;width:min(300px,82%);margin:0 auto;border-radius:30px;border:8px solid var(--ink)}
.hm-au{display:grid;gap:22px;align-items:center}.hm-au img{width:148px;height:148px;border-radius:24px;object-fit:cover}
.hm-doc{margin-top:68px;padding:26px 22px;border-radius:20px;background:#FFF3DC}.hm-doc h2{font-size:26px}.hm-doc p{margin-top:10px}
.hm-q{margin-top:20px;border-top:1px solid #D5DBE7}.hm-q details{border-bottom:1px solid #D5DBE7}.hm-q summary{display:flex;align-items:center;gap:12px;min-height:64px;padding:10px 0;font-weight:700;font-size:18px;line-height:1.3;list-style:none}.hm-q summary::-webkit-details-marker{display:none}.hm-q details p{padding:0 0 20px;color:var(--sub);max-width:40em}
.hm-pro{margin-top:56px;padding:24px 22px;border-radius:20px;background:var(--ink);color:#fff}.hm-pro p{margin:8px 0 18px;color:#C7D0E2}
.hm-end{margin-top:68px;padding:56px 0 calc(130px + env(safe-area-inset-bottom));background:linear-gradient(180deg,var(--b1),var(--b2));color:#fff}
.hm-ft{display:flex;flex-wrap:wrap;gap:0 22px;margin-top:44px;font-size:16px}.hm-ft a{padding:11px 0}
.hm-fix{position:fixed;left:0;right:0;bottom:0;z-index:7;padding:10px 20px calc(10px + env(safe-area-inset-bottom));background:rgba(245,246,250,.94);border-top:1px solid #D5DBE7;visibility:hidden}.hm-fix.on{visibility:visible}.hm-fix .hm-b{width:100%}
@media(min-width:840px){.hm-nav a{display:block}.hm-top{background:linear-gradient(180deg,var(--b1) 0%,var(--b1) 40%,var(--b2) 100%)}.hm .hm-h{display:grid;grid-template-columns:1fr 1.05fr;gap:20px;align-items:center;padding-top:44px;padding-bottom:64px}.hm-v{margin:0 -60px 0 0}.hm-h .hm-b{font-size:17px;padding:10px 20px;white-space:nowrap}.hm-v video{-webkit-mask:linear-gradient(90deg,transparent 0,#000 22%,#000 74%,transparent) ,linear-gradient(180deg,transparent 0,#000 14%,#000 82%,transparent);-webkit-mask-composite:source-in;mask:linear-gradient(90deg,transparent 0,#000 22%,#000 74%,transparent),linear-gradient(180deg,transparent 0,#000 14%,#000 82%,transparent);mask-composite:intersect}.hm-go{grid-template-columns:auto auto;justify-content:start}
.hm-s{padding-top:104px}.hm-res,.hm-cab{grid-template-columns:1fr 1fr;gap:56px}.hm-les{display:grid;grid-template-columns:1.15fr 1fr}.hm-st{grid-row:1/4;height:auto;min-height:440px}.hm-st video{height:100%;max-height:520px}.hm-lr{align-self:start}.hm-ex:first-child{border-top:0}.hm-way{grid-template-columns:repeat(4,1fr)}.hm-au{grid-template-columns:148px 1fr;gap:32px}.hm-fix{display:none}.hm-end{padding-bottom:40px}.hm-pro{display:flex;align-items:center;gap:30px;padding:28px 32px}.hm-pro div{flex:1}.hm-pro p{margin-bottom:0}}
@media(prefers-reduced-motion:reduce){.hm-b:active{transform:none}}
`;
const FAQ = [
  ['Это правда бесплатно?', 'Да. Тест, занятия и повторный тест бесплатные, карта не нужна. Взамен можно по желанию делиться статистикой занятий, об этом спросим после первого занятия. Откажетесь, и программа будет работать так же.'],
  ['Куда попадут мои фото?', 'Никуда. Телефон ставит точки сам, фото не отправляются и исчезают, когда вы закрываете страницу. Остаются только замеры и отметки занятий на вашем телефоне.'],
  ['Исправит ли это осанку?', 'За 4 недели этого никто честно не обещает. Вы позанимаетесь 12 раз, а повторный тест покажет, что изменилось, а что нет. Камера ошибается на 1–3 градуса, поэтому мелкую разницу мы изменением не называем.'],
  ['Что понадобится?', 'Коврик или плед, стена и теннисный мяч. Мяча нет, занимайтесь без него: программа уберёт такие упражнения.'],
  ['Работает на iPhone?', 'Да, и на Android тоже. Скачивать ничего не нужно, всё открывается в браузере. Программу можно добавить иконкой на экран телефона.'],
  ['Сломался или сменился телефон, всё пропадёт?', 'Нет, если вы сохранили программу. В личном кабинете есть кнопка «Сохранить»: она даёт личную ссылку, по которой программа откроется на новом телефоне. Во многих странах можно ещё войти по почте.'],
];
// подписи нарисованы на снимках, поэтому у каждого языка свои картинки (на снимке спереди подписей нет)
const LX = LANG === 'ru' ? '' : '-' + LANG, pic = k => `img/lp/try-${k}${k === 'front' ? '' : LX}.webp`;
const VW = [['front', 'Спереди'], ['right', 'Справа'], ['back', 'Сзади'], ['left', 'Слева']];

/** o: onTest, onFirst(область), onLogin, onPro. Каждое действие уводит с главной. */
export function homePage(o) {
  track('home_view', { c: LANG }, false); document.body.classList.add('hm-on');
  const leave = f => (...a) => { stop(); document.body.classList.remove('hm-on'); f(...a); };
  const li = x => `<li>${ic('check')}<span>${x}</span></li>`;
  go(`<div class="hm"><style>${CSS}</style>
    <header class="hm-top"><div class="w"><nav class="hm-nav"><img src="icons/bp7-64.png" width="30" height="30" alt="" style="border-radius:8px"><b>BodyPassport</b><a href="/pro">Специалистам</a><button id="hmin">Личный кабинет</button></nav></div>
      <div class="w hm-h"><div><h1>12 коротких занятий под вашу осанку</h1>
        <p class="s">Снимите себя на 4 фото. Телефон покажет, как вы стоите, и соберёт домашнюю программу на 4 недели.</p>
        <div class="hm-go"><button class="hm-b w1" data-test="top">Пройти тест, 5 минут</button><button class="hm-b w2" data-first="top">Начать занятие без теста</button></div>
        <p class="hm-n">Бесплатно, без карты и регистрации.</p></div>
        <div class="hm-v"><video data-v muted loop playsinline preload="none" poster="video/glute_bridge.jpg" src="video/glute_bridge.mp4" aria-label="Ягодичный мостик: 3D-модель показывает движение, красным выделены работающие мышцы"></video></div></div></header>
    <main class="w">
      <section class="hm-s hm-res"><div><h2>Увидите, как вы стоите</h2><p class="lead">Телефон стоит на полке, голос говорит, когда повернуться. Четыре снимка занимают около 5 минут.</p>
          <ul class="hm-ul">${li('Куда уходят голова, плечи и таз')}${li('Что укрепить, а что расслабить')}${li('Фото остаются на вашем телефоне')}</ul></div>
        <div><div class="hm-ph"><img id="hmph" src="${pic('right')}" alt="Пример результата: снимок справа с линиями" width="640" height="800" loading="lazy"></div><div class="hm-seg" id="hmvw" role="group" aria-label="Ракурс">${VW.map(([k, n]) => `<button data-k="${k}" aria-pressed="${k === 'right'}">${n}</button>`).join('')}</div></div></section>
      <section class="hm-s" id="lesson"><h2>Посмотрите занятие изнутри</h2><p class="lead">Сначала расслабляем то, что тянет, потом укрепляем то, что держит. Выберите область.</p>
        <div class="hm-ar" id="hmar" role="group" aria-label="Область">${GOALS.map(([k, n], i) => `<button data-k="${k}" aria-pressed="${!i}">${n}</button>`).join('')}</div>
        <div class="hm-les" id="hmles"></div></section>
      <section class="hm-s"><h2>${PROGRAM}</h2><p class="lead">Три занятия в неделю, каждое до 10 минут. Пропустили день, продолжаете с того же места.</p>
        <ol class="hm-wk">${Array.from({ length: WEEKS }, (_, i) => `<li>Неделя ${i + 1}<div aria-label="${PER_WEEK} занятия">${'<u></u>'.repeat(PER_WEEK)}</div></li>`).join('')}</ol>
        <ol class="hm-way"><li><small>Сегодня, 5 минут</small><h3>Тест по 4 фото</h3><p>И сразу первое занятие по вашему результату.</p></li><li><small>Три раза в неделю</small><h3>Занятие с голосом</h3><p>Голос объясняет, ждёт, пока вы займёте положение, и считает время.</p></li><li><small>Когда удобно</small><h3>Напоминание</h3><p>Добавляете дни занятий в календарь телефона.</p></li><li><small>Через 4 недели</small><h3>Повторный тест</h3><p>Две фигуры рядом: тогда и сейчас.</p></li></ol></section>
      <section class="hm-s hm-cab"><div><h2>Личный кабинет без пароля</h2><p class="lead">Открываете и сразу видите, что делать сегодня.</p>
          <ul class="hm-ul">${li('Занятие на сегодня и сколько уже сделано')}${li('Ваша фигура и дата повторного теста')}${li('<span id="hmhow">Личная ссылка, чтобы открыть программу на другом телефоне</span>')}</ul><button class="hm-b l" id="hmin2" style="margin-top:24px">Войти в кабинет</button></div>
        <img src="img/lp/home-cabinet${LX}.webp" alt="Экран личного кабинета: занятие на сегодня и программа на 4 недели" width="585" height="1060" loading="lazy"></section>
      <section class="hm-s hm-au"><img src="img/rifat.jpg" alt="Рифат Аюпов" width="480" height="480" loading="lazy"><div><h2>Программу составил Рифат Аюпов</h2><p class="lead">Кинезиотерапевт, 12 лет практики, больше 500 клиентов. Работает с шеей, спиной и коленями у тех, кто много сидит.</p>
        ${LANG !== 'ru' ? '' /* разбор идет на русском */ : `<p style="margin-top:16px"><a href="${bookLink('home')}" target="_blank" rel="noopener" data-consult="home" style="font-weight:600;text-underline-offset:4px;color:#315FA8">Разобрать результат с Рифатом лично, 30 минут за $9</a></p>`}</div></section>
      <section class="hm-doc"><h2>Когда сначала к врачу</h2><p>Острая боль, недавняя травма или операция, беременность, остеопороз, онемение или слабость в руке или ноге. Перед первым занятием мы спросим об этом ещё раз. Программа для взрослых от 18 лет, это упражнения, а не лечение.</p></section>
      <section class="hm-s"><h2>Частые вопросы</h2><div class="hm-q">${FAQ.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div></section>
      <section class="hm-pro"><div><h3>Вы тренер, реабилитолог или массажист?</h3><p>Для вас отдельный кабинет: замеры клиентов, 3D-фигура и отчёт с вашим именем.</p></div><a class="hm-b w1" href="/pro">Страница для специалистов</a></section>
    </main>
    <section class="hm-end"><div class="w"><h2>Первое занятие сегодня</h2><div class="hm-go"><button class="hm-b w1" data-test="end">Пройти тест, 5 минут</button><button class="hm-b w2" data-first="end">Начать занятие без теста</button></div>
      <footer class="hm-ft"><a href="/pro">Специалистам</a><a href="/privacy">Конфиденциальность</a><a href="/terms">Соглашение</a><a href="https://rifataiupov.com" target="_blank" rel="noopener">Рифат Аюпов</a></footer></div></section>
    <div class="hm-fix" id="hmfix"><button class="hm-b k" data-test="fix">Пройти тест, 5 минут</button></div></div>`);
  const $ = s => document.querySelector(s), all = (s, f) => document.querySelectorAll(s).forEach(f), root = $('.hm');
  langBar(root); langLinks($('.hm-top')); specBar(root);
  // вход по почте открыт не во всех странах (closed в api/progress.js): обещаем его только там, где он работает
  o.mailOpen().then(ok => { const x = $('#hmhow'); if (ok && x) x.textContent = 'Вход по коду из письма на любом телефоне'; }).catch(() => {});
  all('[data-test]', b => b.onclick = leave(() => { track('try_click', { c: 'home_test_' + b.dataset.test }, false); o.onTest(); }));
  all('[data-first]', b => b.onclick = leave(() => { track('try_click', { c: 'home_first_' + b.dataset.first }, false); o.onFirst(''); }));
  // окно входа открывается поверх главной: закрыли, и человек остался на месте
  for (const id of ['#hmin', '#hmin2']) $(id).onclick = () => loginChoice(leave);
  function loginChoice(lv) { const d = document.createElement('div'), was = document.activeElement; d.className = 'sheet';
    const row = (id, h, x) => `<button id="${id}" style="display:flex;align-items:center;gap:12px;width:100%;min-height:84px;padding:14px 18px;border:0;border-radius:16px;background:var(--surface);color:inherit;text-align:left;font-family:inherit;cursor:pointer"><span style="flex:1"><b style="display:block;font-size:19px">${h}</b><span class="sub" style="font-size:16px;line-height:1.35">${x}</span></span>${ic('chevron-right', 's')}</button>`;
    d.innerHTML = `<div role="dialog" aria-modal="true" aria-label="Личный кабинет" tabindex="-1"><h2 style="font-size:26px;line-height:1.2">Личный кабинет</h2><div style="display:grid;gap:10px;margin-top:16px">${row('lcme', 'Моя программа', 'Занятия и результаты теста')}${row('lcpro', 'Кабинет специалиста', 'Мои клиенты, тесты и отчёты')}</div><button class="btn ghost" id="lclink" style="border:0;margin-top:8px">У меня есть ссылка на программу</button><button class="btn ghost" data-close style="border:0">Закрыть</button></div>`;
    const esc = e => { if (e.key === 'Escape') d.remove(); }, app = document.getElementById('app'); document.body.appendChild(d); app.inert = true; document.addEventListener('keydown', esc);
    d.remove = () => { document.removeEventListener('keydown', esc); app.inert = false; Element.prototype.remove.call(d); if (was && was.isConnected) was.focus({ preventScroll: true }); };
    d.firstChild.focus({ preventScroll: true }); d.onclick = e => { if (e.target === d || e.target.closest('[data-close]')) d.remove(); };
    const pick = (id, f) => { d.querySelector(id).onclick = () => { d.remove(); f(); }; };
    pick('#lcme', () => o.onLogin(lv)); pick('#lcpro', LANG === 'ru' ? lv(o.onPro) : () => { location.href = '/pro'; }); pick('#lclink', lv(o.onLink)); }
  all('#hmvw button', b => b.onclick = () => { all('#hmvw button', x => x.setAttribute('aria-pressed', x === b)); $('#hmph').src = pic(b.dataset.k); $('#hmph').alt = 'Пример результата: снимок ' + VW.find(v => v[0] === b.dataset.k)[1].toLowerCase() + ' с линиями'; });
  // ролики играют только на экране; при «меньше движения» остается кадр, движение по касанию
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !calm) e.target.play().catch(() => {}); else e.target.pause(); }), { threshold: .2 }), watch = v => { io.observe(v); v.onclick = () => v.paused ? v.play().catch(() => {}) : v.pause(); };
  all('[data-v]', watch);
  // кнопка внизу появляется, когда верхние ушли с экрана, и прячется у нижних
  const vis = new Set(), fx = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? vis.add(e.target) : vis.delete(e.target)); const f = $('#hmfix'); if (f) f.classList.toggle('on', !vis.size); }); all('.hm-go', x => fx.observe(x)); vis.add(root); setTimeout(() => vis.delete(root), 0);
  function stop() { io.disconnect(); fx.disconnect(); all('.hm video', v => v.pause()); }
  loadPairs().then(t => { const host = $('#hmles'); if (!host) return;
    const draw = k => { const z = t.zones.find(x => x.id === k), more = (t.extra || []).filter(x => x.of === k), ids = [...new Set([z, ...more].flatMap(zoneIds))], name = GOALS.find(g => g[0] === k)[1];
      host.innerHTML = `<div class="hm-st"></div><div class="hm-lr">${ids.map((id, i) => { const c = t.cards[id], s = c.type === 'strength'; return `${i === zoneIds(z).length ? '<p style="padding:16px 18px 6px;font-weight:700">Следующее занятие</p>' : ''}<button class="hm-ex" data-id="${id}"><img src="${posterSrc(id, c)}" alt="" loading="lazy" width="64" height="56"><span><b>${c.title}</b><small><i class="${s ? 's' : 'r'}">${s ? 'Укрепить' : 'Расслабить'}</i>, ${doseText(c, null).replace(/^./, x => x.toLowerCase())}</small></span></button>`; }).join('')}</div><div class="hm-lf"><p>${z.plan}</p><button class="hm-b k" id="hmtry" style="width:100%">Начать это занятие</button></div>`;
      const show = id => { const c = t.cards[id], st = host.querySelector('.hm-st'), old = st.querySelector('video'); if (old) io.unobserve(old); st.innerHTML = `<video muted loop playsinline preload="none" poster="${posterSrc(id, c)}" src="${videoSrc(id, c)}" aria-label="${c.title}"></video>`; watch(st.firstChild); host.querySelectorAll('.hm-ex').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id)); };
      host.querySelectorAll('.hm-ex').forEach(b => b.onclick = () => show(b.dataset.id)); show(z.strengthen);
      $('#hmtry').setAttribute('aria-label', 'Начать это занятие: ' + name); $('#hmtry').onclick = leave(() => { track('try_click', { c: 'home_area_' + k }, false); o.onFirst(k); }); };
    all('#hmar button', b => b.onclick = () => { all('#hmar button', x => x.setAttribute('aria-pressed', x === b)); draw(b.dataset.k); }); draw(GOALS[0][0]);
  }).catch(() => { const s = $('#lesson'); if (s) s.hidden = true; });
}
