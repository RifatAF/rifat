/* Запись, оплата, счётчики и источники. Перенесено со страницы от 24.12.2026 без изменения логики. */
(function () {
  // Ценность лида на главной считается так же, как на /second, иначе
  // две страницы дают Meta несопоставимые события и оптимизация по
  // ценности работает только на половине трафика.
  // Про 0.4 и 'USD': мастер событий Meta выдаёт value: 0,4 (запятая
  // вместо точки — в JS это ломает объект) и currency: '$' (Meta ждёт
  // код ISO 4217). Оба места здесь исправлены.
  var LEAD_VALUE = 0.4;
  var LEAD_CURRENCY = 'USD';
  var _fbqRaw = null;

  window.track = function (name, params) {
    params = params || {};
    if (name === 'Lead' && params.value === undefined) {
      params.value = LEAD_VALUE;
      params.currency = LEAD_CURRENCY;
    }
    try {
      if (typeof window.fbq === 'function') window.fbq('track', name, params);
    } catch (e) {}
  };
})();

/* Счёт шагов записи: название шага, метка ссылки и случайный номер вкладки. Без имени, почты и времени приёма.
   Сводка вместе с тестом BodyPassport: bodypassport.app → Администрирование → Статистика. Свой телефон исключить: rifataiupov.com/?noev=1 */
(function(){
  var q=new URLSearchParams(location.search),clean=function(v){return String(v||'').replace(/[^\w.-]/g,'').slice(0,40)};
  var ls=function(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}};
  var ss=function(k,v){try{if(v===undefined)return sessionStorage.getItem(k);sessionStorage.setItem(k,v)}catch(e){return null}};
  if(q.get('noev')==='1')ls('ra_noev','1');
  var pair=function(a,b){a=clean(a);b=clean(b);return a?a+(b?'/'+b:''):''};
  var given=q.get('src')?pair(q.get('src').split('/')[0],q.get('src').split('/')[1]):'';
  var here=given||pair(q.get('utm_source')||q.get('ref'),q.get('utm_campaign'));
  if(!here&&document.referrer){try{var h=new URL(document.referrer).hostname.replace(/^www\./,'');
    if(!/(^|\.)rifataiupov\.com$/.test(h))here=/youtu/.test(h)?'youtube':/instagram/.test(h)?'instagram':/(^|\.)(t|telegram)\.me$|telegram/.test(h)?'telegram':/google/.test(h)?'google':/yandex|ya\.ru/.test(h)?'yandex':/facebook/.test(h)?'facebook':clean(h)}catch(e){}}
  var src=given||ls('ra_src')||here||'direct';if(src!=='direct')ls('ra_src',src);
  var sid=ss('ra_sid');if(!sid){sid=(Math.random().toString(36)+'000000').slice(2,12);ss('ra_sid',sid)}
  var seen={};
  window.siteSource=src;
  window.siteStep=function(e){if(seen[e]||ls('ra_noev')==='1')return;seen[e]=1;
    var b=JSON.stringify({s:sid,src:src,e:e}),u='https://bodypassport.app/api/ev?a=site';
    try{if(navigator.sendBeacon&&navigator.sendBeacon(u,b))return}catch(x){}
    try{fetch(u,{method:'POST',mode:'no-cors',keepalive:true,headers:{'Content-Type':'text/plain'},body:b}).catch(function(){})}catch(x){}};
  siteStep('site_open');
  document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(!a)return;var h=a.href;
    if(h.indexOf('https://telegram.me/')===0)siteStep('site_tg');
    else if(h.indexOf('https://bodypassport.app/')===0){siteStep('site_test');
      /* человек пришёл с метки (например, youtube/profile): тест должен видеть её, а не «сайт» */
      if(src!=='direct'&&src.indexOf('bodypassport')!==0&&src.indexOf('referral')!==0){try{var u=new URL(h),p=src.split('/');u.searchParams.set('ref',p[0]);u.searchParams.set('utm_campaign',p[1]||'site');a.href=u.href}catch(x){}}}
    else if(h.indexOf('https://app.lava.top/')===0&&a.id!=='buyGoPay')siteStep('site_course')},true);
})();

/* ══════════════════════════════════════════════════════════════════
   МОДАЛКА ПОКУПКИ / БРОНИРОВАНИЯ
   Общий бэкенд с ботом: тот же web_server.py, те же таблицы orders,
   та же защита от двойной записи, тот же вебхук Lava.top.
   ══════════════════════════════════════════════════════════════════ */

(function () {
  // Меняй на реальный адрес, когда туннель настроен и стабилен.
  var API_BASE = 'https://api.rifataiupov.com';
  // Страницы товара Lava.top для первого приёма $9 / 750 ₽. Сервер записи пока
  // отдаёт вместо оплаты ссылку на Telegram, поэтому ведём сюда сами.
  var LAVA_PAGES = {
    site_mini_review: { USD: 'https://app.lava.top/products/ed5a6dc1-b672-4568-945f-043a38a3d152/494a58ac-f6f4-4809-ae29-e215d697327e?currency=USD', RUB: 'https://app.lava.top/products/ed5a6dc1-b672-4568-945f-043a38a3d152/494a58ac-f6f4-4809-ae29-e215d697327e?currency=RUB' },
    site_in_person: { USD: 'https://app.lava.top/products/ed5a6dc1-b672-4568-945f-043a38a3d152/494a58ac-f6f4-4809-ae29-e215d697327e?currency=USD', RUB: 'https://app.lava.top/products/ed5a6dc1-b672-4568-945f-043a38a3d152/494a58ac-f6f4-4809-ae29-e215d697327e?currency=RUB' },
  };

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  var BA_OFFSET_HOURS = -3;
  var MSK_OFFSET_HOURS = 3;
  var DOW = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
  var MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
                'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  // Расписание консультаций — то же самое, что в боте (booking_flow.py).
  // Если поменяешь расписание в боте, поправь и здесь для консистентности.
  var WEEKLY_SCHEDULE_BA = {
    0: ['11:30', '12:00', '13:00'],
    1: ['11:30', '12:00', '13:00'],
    2: ['09:00', '12:00', '13:00'],
    3: ['11:30', '12:00', '13:00'],
    4: ['09:00', '12:00', '13:00'],
    6: ['11:30', '12:00', '13:00'],
  };
  // Очный приём: только среда, два получасовых слота подряд.
  // Зеркалит IN_PERSON_SCHEDULE_BA в booking_flow.py. Занятость при
  // этом общая: /api/slots отдаёт занятые слоты из одной таблицы
  // заказов, без деления на онлайн и очно, потому что Рифат в это
  // время физически один.
  var IN_PERSON_SCHEDULE_BA = {
    2: ['12:00', '12:30'],
  };

  function scheduleForMode(mode) {
    return mode === 'in_person' ? IN_PERSON_SCHEDULE_BA : WEEKLY_SCHEDULE_BA;
  }
  // Онлайн-клиент чаще всего в России, ему показываем МСК. Очный
  // придёт по адресу в Буэнос-Айресе, ему московское время не просто
  // бесполезно, оно опасно: разница шесть часов.
  function clientTimeLabel(dateIso, timeBA, mode) {
    return mode === 'in_person' ? timeBA : msk_time_for_ba_slot(dateIso, timeBA);
  }
  function tzSuffix(mode) {
    return mode === 'in_person' ? '' : ' мск';
  }

  var productsCache = null;
  var state = {
    productKey: null,
    productTitle: '',
    isBooking: false,
    currency: 'RUB',
    email: '',
    bookingDate: null,
    bookingDateLabel: null,
    bookingTimeBA: null,
    bookingMode: 'online',
    viewMonth: null,
  };

  var overlay = document.getElementById('buyOverlay');

  function msk_time_for_ba_slot(dateIso, timeBA) {
    var parts = dateIso.split('-').map(Number);
    var hm = timeBA.split(':').map(Number);
    var mskDate = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], hm[0] - BA_OFFSET_HOURS + MSK_OFFSET_HOURS, hm[1]));
    var hh = String(mskDate.getUTCHours()).padStart(2, '0');
    var mm = String(mskDate.getUTCMinutes()).padStart(2, '0');
    return hh + ':' + mm;
  }

  async function fetchProducts() {
    if (productsCache) return productsCache;
    try {
      var res = await fetch(API_BASE + '/api/products');
      if (!res.ok) throw new Error('bad status ' + res.status);
      productsCache = await res.json();
      return productsCache;
    } catch (e) {
      console.error('Не удалось загрузить продукты с', API_BASE + '/api/products', ':', e);
      return null;
    }
  }

  async function findProductInfo(key) {
    var data = await fetchProducts();
    if (!data) return undefined; // undefined = сервер недоступен, отличаем от "продукт не найден"
    if (key === 'consultation') {
      return {
        has_api: data.consultation.has_api,
        price_rub: data.consultation.price_rub,
        price_usd: data.consultation.price_usd,
        requires_booking: data.consultation.requires_booking,
      };
    }
    var course = (data.courses || []).find(function (c) { return c.key === key; });
    if (course) return course;
    var sp = (data.site_products || []).find(function (p) { return p.key === key; });
    if (sp) return sp;
    return null; // null = сервер ответил, но такого продукта нет
  }

  // ── Открытие модалки ─────────────────────────────────────────────────
  window.openBuyModal = async function (productKey, productTitle, telegramFallbackUrl) {
    // Уведомление владельцу сразу при клике — не ждём результат,
    // не блокируем открытие модалки, если запрос не пройдёт (сеть,
    // сервер недоступен) — это не критичное действие, просто аналитика.
    fetch(API_BASE + '/api/track-click', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ product: productKey, product_title: productTitle, source: 'site_pricing' }),
    }).catch(function (e) { console.warn('Не удалось отправить трекинг клика:', e); });

    var info = await findProductInfo(productKey);

    if (info === undefined && /lava\.top/.test(telegramFallbackUrl || '')) { window.open(telegramFallbackUrl, '_blank'); return; }
    if (info === undefined) {
      // Сервер не ответил вообще — это не "продукт не готов", это сбой.
      // Раньше оба случая молча вели в Telegram без объяснений — теперь
      // честно говорим, что не получилось, вместо тихого поведения,
      // которое выглядит как будто оплата на сайте вообще не должна
      // была работать.
      alert(
        'Не получилось связаться с сервером оплаты. ' +
        'Попробуй обновить страницу через минуту, или напиши напрямую: ' +
        (telegramFallbackUrl || 'https://telegram.me/RifatAiupov')
      );
      return;
    }

    if (!info || !info.has_api) {
      // Продукт целенаправленно ещё не подключён к оплате на сайте
      // (offerId не заполнен в products.env) — ведём в Telegram, как
      // было раньше. Это ожидаемое переходное состояние, не ошибка.
      window.open(telegramFallbackUrl || 'https://telegram.me/RifatAiupov', '_blank');
      return;
    }

    state.productKey = productKey;
    state.productTitle = productTitle;
    state.bookingMode = info.booking_mode || 'online';
    state.isBooking = !!info.requires_booking;
    state.currency = 'RUB';
    state.email = '';
    state.bookingDate = null;
    state.bookingTimeBA = null;

    document.getElementById('buyTitle').textContent = productTitle;

    document.getElementById('buyStepSuccess').classList.add('buy-hidden');
    document.getElementById('buySteps').classList.remove('buy-hidden');

    if (state.isBooking) {
      document.getElementById('buyStepSimple').classList.add('buy-hidden');
      document.getElementById('buyStepBooking').classList.remove('buy-hidden');
      document.getElementById('buyBookingDay').classList.remove('buy-hidden');
      document.getElementById('buyBookingDetails').classList.add('buy-hidden');
      state.viewMonth = startOfMonth(new Date());
      renderBookingMonth();
    } else {
      document.getElementById('buyStepBooking').classList.add('buy-hidden');
      document.getElementById('buyStepSimple').classList.remove('buy-hidden');
      resetCurrencyButtons('buyCurrencyRowSimple');
      document.getElementById('buyEmailSimple').value = '';
      document.getElementById('buyErrorSimple').textContent = '';
      updateSimplePrice(info);
      updateSimpleButtonState();
    }

    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
    document.getElementById('buyCloseBtn').focus({ preventScroll: true });
  };
  window.warmBuy = fetchProducts;
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && overlay.classList.contains('open')) closeBuyModal(); });

  function closeBuyModal() {
    overlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  document.getElementById('buyCloseBtn').addEventListener('click', closeBuyModal);
  overlay.addEventListener('click', function (e) {
    if (e.target === overlay) closeBuyModal();
  });

  // ── Простая покупка (курс / разовый продукт) ───────────────────────────
  function resetCurrencyButtons(rowId) {
    var row = document.getElementById(rowId);
    Array.prototype.forEach.call(row.children, function (btn) {
      btn.classList.toggle('active', btn.dataset.currency === state.currency);
    });
  }

  function updateSimplePrice(info) {
    var price = state.currency === 'RUB' ? info.price_rub : info.price_usd;
    var symbol = state.currency === 'RUB' ? '₽' : '$';
    // Для RUB цена пересчитывается Lava.top по текущему курсу — если
    // не удалось получить актуальную (price_is_estimate=true), честно
    // помечаем "≈", чтобы не удивлять человека небольшим расхождением
    // на странице оплаты.
    var approx = (state.currency === 'RUB' && info.price_is_estimate) ? '≈' : '';
    document.getElementById('buyPriceSimple').textContent = approx + price + symbol;
  }

  document.getElementById('buyCurrencyRowSimple').addEventListener('click', async function (e) {
    var btn = e.target.closest('.buy-choice-btn');
    if (!btn) return;
    state.currency = btn.dataset.currency;
    resetCurrencyButtons('buyCurrencyRowSimple');
    var info = await findProductInfo(state.productKey);
    updateSimplePrice(info);
  });

  function updateSimpleButtonState() {
    var email = document.getElementById('buyEmailSimple').value.trim();
    var valid = EMAIL_RE.test(email);
    document.getElementById('buyPaySimpleBtn').disabled = !valid;
  }

  document.getElementById('buyEmailSimple').addEventListener('input', function () {
    document.getElementById('buyErrorSimple').textContent = '';
    updateSimpleButtonState();
  });

  document.getElementById('buyPaySimpleBtn').addEventListener('click', async function () {
    var email = document.getElementById('buyEmailSimple').value.trim();
    if (!EMAIL_RE.test(email)) {
      document.getElementById('buyErrorSimple').textContent = 'Проверь email, похоже на опечатку.';
      return;
    }
    await submitOrder({ email: email, product: state.productKey, currency: state.currency, source: 'site_pricing' });
  });

  // ── Бронирование консультации ────────────────────────────────────────
  function startOfMonth(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }

  function renderBookingMonth() {
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var minMonth = startOfMonth(today);
    var maxMonth = new Date(today.getFullYear(), today.getMonth() + 6, 1);

    document.getElementById('buyMonthLabel').textContent =
      ['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'][state.viewMonth.getMonth()] + ' ' + state.viewMonth.getFullYear();
    document.getElementById('buyPrevMonth').classList.toggle('disabled', state.viewMonth <= minMonth);
    document.getElementById('buyNextMonth').classList.toggle('disabled', state.viewMonth >= maxMonth);

    var grid = document.getElementById('buyDaysGrid');
    grid.innerHTML = '';
    DOW.forEach(function (d) {
      var h = document.createElement('div');
      h.className = 'buy-dow-header';
      h.textContent = d;
      grid.appendChild(h);
    });

    var firstOfMonth = new Date(state.viewMonth.getFullYear(), state.viewMonth.getMonth(), 1);
    var daysInMonth = new Date(state.viewMonth.getFullYear(), state.viewMonth.getMonth() + 1, 0).getDate();
    var leadEmpty = (firstOfMonth.getDay() + 6) % 7;

    for (var i = 0; i < leadEmpty; i++) {
      var e = document.createElement('div');
      e.className = 'buy-day-cell buy-day-cell empty';
      grid.appendChild(e);
    }

    for (var day = 1; day <= daysInMonth; day++) {
      (function (day) {
        var d = new Date(state.viewMonth.getFullYear(), state.viewMonth.getMonth(), day);
        var cell = document.createElement('button');
        cell.type = 'button';
        cell.textContent = day;
        var weekday = (d.getDay() + 6) % 7; // 0=пн ... 6=вс, совпадает с Python weekday()
        var isPast = d <= today;
        var isDayOff = !(weekday in scheduleForMode(state.bookingMode));
        var unavailable = isPast || isDayOff;
        cell.className = 'buy-day-cell ' + (unavailable ? 'disabled' : 'available');
        cell.disabled = unavailable;
        cell.setAttribute('aria-label', day + ' ' + MONTHS[d.getMonth()]);
        if (!unavailable) {
          cell.addEventListener('click', function () { selectBookingDay(d, cell); });
        }
        grid.appendChild(cell);
      })(day);
    }
  }

  document.getElementById('buyPrevMonth').addEventListener('click', function () {
    var today = new Date(); today.setHours(0,0,0,0);
    var minMonth = startOfMonth(today);
    var prev = new Date(state.viewMonth.getFullYear(), state.viewMonth.getMonth() - 1, 1);
    if (prev < minMonth) return;
    state.viewMonth = prev;
    renderBookingMonth();
  });
  document.getElementById('buyNextMonth').addEventListener('click', function () {
    var today = new Date();
    var maxMonth = new Date(today.getFullYear(), today.getMonth() + 6, 1);
    var next = new Date(state.viewMonth.getFullYear(), state.viewMonth.getMonth() + 1, 1);
    if (next > maxMonth) return;
    state.viewMonth = next;
    renderBookingMonth();
  });

  async function selectBookingDay(d, cell) {
    document.querySelectorAll('#buyDaysGrid .buy-day-cell').forEach(function (c) { c.classList.remove('active'); });
    cell.classList.add('active');

    var dateIso = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
    state.bookingDate = dateIso;
    state.bookingDateLabel = d.getDate() + ' ' + MONTHS[d.getMonth()];
    state.bookingTimeBA = null;

    var weekday = (d.getDay() + 6) % 7;
    var allSlots = scheduleForMode(state.bookingMode)[weekday] || [];

    var slotsLabel = document.getElementById('buySlotsLabel');
    if (slotsLabel) {
      slotsLabel.textContent = state.bookingMode === 'in_person'
        ? 'Время (Буэнос-Айрес)' : 'Время (МСК)';
    }

    var wrap = document.getElementById('buySlotsWrap');
    wrap.innerHTML = '<div class="buy-empty-slots">Проверяю занятость…</div>';

    var taken = [];
    try {
      var res = await fetch(API_BASE + '/api/slots?date=' + dateIso);
      if (res.ok) {
        var data = await res.json();
        taken = data.taken || [];
      }
    } catch (e) {
      console.warn('Не удалось получить занятость слотов:', e);
    }

    var free = allSlots.filter(function (t) { return taken.indexOf(t) === -1; });

    if (!free.length) {
      wrap.innerHTML = '<div class="buy-empty-slots">На этот день свободного времени нет.</div>';
      return;
    }

    wrap.innerHTML = '';
    var g = document.createElement('div');
    g.className = 'buy-slots-grid';
    free.forEach(function (t) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'buy-slot-btn';
      btn.textContent = clientTimeLabel(dateIso, t, state.bookingMode) + tzSuffix(state.bookingMode);
      btn.addEventListener('click', function () {
        Array.prototype.forEach.call(g.children, function (c) { c.classList.remove('active'); });
        btn.classList.add('active');
        state.bookingTimeBA = t;
        showBookingDetails();
      });
      g.appendChild(btn);
    });
    wrap.appendChild(g);
  }

  async function showBookingDetails() {
    if (window.siteStep) siteStep('site_slot');
    document.getElementById('buyBookingDay').classList.add('buy-hidden');
    document.getElementById('buyBookingDetails').classList.remove('buy-hidden');

    var when = clientTimeLabel(state.bookingDate, state.bookingTimeBA, state.bookingMode);
    document.getElementById('buyBookingSummary').innerHTML =
      '<b>' + state.bookingDateLabel + ', ' + when + tzSuffix(state.bookingMode) + '</b>'
      + (state.bookingMode === 'in_person'
          ? '<br><span style="font-size:12px;color:var(--text-soft);">Время местное, аргентинское. Адрес пришлю после оплаты.</span>'
          : '');

    document.getElementById('buyDot2').classList.add('done');

    resetCurrencyButtons('buyCurrencyRowBooking');
    document.getElementById('buyEmailBooking').value = '';
    document.getElementById('buyErrorBooking').textContent = '';
    var info = await findProductInfo(state.productKey);
    updateBookingPrice(info);
    updateBookingButtonState();
  }

  document.getElementById('buyBackToDayLink').addEventListener('click', function () {
    document.getElementById('buyBookingDetails').classList.add('buy-hidden');
    document.getElementById('buyBookingDay').classList.remove('buy-hidden');
    document.getElementById('buyDot2').classList.remove('done');
  });

  function updateBookingPrice(info) {
    var price = state.currency === 'RUB' ? info.price_rub : info.price_usd;
    var symbol = state.currency === 'RUB' ? '₽' : '$';
    var approx = (state.currency === 'RUB' && info.price_is_estimate) ? '≈' : '';
    document.getElementById('buyPriceBooking').textContent = approx + price + symbol;
  }

  document.getElementById('buyCurrencyRowBooking').addEventListener('click', async function (e) {
    var btn = e.target.closest('.buy-choice-btn');
    if (!btn) return;
    state.currency = btn.dataset.currency;
    resetCurrencyButtons('buyCurrencyRowBooking');
    var info = await findProductInfo(state.productKey);
    updateBookingPrice(info);
  });

  function updateBookingButtonState() {
    var email = document.getElementById('buyEmailBooking').value.trim();
    var valid = EMAIL_RE.test(email);
    document.getElementById('buyPayBookingBtn').disabled = !valid;
  }

  document.getElementById('buyEmailBooking').addEventListener('input', function () {
    document.getElementById('buyErrorBooking').textContent = '';
    updateBookingButtonState();
  });

  document.getElementById('buyPayBookingBtn').addEventListener('click', async function () {
    var email = document.getElementById('buyEmailBooking').value.trim();
    if (!EMAIL_RE.test(email)) {
      document.getElementById('buyErrorBooking').textContent = 'Проверь email, похоже на опечатку.';
      return;
    }
    await submitOrder({
      email: email,
      product: state.productKey,
      currency: state.currency,
      booking_date: state.bookingDate,
      booking_time: state.bookingTimeBA,
      source: 'site_pricing',
    });
  });

  // ── Отправка заказа и переход на оплату ─────────────────────────────
  async function submitOrder(payload) {
    var isBooking = !!payload.booking_date;
    var btnId = isBooking ? 'buyPayBookingBtn' : 'buyPaySimpleBtn';
    var errId = isBooking ? 'buyErrorBooking' : 'buyErrorSimple';
    var btn = document.getElementById(btnId);
    btn.disabled = true;
    btn.textContent = 'Секунду…';

    try {
      var res = await fetch(API_BASE + '/api/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      var data = await res.json();

      if (!res.ok) {
        var msg = 'Что-то пошло не так. Попробуй ещё раз или напиши напрямую.';
        if (data.error === 'slot_taken') {
          msg = 'Это время только что заняли. Выбери другое.';
          // Возвращаем на выбор времени заново
          document.getElementById('buyBookingDetails').classList.add('buy-hidden');
          document.getElementById('buyBookingDay').classList.remove('buy-hidden');
        }
        document.getElementById(errId).textContent = msg;
        btn.disabled = false;
        btn.textContent = isBooking ? 'Перейти к оплате' : 'Оплатить';
        return;
      }

      // Успех — показываем экран успеха, затем уводим на оплату.
      if (window.siteStep) siteStep(isBooking ? 'site_order' : 'site_course');
      document.getElementById('buyStepSimple').classList.add('buy-hidden');
      document.getElementById('buyStepBooking').classList.add('buy-hidden');
      document.getElementById('buySteps').classList.add('buy-hidden');
      document.getElementById('buyStepSuccess').classList.remove('buy-hidden');
      document.getElementById('buySuccessText').textContent =
        'Сейчас откроется страница оплаты Lava.top.';

      var payUrl = data.payment_url || '';
      var okBox = document.getElementById('buyStepSuccess');
      var okText = document.getElementById('buySuccessText');
      if (!/^https:\/\/([a-z0-9-]+\.)*lava\.top\//.test(payUrl)) {
        var lava = LAVA_PAGES[payload.product];
        if (lava) {
          payUrl = lava[payload.currency] || lava.USD;
        } else {
          okText.textContent = 'Время выбрано. Сейчас откроется мой Telegram: напиши, и я пришлю ссылку на оплату.';
          var oldGo = document.getElementById('buyGoPay'); if (oldGo) oldGo.style.display = 'none';
          var oldNote = document.getElementById('buyGoNote'); if (oldNote) oldNote.style.display = 'none';
          setTimeout(function () { window.location.href = 'https://telegram.me/RifatAiupov'; }, 1200);
          return;
        }
      }
      // Оплата идёт на отдельной странице Lava.top: держим экран, чтобы
      // человек знал про тот же email, и уводим по кнопке.
      okBox.querySelector('h3').textContent = 'Остался один шаг';
      okText.textContent = 'На странице Lava.top введи тот же email: ' + payload.email + '. Так я найду твою оплату и подтвержу запись.';
      var go = document.getElementById('buyGoPay');
      if (!go) {
        go = document.createElement('a');
        go.id = 'buyGoPay';
        go.className = 'buy-primary-btn';
        okBox.appendChild(go);
        var note = document.createElement('p');
        note.className = 'buy-note';
        note.id = 'buyGoNote';
        note.appendChild(document.createTextNode('Не получается оплатить? '));
        var tg = document.createElement('a');
        tg.href = 'https://telegram.me/RifatAiupov';
        tg.textContent = 'Напиши мне в Telegram';
        note.appendChild(tg);
        okBox.appendChild(note);
      }
      go.style.display = '';
      var goNote = document.getElementById('buyGoNote'); if (goNote) goNote.style.display = '';
      go.href = payUrl;
      go.textContent = 'Оплатить ' + document.getElementById('buyPriceBooking').textContent.replace(/^(≈?)(\d+)₽$/, '$1$2 ₽').replace(/^(\d+)\$$/, '$$$1') + ' на Lava.top';
      go.onclick = function () { if (window.siteStep) siteStep('site_pay'); try { track('InitiateCheckout', { content_name: payload.product, value: payload.product === 'site_deep_review' ? 90 : 9, currency: 'USD' }); } catch (e) {} };
    } catch (e) {
      console.error('Ошибка отправки заказа:', e);
      document.getElementById(errId).textContent =
        'Не удалось связаться с сервером. Проверь интернет или напиши напрямую.';
      btn.disabled = false;
      btn.textContent = isBooking ? 'Перейти к оплате' : 'Оплатить';
    }
  }
})();

(function(){
  var FB='https://app.lava.top/products/ed5a6dc1-b672-4568-945f-043a38a3d152/494a58ac-f6f4-4809-ae29-e215d697327e?currency=USD';var src='';
  var box=function(){return document.getElementById('startPick')};
  window.openStart=function(from){
    src=from||'';var p=box();if(!p)return true;
    try{track('Lead',{content_name:'start_'+src})}catch(e){}
    if(window.siteStep)siteStep('site_start');
    if(window.warmBuy)warmBuy();p.hidden=false;document.documentElement.style.overflow='hidden';
    var b=p.querySelector('.pick__opt');if(b)b.focus();
    return false;
  };
  window.closeStart=function(){var p=box();if(p)p.hidden=true;document.documentElement.style.overflow='';};
  window.pickStart=function(mode){
    closeStart();
    try{track('Lead',{content_name:'start_'+mode})}catch(e){}
    if(typeof openBuyModal!=='function'){location.href='https://telegram.me/RifatAiupov';return;}
    if(mode==='online')openBuyModal('site_mini_review','Первый приём онлайн, 30 минут',FB);
    else openBuyModal('site_in_person','Первый приём очно, 30 минут',FB);
  };
  document.addEventListener('keydown',function(e){if(e.key==='Escape')closeStart()});
  if(/[?&]book=1(&|$)/.test(location.search))setTimeout(function(){window.openStart('app')},700);
  document.addEventListener('click',function(e){if(e.target&&e.target.id==='startPick')closeStart()});
})();

/* Ближайшее свободное время: онлайн-расписание из окна записи (WEEKLY_SCHEDULE_BA), занятость из /api/slots. */
(function(){
  var ON={0:['11:30','12:00','13:00'],1:['11:30','12:00','13:00'],2:['09:00','12:00','13:00'],3:['11:30','12:00','13:00'],4:['09:00','12:00','13:00'],6:['11:30','12:00','13:00']};
  var DOW=['пн','вт','ср','чт','пт','сб','вс'];
  var MON=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
  var els=[document.getElementById('kSlots'),document.getElementById('kSlotsHero')].filter(Boolean);
  if(!els.length||!window.fetch)return;
  var ba=new Date(Date.now()-3*3600e3);
  var days=[];
  for(var i=1;i<=7;i++){
    var d=new Date(Date.UTC(ba.getUTCFullYear(),ba.getUTCMonth(),ba.getUTCDate()+i));
    var wd=(d.getUTCDay()+6)%7;
    var t=(ON[wd]||[]).slice();
    if(t.length)days.push({d:d,wd:wd,t:t,iso:d.toISOString().slice(0,10)});
  }
  Promise.all(days.map(function(x){
    return fetch('https://api.rifataiupov.com/api/slots?date='+x.iso).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){x.free=x.t.filter(function(h){return (j.taken||[]).indexOf(h)<0});});
  })).then(function(){
    var total=0,first=null;
    days.forEach(function(x){total+=x.free.length;if(!first&&x.free.length)first={x:x,h:x.free[0]};});
    if(!first)return;
    var p=first.h.split(':'),mh=(+p[0]+6)%24;
    var when=DOW[first.x.wd]+', '+first.x.d.getUTCDate()+' '+MON[first.x.d.getUTCMonth()]+', '+(mh<10?'0':'')+mh+':'+p[1]+' по Москве';
    var txt=(total<=9?'На ближайшие 7 дней свободно '+total+' '+(total%10==1&&total!=11?'окно':(total%10>=2&&total%10<=4&&(total<12||total>14)?'окна':'окон'))+'. ':'')+'Ближайшее: '+when+'.';
    els.forEach(function(e){e.textContent=txt;e.hidden=false;});
  }).catch(function(){});
})();

document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.yt');if(!b)return;var f=document.createElement('iframe');f.src='https://www.youtube.com/embed/'+b.getAttribute('data-yt')+'?autoplay=1&playsinline=1&rel=0';f.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';f.setAttribute('allowfullscreen','');f.title='Видеоотзыв';b.replaceWith(f);if(window.track)try{track('ViewContent',{content_name:'video_review'})}catch(x){}});
