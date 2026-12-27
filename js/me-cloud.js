// Вход в программу по почте, 25.12.2026: одна программа на всех телефонах и в иконке на iPhone (у Safari и у иконки раздельная память).
// До согласия и кода на сервер не уходит ничего. Фото не уходят никогда. Сервер: api/cabinet.js.
import { esc, toast } from './app.js';
import { track } from './track.js';
import { LANG } from './i18n.js';
export const ME_CONSENT = '2026-12-25';
const LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }, del: k => { try { localStorage.removeItem(k); } catch (e) {} } };
const read = () => { try { const o = JSON.parse(LS.get('bp_me') || 'null'); return o && o.token ? o : null; } catch (e) { return null; } }, save = o => LS.set('bp_me', JSON.stringify(o));
// срок входа вышел, а копия на сервере осталась: помним это, чтобы не сказать «удалено», пока она цела
const expire = o => save({ token: '', mail: o.mail, stale: true }), stale = () => { try { return !!(JSON.parse(LS.get('bp_me') || 'null') || {}).stale; } catch (e) { return false; } };
export const meMail = () => (read() || {}).mail || '';
const api = (a, o = {}) => fetch('/api/cabinet' + (a ? '?a=' + a : ''), { cache: 'no-store', ...o, headers: { ...(o.body ? { 'Content-Type': 'text/plain' } : {}), ...(o.tok ? { 'x-me-token': o.tok } : {}) } });
let openP = null; export const meOpen = () => openP ||= api('open').then(r => r.ok ? r.json() : null).then(j => !!(j && j.open)).catch(() => { openP = null; return false; });
/** Отправить изменения и забрать чужие. get(): кабинет телефона или null, adopt(o): объединить. Возвращает true, если на телефоне что-то добавилось. */
let busy = false, pulled = 0;
export async function syncMe(get, adopt) {
  const o = read(); if (!o || busy) return false; busy = true; let changed = false;
  try { for (let i = 0; i < 3; i++) { const cab = get(), h = cab ? JSON.stringify(cab) : '';
    if (h && h !== o.last) { const r = await api('save', { method: 'POST', tok: o.token, body: JSON.stringify({ rev: o.rev || 0, cabinet: cab }) }), j = await r.json().catch(() => ({}));
      if (r.status === 401) { expire(o); toast('Войдите по почте ещё раз'); return changed; }
      if (r.status === 409) { o.rev = j.rev; if (j.cabinet) { adopt(j.cabinet); changed = true; } continue; }
      if (!r.ok) return changed; o.rev = j.rev; o.last = h; if (read()) save(o); return changed; }
    if (Date.now() - pulled < 60e3) return changed; pulled = Date.now();
    const r = await api('', { tok: o.token }); if (!r.ok) { if (r.status === 401) expire(o); return changed; } const j = await r.json(); if (j.rev === (o.rev || 0) || !j.cabinet) return changed;
    adopt(j.cabinet); changed = true; o.rev = j.rev; const n = get(); o.last = JSON.stringify(j.cabinet) === JSON.stringify(n) ? JSON.stringify(n) : ''; if (read()) save(o); if (o.last) return changed; } }
  catch (e) { /* нет интернета: отправим при следующем открытии */ } finally { busy = false; } return changed; }
export const meOut = () => LS.del('bp_me');
/** Удалить копию на сервере: 'ok' только после подтверждения сервера (или копии нет), 'login' нужен новый вход, 'fail' нет связи. */
export async function meDelete() { const o = read(); if (!o) return stale() ? 'login' : 'ok'; try { const r = await api('', { method: 'DELETE', tok: o.token }); if (r.status === 401) { expire(o); return 'login'; } if (!r.ok) return 'fail'; LS.del('bp_me'); return 'ok'; } catch (e) { return 'fail'; } }
/** Окно входа: почта → код. done({cabinet}) вызывается после входа; ошибка 'cancel' из done отменяет вход. */
export function loginSheet(sheet, { done, save: saving }) {
  track('me_open', null, false); let mail = '';
  const d = sheet('<div id="mebox"></div>'), box = d.querySelector('#mebox'), err = t => { const e = box.querySelector('#meerr'); e.textContent = t; e.hidden = !t; }, field = 'width:100%;height:56px;font-size:18px;margin-top:6px';
  const s1 = () => { box.innerHTML = `<h2 style="font-size:24px;line-height:1.2">${saving ? 'Сохранить на почту' : 'Войти по почте'}</h2><p style="font-size:16px;line-height:1.45;margin-top:8px">Пришлём код из 6 цифр, пароль не нужен. Программа откроется на любом телефоне${/iPhone|iPad/.test(navigator.userAgent) ? ' и в иконке на экране' : ''}.</p>
      <form id="mef" novalidate style="margin-top:14px"><label for="mee" style="font-size:16px;font-weight:600">Ваша почта</label><input id="mee" class="field" type="email" name="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" value="${esc(mail)}" style="${field}">
      <label class="row" style="gap:12px;align-items:flex-start;margin-top:14px;font-size:15px;line-height:1.45;cursor:pointer"><input type="checkbox" class="check" id="mec" style="flex:none"><span>Согласен хранить на сервере мои замеры осанки, отметки занятий и ответы о самочувствии. Фото не отправляются. <a href="/privacy#cabinet" target="_blank" rel="noopener">Подробнее</a></span></label>
      <p id="meerr" role="alert" style="font-size:15px;color:var(--over-t);margin-top:10px" hidden></p><button class="btn" id="meb" style="margin-top:14px">Прислать код</button></form><button class="btn ghost" data-close style="border:0;margin-top:4px">Не сейчас</button>`;
    box.querySelector('#mec').onchange = box.querySelector('#mee').oninput = () => err('');
    box.querySelector('#mef').onsubmit = async e => { e.preventDefault(); mail = box.querySelector('#mee').value.trim(); if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(mail)) return err('Проверьте адрес, например anna@mail.com'); if (!box.querySelector('#mec').checked) return err('Поставьте галочку: без согласия хранить нельзя');
      const b = box.querySelector('#meb'); b.disabled = true; b.textContent = 'Отправляем…'; err('');
      try { const r = await api('code', { method: 'POST', body: JSON.stringify({ email: mail, consent: ME_CONSENT, l: LANG }) }), j = await r.json().catch(() => ({})); if (!r.ok && !(r.status === 429 && /минут/.test(j.error || ''))) throw new Error(j.error || 'Не получилось. Попробуйте позже'); s2(); }
      catch (x) { err(/fetch|network|load failed/i.test(x.message) ? 'Нет связи. Проверьте интернет' : x.message); b.disabled = false; b.textContent = 'Прислать код'; } }; };
  const s2 = () => { box.innerHTML = `<h2 style="font-size:24px;line-height:1.2">Введите код из письма</h2><p style="font-size:16px;line-height:1.45;margin-top:8px">Отправили на <b>${esc(mail)}</b>. Обычно приходит за минуту. Нет письма, посмотрите в «Спаме».</p>
      <form id="mef" novalidate style="margin-top:14px"><label for="mek" style="font-size:16px;font-weight:600">Код, 6 цифр</label><input id="mek" class="field" type="text" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxlength="6" style="${field};font-size:28px;letter-spacing:8px;text-align:center">
      <p id="meerr" role="alert" style="font-size:15px;color:var(--over-t);margin-top:10px" hidden></p><button class="btn" id="meb" style="margin-top:14px">Войти</button></form><button class="btn ghost" id="meback" style="border:0;margin-top:4px">Другая почта или новый код</button>`;
    const i = box.querySelector('#mek'), f = box.querySelector('#mef'); i.focus(); let run = false; i.oninput = () => { i.value = i.value.replace(/\D/g, '').slice(0, 6); if (i.value.length === 6) f.requestSubmit ? f.requestSubmit() : f.onsubmit(new Event('submit')); }; box.querySelector('#meback').onclick = s1;
    f.onsubmit = async e => { e.preventDefault(); if (run) return; if (!/^\d{6}$/.test(i.value)) return err('В коде 6 цифр'); run = true; const b = box.querySelector('#meb'); b.disabled = true; b.textContent = 'Входим…'; err('');
      try { const r = await api('login', { method: 'POST', body: JSON.stringify({ email: mail, code: i.value }) }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Не получилось. Попробуйте позже');
        d.remove(); try { await done(j); } catch (x) { if (x && x.message === 'cancel') return; throw x; } if (!save({ token: j.token, mail, rev: j.rev || 0, last: '' })) toast('Телефон не дал сохранить вход'); track('me_login', { c: j.cabinet ? 'back' : 'new' }, false); pulled = Date.now(); d._ok && d._ok(); }
      catch (x) { run = false; if (!box.isConnected) return toast(x.message); err(/fetch|network|load failed/i.test(x.message) ? 'Нет связи. Проверьте интернет' : x.message); b.disabled = false; b.textContent = 'Войти'; i.select(); } }; };
  s1(); return d;
}
