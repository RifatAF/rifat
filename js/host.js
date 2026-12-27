// Один адрес на всех, 27.12.2026. У bodypassport.app и www.bodypassport.app раздельная память браузера: человек занимался на одном адресе,
// открыл напоминание с другим и видел пустую программу. С www уводим на основной адрес, если на нем ничего не сохранено.
(function () { try { if (location.hostname !== 'www.bodypassport.app' || /tgWebApp|tgAuthResult|tgauth/.test(location.href) || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches) return;
  var mine = /^bp_(quick|done|nt|acc|mode|reports|inv|tests|results|cnt_|me|stats)/, k = 0; for (var i = 0; i < localStorage.length; i++) if (mine.test(localStorage.key(i))) k++;
  if (!k) location.replace('https://bodypassport.app' + location.pathname + location.search + location.hash); } catch (e) {} })();
