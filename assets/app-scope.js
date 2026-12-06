/* Мост имён набора (docs/esm-plan.md, решение Э3, шаг 4) — для кода вне набора: сценарии tests/ui-*.js и их обвязка,
   обучение assets/tour-demos.js, выражения инструментов на CDP (tools/page_eval.mjs). Такой код пишет
   «with (appScope) { … }» или «appScope.имя». В ES-модулях имена набора не глобальные: мост — единственный путь к ним.
   - Чтение имени набора — живое значение.
   - Запись «x = v» — через сеттер владельца xSet(v) (решение Э2), подмена функции «toast = f» — через toastSet (Э6).
     Сеттера нет (const, function, let без сеттера) — ошибка с текстом, а не молчание.
   - Имени нет на странице (тег карточки убран) — «typeof x» даёт "undefined", как без моста.
   Откуда мост берёт имена:
   - модули (после шага 6): пространства имён тегов script[type=module] — import() того же адреса даёт тот же экземпляр
     модуля; без eval, поэтому и под CSP «script-src 'self'» (стенд WebUI);
   - обычные скрипты под tools/check_ui.py: список имён window.UI_SET_NAMES, значения — через (0, eval). Так сценарии
     уже сейчас идут через мост и подчиняются его правилам: запись без сеттера — ошибка;
   - иначе (обычная страница, ?selftest, WebUI на обычных скриптах): мост пуст, имена берёт глобальная область, как раньше.
   Готовность: DOMContentLoaded (у модулей — ещё их пространства имён). Модули выполняются отложенно, после обычных
   скриптов, поэтому до готовности имя набора через мост не читают: под check_ui такое чтение — ошибка, как будет у модулей.
   appWait() — ожидание приложения, одно для обвязки, обучения и инструментов, при обычных скриптах и при модулях:
   готовность моста, затем window.appReady (js/start.js). */
(() => {
  if (window.appScope) return;
  const ID = /^[A-Za-z_$][\w$]*$/;
  const names = Array.isArray(window.UI_SET_NAMES) ? new Set(window.UI_SET_NAMES) : null;
  const EMU = {};
  let ready = false, spaces = null;
  const known = new Map();
  const getters = new Map();
  const emuGet = (n) => {
    let g = getters.get(n);
    if (!g) getters.set(n, (g = (0, eval)(`() => ${n}`)));
    return g();
  };
  // Владелец имени: пространство модуля, EMU (обычные скрипты под check_ui) или null — имя не набора
  function owner(n) {
    if (typeof n !== "string" || !ID.test(n)) return null;
    if (known.has(n)) return known.get(n);
    let o = null;
    if (spaces) o = spaces.find((ns) => n in ns) || null;
    else if (names && names.has(n)) {
      if (!ready)
        throw new Error(`мост appScope: имя набора «${n}» прочитано до готовности страницы — у ES-модулей его ещё нет; ` +
          "читай его в функции, которую зовут после appWait() (docs/esm-plan.md, шаг 4)");
      try {
        emuGet(n);
        o = EMU;
      } catch (e) {
        if (!(e instanceof ReferenceError)) throw e; // имени нет на странице: тег карточки убран
      }
    }
    if (ready) known.set(n, o);
    return o;
  }
  // Пустой мост (обычные скрипты без списка имён): «with» пропускает имена в глобальную область, а прямое обращение
  // appScope.имя (окно iframe, обучение) берёт свойство window (функции и var набора), а let и const — через (0, eval),
  // как сценарий брал их прежде (aw.eval("asstMode")). Под CSP без eval такое чтение let — отказ браузера, как и прежде
  const empty = () => !names && !spaces;
  const emptyGet = (n) => {
    if (n in window || !ID.test(n)) return window[n];
    try {
      return emuGet(n);
    } catch (e) {
      if (e instanceof ReferenceError) return undefined;
      throw e;
    }
  };
  const value = (o, n) => (o === EMU ? emuGet(n) : o[n]);
  const scope = new Proxy(Object.create(null), {
    has: (_, n) => !!owner(n),
    get: (_, n) => {
      if (typeof n === "string" && empty()) return emptyGet(n);
      const o = owner(n);
      return o ? value(o, n) : undefined;
    },
    set: (_, n, v) => {
      if (empty()) {
        const f = emptyGet(n + "Set");
        if (typeof f !== "function") throw new Error(`мост appScope: запись в «${String(n)}» — нет сеттера ${String(n)}Set`);
        f(v);
        return true;
      }
      if (!owner(n)) throw new Error(`мост appScope: «${String(n)}» — не имя набора, писать через мост нечего`);
      const s = owner(n + "Set"), f = s && value(s, n + "Set");
      if (typeof f !== "function")
        throw new Error(`мост appScope: запись в «${n}» — у имени набора нет сеттера ${n}Set. В ES-модуле его не переписать: ` +
          "запись — в let или var через сеттер владельца рядом с объявлением, подмена функции — let с сеттером (docs/esm-plan.md, Э2 и Э6)");
      f(v);
      return true;
    },
    deleteProperty: (_, n) => {
      throw new Error(`мост appScope: имя набора «${String(n)}» не удаляют`);
    },
    defineProperty: (_, n) => {
      throw new Error(`мост appScope: «${String(n)}» не объявляют через мост`);
    },
  });
  const dom = new Promise((r) => (document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", () => r(), { once: true }) : r()));
  const scopeReady = dom
    .then(() => {
      const mods = [...document.querySelectorAll('script[type="module"][src]')];
      return mods.length ? Promise.all(mods.map((s) => import(s.src))).then((l) => { spaces = l; }) : null;
    })
    .then(() => { ready = true; });
  window.appScope = scope;
  window.appWait = () =>
    scopeReady.then(() => window.appReady || Promise.reject(new Error("страница не поставила window.appReady: пуск (js/start.js) не выполнился")));
})();
