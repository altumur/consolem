/* Выражения инструментов на CDP (Runtime.evaluate, Page.addScriptToEvaluateOnNewDocument) — через мост имён набора
   (assets/app-scope.js, docs/esm-plan.md, шаг 4). В ES-модулях имена набора не глобальные: «sel», «pick(…)», «can = …»
   в выражении инструмента берутся только через мост. Инструмент оборачивает каждый свой код страницы в inScope(код).

   Посредник ленивый: обращается к window.appScope в момент обращения к имени, а не при входе в «with». Так годится и код,
   который ставится до скриптов страницы (замер check_perf), и страница без моста (цельный прототип): там посредник пуст,
   имена берёт глобальная область, как раньше. Запись «x = v» — через мост, то есть через сеттер владельца xSet. */
export const SCOPE =
  "new Proxy(Object.create(null), {" +
  " has: (_, n) => !!window.appScope && n in window.appScope," +
  " get: (_, n) => window.appScope[n]," +
  " set: (_, n, v) => { window.appScope[n] = v; return true; } })";

// Код страницы в мосте. Значение последней инструкции остаётся значением кода: Runtime.evaluate вернёт его, как раньше
export const inScope = (code) => `with (${SCOPE}) {\n${code}\n}`;

// Ожидание приложения — то же, что у обвязки и обучения: appWait() моста (готовность моста, затем window.appReady).
// Сразу после перехода страницы скрипты могут быть ещё не выполнены: сначала ждём, когда появится appWait (или
// window.appReady у страницы без моста). Для Runtime.evaluate с awaitPromise
export const APP_WAIT =
  "new Promise((ok, no) => { let n = 0; const t = setInterval(() => {" +
  " if (window.appWait || window.appReady) { clearInterval(t); ok(window.appWait ? window.appWait() : window.appReady); }" +
  " else if (++n > 1200) { clearInterval(t); no(new Error('страница не поставила appWait и appReady за 60 с')); } }, 50); })";
