// Страница для специалистов /pro: тот же index.html, но со своими заголовком, описанием и адресом для поиска и предпросмотра ссылок (25.12.2026).
// Собирается в public/pro.html из scripts/fetch-assets.mjs. Какой экран показать, решает js/app.js по адресу.
const HEAD = {
 "title": "<title>BodyPassport: осанка в цифрах по 4 фото для специалистов</title>",
 "desc": "<meta name=\"description\" content=\"Тест осанки по четырём фото для тренеров, реабилитологов и массажистов. Наклоны и смещения головы, плеч и таза в цифрах, 3D‑фигура в позе клиента, отчёт с вашим именем и «до и после». Работает в браузере телефона.\">",
 "ogt": "<meta property=\"og:title\" content=\"BodyPassport: осанка в цифрах для вас, в 3D для клиента\">",
 "ogd": "<meta property=\"og:description\" content=\"Четыре фото клиента, через пять минут цифры по осанке, 3D‑фигура и отчёт с вашим именем. 7 дней PRO бесплатно.\">",
 "ld": "<script type=\"application/ld+json\">{\"@context\":\"https://schema.org\",\"@type\":\"SoftwareApplication\",\"name\":\"BodyPassport\",\"url\":\"https://bodypassport.app/pro\",\"applicationCategory\":\"HealthApplication\",\"operatingSystem\":\"Web, iOS, Android\",\"inLanguage\":\"ru\",\"description\":\"Тест осанки по четырём фото для тренеров, реабилитологов и массажистов: наклоны и смещения головы, плеч и таза в цифрах, 3D-фигура в позе клиента, отчёт клиенту с именем специалиста и сравнение «до и после». Это не диагноз и не медицинское заключение.\",\"offers\":[{\"@type\":\"Offer\",\"name\":\"Free\",\"price\":\"0\",\"priceCurrency\":\"USD\"},{\"@type\":\"Offer\",\"name\":\"PRO\",\"price\":\"9\",\"priceCurrency\":\"USD\",\"description\":\"в месяц\"}],\"author\":{\"@type\":\"Person\",\"name\":\"Рифат Аюпов\",\"jobTitle\":\"Биомеханик, кинезиотерапевт\"}}</script>"
};
const RE = { title: /<title>.*?<\/title>/s, desc: /<meta name="description"[^>]*>/, ogt: /<meta property="og:title"[^>]*>/, ogd: /<meta property="og:description"[^>]*>/, ld: /<script type="application\/ld\+json">.*?<\/script>/s };
import { readFileSync } from 'node:fs';
export function proPage(html) {
  html = html.replace(/<main class="seo">.*?<\/main>/s, () => readFileSync(new URL('./pro-seo.html', import.meta.url), 'utf8').trim());
  for (const k in RE) { if (!RE[k].test(html)) throw new Error('pro.html: в index.html нет ' + k); html = html.replace(RE[k], () => HEAD[k]); }
  return html.replace('<meta property="og:url" content="https://bodypassport.app/">', '<meta property="og:url" content="https://bodypassport.app/pro">')
    .replace('<link rel="canonical" href="https://bodypassport.app/">', '<link rel="canonical" href="https://bodypassport.app/pro">').replace(/<link rel="alternate" hreflang[^>]*>/g, '').replace('img/og-home.jpg', 'img/og-pro.jpg').replace('content="#4273C0"', 'content="#161617"');
}
