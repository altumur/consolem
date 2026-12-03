/* Прототип 124: показ «Чем прототип отличается от index.html» — одна модель правки (запрос ngp 134154Z).
   Тема для движка assets/tour.js. Файл подключён до assets/tour-demos.js: там в конце Tour.start().
   Тему запускают из раздела «Обучение»: она там первая. */
const t124q = (sel) => () => document.querySelector(sel);
const t124text = (sel, re) => () => [...document.querySelectorAll(sel)].find((e) => re.test(e.textContent));
const t124when = (cond, at) => () => (cond() ? at() : null);
// Ждать условия дольше, чем движок ждёт элемент шага (около 5 с): очередь «Применить всё» идёт по камере за раз
const t124wait = (cond, ms = 30000) => async () => { for (let t = 0; t < ms && !cond(); t += 100) await new Promise((r) => setTimeout(r, 100)); };

Tour.add({
  id: "draft124",
  title: "Чем прототип 124 отличается от index.html",
  why: "В прототипе одна модель правки: ничего не уходит на сервер без «Применить», а чужая правка видна в плане.",
  steps: (() => {
    const q = t124q, byText = t124text, when = t124when;
    // Камеры учебного набора по ID: «Главный вход» и «Парковка», один сервер. Склад дерева грузится по папкам,
    // поэтому показ их дочитывает (hwEnsure), а не ищет среди уже загруженных
    const CAM_A = "30000013-0000-4000-8000-000000000000", CAM_B = "30000038-0000-4000-8000-000000000000";
    const camA = () => find(CAM_A)?.n, camB = () => find(CAM_B)?.n;
    const row = (n) => () => n() && document.querySelector(`#tree .n[data-pick="${n().id}"]`);
    const nameInp = q('input[data-df="Имя"]');
    const planBtn = byText("#cardFoot button", /^Показать план/);
    // Поле имени в дереве: открыть и очистить. Движок дописывает буквы к значению поля
    const treeRename = (n) => () => {
      ctxRename(n().id, "name");
      // Пустой черновик поля: дерево может перерисоваться после выбора, поле остаётся пустым
      treeRenameDraft = { id: n().id, field: "name", v: "" };
      renderTree();
      const el = document.querySelector(".nm-inp");
      if (el) el.value = "";
    };
    const treeCommit = () => {
      const el = document.querySelector(".nm-inp");
      if (el && treeRenameId) commitTreeRename(treeRenameId, el.value);
    };
    const conflict = () => typeof cardDiff === "function" && cardDiff().some((x) => x.srvId);
    return [
      { ch: { id: "one-name", title: "Дерево и карточка правят одно имя", why: "В index.html имя из дерева сразу уходит на сервер, а черновик карточки его скрывает. В прототипе обе правки — в одном черновике." },
        say: "Откроем камеру и изменим имя в карточке. Как и в index.html, правка карточки ждёт «Применить».",
        before: async () => {
          goApp("hw"); await hwEnsure([CAM_A, CAM_B]); pick(CAM_A, { force: true }); goTab("gen");
          if (typeof csEditSet === "function") csEditSet(camA().id, "ident", true);
          paint();
          const el = nameInp();
          if (el) el.value = "";
        },
        at: nameInp, act: "type", text: "Вход — карточка" },
      { say: "Теперь переименуем ту же камеру в дереве. В index.html это имя сразу ушло бы на сервер, а карточка показала бы своё имя и при «Применить» затёрла бы его.",
        before: treeRename(camA), at: q(".nm-inp"), act: "type", text: "Вход — дерево" },
      { say: "Здесь имя из дерева легло в тот же черновик. Курсив значит: имя ещё не применено. На сервере у камеры прежнее имя.",
        before: treeCommit, at: () => row(camA)()?.querySelector(".nm-draft") },
      { say: "Карточка показывает то же имя. Правка одна, а не две.", before: () => paint(), at: nameInp },

      { ch: { id: "conflict", title: "Чужая правка не теряется", why: "В index.html план показывает «было → станет» и молча затирает правку коллеги. В прототипе план показывает и значение на сервере." },
        say: "Пусть в это время коллега переименует эту камеру на сервере. Кнопка показа делает это вместо коллеги.",
        before: () => cardFootRefresh?.(), at: q("[data-demo-other]"), act: "click" },
      { say: "Имя на сервере изменилось, а моя правка осталась в черновике. Откроем план.", at: when(conflict, planBtn), act: "click" },
      { say: "План показывает три значения: что было, когда вы начали правку, что сейчас на сервере и что станет. Строку с расхождением «Применить» не отправит, пока вы не выберете.",
        at: q("#bmodal [data-plan-conf-note]") },
      { say: "Выберем «Оставить моё». Решение принимает человек, а не порядок запросов.", at: q("#bmodal [data-srv-keep]"), act: "click" },
      { say: "Расхождения больше нет. Применим позже, вместе с правками других камер.", at: when(() => !conflict(), q("#bmodal [data-plan-apply]")) },

      { ch: { id: "tab-draft", title: "Один черновик на вкладку", why: "В index.html уход на другой объект спрашивает, сбросить ли правки. В прототипе правки ждут, а «Применить всё» отправляет их вместе." },
        say: "Перейдём на другую камеру. index.html спросил бы, что сделать с правками. Здесь вопроса нет: правки первой камеры ждут в черновике.",
        before: () => closeBulkModal(), at: row(camB), act: "click" },
      { say: "У первой камеры в дереве метка «не применено».", at: when(() => sel === camB().id, () => row(camA)()?.querySelector(".draft-chip")) },
      { say: "Переименуем и вторую камеру в дереве.", before: treeRename(camB), at: q(".nm-inp"), act: "type", text: "Парковка — черновик" },
      { say: "Подвал карточки называет все объекты с правками. Откроем все правки вкладки.",
        before: () => { treeCommit(); cardFootRefresh?.(); }, at: q("#cardFoot [data-draft-all]"), act: "click" },
      { say: "Все правки вкладки — в одном плане. «Применить всё» отправит их по очереди.", at: q("#bmodal [data-plan-apply-all]"), act: "click" },
      { say: "Консоль применяет правки по одной камере. Каждая строка плана проходит сверку с сервером.",
        at: when(() => draftAllBusy || !draftAllRows().length, row(camA)) },
      { say: "Готово: обе камеры на сервере. Итог: без «Применить» ничего не уходит на сервер, чужая правка видна в плане, а правки разных объектов ждут в одном черновике вкладки.",
        before: t124wait(() => !draftAllBusy && !draftAllRows().length), at: when(() => !draftAllBusy && !draftAllRows().length, row(camB)) },
    ];
  })(),
});

