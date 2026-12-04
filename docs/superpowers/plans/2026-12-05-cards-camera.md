# Карточка камеры в cards/ — план работ

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** вынести карточку объекта «камера» (`vms.camera/1`, с `vms.ptz/1`) из ядра в `cards/vms.camera.js` через точку регистрации `cardRegister`, так что без файла карточки страница работает, а камера показывается формой по схеме.

**Architecture:** экран `camera` остаётся в ядре (`SCREEN_OF_PROFILE`), карточка регистрирует вкладки и точки расширения (`tabs`, `tab`, `text`, `plan`, `ops`, `acts`, `frame`). Ядро зовёт код камеры только через функции чтения регистрации. Сначала подготовка инструментов, затем регистрация внутри ядра без смены поведения, затем перенос кода целыми объявлениями.

**Tech Stack:** классические скрипты в браузере (общая глобальная область), Python 3 (инструменты `tools/`), сценарии `tests/ui-*.js` в headless Chrome через `tools/check_ui.py`.

**Spec:** `docs/superpowers/specs/2026-12-05-cards-camera-design.md`

## Global Constraints

- Рабочий каталог — `.claude/worktrees/cards-camera`, ветка `cards-camera`. Git — с `GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=safe.directory GIT_CONFIG_VALUE_0='*'`. Вместо `git pull` — `git fetch origin && git rebase origin/main`.
- До первой правки набора (`index.html`, `js/`, `css/`, `cards/`) — замок ядра и замок `cards/vms.camera.js` из рабочего каталога; держать всё окно (до утра 2026-12-07).
- Push делает владелец (`git -c safe.directory='*' push origin HEAD:main`); сессия говорит, когда пора. Шаги 1–2 дизайна (задачи 1–5) можно отправить отдельно; вынос (задачи 6–8) — только целиком.
- Headless Chrome — один прогон за раз.
- `index.html.fn` в основном каталоге не трогать.
- Вынос — перенос, не правка: видимое поведение камеры не меняется.
- Карточка — файл прямо в `cards/`, только `.js`; подкаталоги запрещены.
- Новое имя в карточке — с приставкой `cam…`; перенесённые имена — как есть.
- Каждый файл `js/` и `cards/` начинается строкой-проверкой учебного режима: `if(document.getElementById("learnRefused"))throw new Error("Учебный режим: показ не запущен");`, затем заголовок `// ── … ──`.
- Коммиты на русском: `Тесты: …` (tools, tests), `Макет: …` (набор), `Правила: …` (CLAUDE.md, скиллы, план, дизайн); в конце — `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Правило 2 (ядро → карточка) до push сводится к нулю; в `tools/cards.allow.json` — только правило 3 (карточка → ядро), функции чужих подсистем.

## Review Focus

1. Страница без `cards/vms.camera.js`: ядро при загрузке или первой отрисовке берёт имя, которое уехало в карточку — ReferenceError. Ожидание: без ошибок в консоли (задача 4, сценарий; задача 6, шаг загрузки).
2. Камера без карточки: правила, проигрыватель, мастер добавления, таблицы по-прежнему видят её камерой (`handCam` — 152 места в ядре). Ожидание: камера в источниках правила и в дереве, открытие — форма по схеме (задача 5, сценарий).
3. План камеры после выноса: правка в «Видео» / «PTZ» / наложении текста → план → очередь → отчёт тем же текстом, групповая правка наложений (`ops`) — тем же запросом. Ожидание: те же строки плана и тела запросов (задача 8, снимок).
4. Прототип нового вида копирует карточку: `python3 tools/proto.py new … cards/vms.camera.js` подключает `proto-NN/cards/vms.camera.js` вместо общего, `check_cards.py` проходит на нём. Ожидание: работает (задача 2, тест; задача 8, прогон).
5. Другая сессия правит `cards/vms.camera.js` или удаляет его командой shell, пока замок у нас. Ожидание: хук отказывает (задача 1, тест).

---

### Task 1: Замок карточки — удаление командой shell и запрет подкаталогов

**Files:**
- Modify: `.claude/hooks/index_lock.py` (`classify`, `WRITES`, `targets`)
- Modify: `tools/index_lock.py` (`take`/`release` с `--card`: отказ на подкаталоге и не `.js`)
- Test: `tools/index_lock.py` (`selftest_set`)

**Interfaces:**
- Produces: хук видит `git rm cards/x.js`, `rm cards/x.js`, `rm -f cards/x.js`, `git mv cards/x.js …` как правку карточки `cards/x.js`; путь `cards/<подкаталог>/…` и файл не `.js` в `cards/` — отказ хука с текстом «в cards/ — только файлы .js без подкаталогов (docs/split-plan.md, раздел 5)».

- [ ] **Step 1: Тесты в `selftest_set`:** (а) `git rm cards/a.js` при чужом замке `cards/a.js` — отказ; при свободном — замок взят; (б) `rm -f cards/a.js` — то же; (в) Write в `cards/sub/b.js` — отказ с текстом про подкаталоги; (г) Write в `cards/a.css` — тот же отказ; (д) `index_lock.py take x --card cards/sub/b.js` — код выхода 1.
- [ ] **Step 2:** `python3 tools/index_lock.py --selftest` — новые случаи падают.
- [ ] **Step 3:** в `WRITES` — `\bgit\s+(?:rm|mv)\b{SEG}{TARGET}` и `(?:^|[;&|\n(]\s*)rm\b{SEG}{TARGET}`; в `classify` — `cards/…` не вида `cards/[^/]+\.js` даёт особый ключ отказа; `tools/index_lock.py` проверяет `--card` тем же шаблоном.
- [ ] **Step 4:** `python3 tools/index_lock.py --selftest` и `python3 tools/check_stamp_hook.py` — проходят.
- [ ] **Step 5:** коммит `Тесты: замок карточки — удаление командой shell (git rm, rm) берёт замок; в cards/ только .js без подкаталогов`.

### Task 2: check_cards.py — подкаталоги, прототипы, разметка, совет

**Files:**
- Modify: `tools/check_cards.py`
- Test: `tools/check_check_cards.py`

**Interfaces:**
- Consumes: `make(d, …)`, `case(what, want, must, mustnot, **kw)` из `check_check_cards.py`.
- Produces: отказ «в cards/ — только файлы .js без подкаталогов» для тега `cards/sub/x.js` и `cards/x.css`; на странице прототипа (`index_NN_….html`) устаревшая строка `cards.allow.json` — предупреждение `предупреждение: …`, код выхода 0; совет ADVICE дополнен: «строка, равная имени функции ядра ("group", "open"), — тоже ложное срабатывание: переименуй функцию ядра или собери строку иначе».

- [ ] **Step 1: Случаи в `check_check_cards.py`:** (а) тег `cards/sub/x.js` — отказ с текстом про подкаталоги; (б) прототип `index_07_x.html` с `proto-7/cards/cam.js` вместо `cards/cam.js` — сцепки считаются, как у `cards/cam.js` (норм. путь `cards/cam.js` в списке-исключении); (в) у прототипа строка `cards.allow.json` без сцепки — `предупреждение`, код 0; у `index.html` — отказ; (г) `data-on-click='[["camFn"]]'` в разметке `index.html` — правило 2.
- [ ] **Step 2:** `python3 tools/check_check_cards.py` — новые случаи падают (кроме уже покрытых).
- [ ] **Step 3:** правки в `check_cards.py`: проверка тегов `cards/` по `CARD_RE`; признак «страница — прототип» по имени файла (`index_\d+`) переводит отказ «убери строку» в предупреждение; текст ADVICE.
- [ ] **Step 4:** `python3 tools/check_check_cards.py` и `python3 tools/check_cards.py` — проходят.
- [ ] **Step 5:** коммит `Тесты: check_cards — отказ на подкаталоге в cards/, прототип нового вида, разметка index.html, совет о строке с именем функции`.

### Task 3: Цельная страница и наборы с cards/ в самотестах

**Files:**
- Modify: `tools/testcopy.py` (`whole_text`, `whole_page`)
- Modify: `tools/check_page_set.py`, `tools/check_outline.py`, `tools/check_build_webui.py` (случай с карточкой)
- Test: `tools/check_extract_fixture.py` (создать, если нет; иначе — случай в существующем самотесте `extract_fixture.py`)

**Interfaces:**
- Produces: `testcopy.whole_text(root, inline_cards=True) -> str` — склейка `split.py --join`, где строки `<script src="cards/…">` заменены текстом файлов карточек внутри одного `<script>`; `inline_cards=False` — как сейчас.

- [ ] **Step 1: Случаи:** набор во временном каталоге с `cards/t.js` (`function tCard(){}` и строка-проверка) — (а) `whole_text` даёт один встроенный `<script>`, в нём `function tCard`; (б) `check_page_set`, `check_outline --check`, `check_build_webui` проходят на этом наборе; (в) `extract_fixture.py` на странице с `cards/t.js` копирует `cards/` (уже в `PAGE_DIRS`) — файл есть в выходе.
- [ ] **Step 2:** прогнать четыре самотеста — новые случаи падают.
- [ ] **Step 3:** `whole_text` вставляет текст карточек по порядку тегов; самотесты берут цельную страницу через неё.
- [ ] **Step 4:** `python3 tools/check_page_set.py`, `python3 tools/check_outline.py`, `python3 tools/check_build_webui.py`, `python3 tools/extract_fixture.py --selftest` (или новый самотест) — проходят; `python3 tools/check_split.py` — проходит.
- [ ] **Step 5:** коммит `Тесты: самотесты и склейка понимают страницу с cards/ (testcopy.whole_text вставляет карточки)`.

### Task 4: Правило 4 — сценарий «страница без карточки»

**Files:**
- Create: `tests/ui-cards-absent.js`
- Modify: `tools/check_ui.py` (прогон сценария на копии без тега карточки)

**Interfaces:**
- Produces: `check_ui.py` гоняет `tests/ui-cards-absent.js` по разу на каждый тег `cards/…` страницы (у прототипа — и `proto-NN/cards/…`), убирая этот тег из копии; имя убранного файла — глобальная `UI_CARD_ABSENT` (`"cards/vms.camera.js"`); без карточек — один прогон с `UI_CARD_ABSENT=null`. Сценарий держит таблицу `CARD_SCREEN = { "cards/vms.camera.js": "camera" }`; файла нет в таблице — сбой «нет строки в CARD_SCREEN». В `?selftest` сценарий проверяет только, что `cardRegistered()` у каждой строки таблицы, чей тег есть на странице, — истина.
- Проверки сценария при `UI_CARD_ABSENT`: ошибок консоли нет (харнесс уже ловит); `cardRegistered(screen)` — ложь; объект этого экрана открывается и показывает `[data-schema-card]`; `handCam(n)` у него — истина (для `camera`).

- [ ] **Step 1:** написать сценарий; на текущем `main` (карточек нет) — один прогон с `null`, проходит без `cardRegistered` (охрана `typeof cardRegistered!=="function"` → `absent`-путь только до задачи 5; после неё — сбой).
- [ ] **Step 2:** `python3 tools/check_ui.py tests/ui-cards-absent.js` — проходит.
- [ ] **Step 3:** самотест прогона: временная страница с пустой `cards/zz.js` — `check_ui.py` делает два прогона и падает на «нет строки в CARD_SCREEN».
- [ ] **Step 4:** коммит `Тесты: правило 4 check_cards — сценарий ui-cards-absent (страница без каждой карточки)`; обновить `docs/split-plan.md` («До первой карточки» — сделано, со ссылками на коммиты задач 1–4) отдельным коммитом `Правила: …`.

### Task 5: cardRegister в ядре; камера регистрируется из ядра

**Files:**
- Modify: `js/data-kinds.js` — новый раздел `// ── Карточки профилей: точка регистрации (cardRegister) ──` после ступеней выбора экрана
- Modify: места правила 2 из пробного замера (дизайн, раздел 6, таблица ключей): `js/server-props.js` (`formBase`, обёртка вкладок камеры `:854`), `js/tree-slices.js` (`tabsForHand`, `:955`), `js/schema-forms.js:53-72,654,746-774`, `js/drafts.js:374-864`, `js/detectors.js:1338`, `js/storage.js:136,609-612`, `js/bulk-ops.js:573-574`, `js/queue.js:750-941`, `js/export-template.js:784-806`, `js/video.js:12,215,414,1663`, `js/net-poll.js:30`, `js/device-add.js:801,1206`, `js/rules.js:114`, `js/access-groups.js:1589`, `js/tables.js:253-577`
- Modify: `js/start.js` — временный раздел `// ── Камера регистрируется из ядра (до выноса в cards/vms.camera.js) ──` с вызовом `cardRegister("vms.camera/1",{…})` в начале файла после строки-проверки
- Test: `tests/ui-cards.js` (создать)

**Interfaces:**
- Produces (ядро, все — в `tools/cards_api.json` в задаче 7):
  - `cardRegister(profile: string, spec: {screen, tabs, tab, text?, plan?, ops?, acts?, frame?}) -> void` — ключ не из списка или повтор профиля → `throw Error`.
  - `cardRegistered(screen: string) -> boolean`
  - `cardFor(n) -> spec | null` — по `screenType(nodeKind(n))`; у узла формы по схеме (`isSchemaNode`) — `null`.
  - `cardMissing(n) -> boolean` — экран узла в `CARD_SCREENS` (`new Set(["camera"])`, ядро) и `cardFor(n)===null`.
  - `cardTabs(n) -> [id,label][] | null`, `cardTab(n, tab) -> string | null`
  - `cardText(n, prop, value) -> string | null`
  - `cardPlan(n, what: "rows"|"restore"|"commit"|"call"|"run", ...args)` — `null`/no-op без карточки
  - `cardOp(kind, prop) -> {wire, norm, max, canGet, …} | null` — по виду объекта операции
  - `cardAct(n, act: "reset"|"load", what: "why"|"open", ...args)`
  - `cardFrame(n, what: "onFrame"|"sim"|"stop", ...args)`
- Поведение без карточки: `tabsForHand`/`tabsFor` и `formBase`/обёртка вкладок при `cardMissing(n)` идут путём формы по схеме (`schemaTabs(n)`, `schemaFormHtml(n, tab)`), не трогая `n._schema` и `handCam`.

- [ ] **Step 1: Снимок поведения до правок** (для задачи 8): временный сценарий в scratchpad сессии сохраняет `main.innerHTML` каждой вкладки трёх камер набора (обычная, с PTZ, канал регистратора) и тексты плана для правки «Видео»/«PTZ»/наложения — в файл. Не коммитить.
- [ ] **Step 2: `tests/ui-cards.js`:** `cardRegister` с ключом `foo` и повторный `vms.camera/1` — исключение; `cardRegistered("camera")` — истина; `cardFor` камеры — объект, `cardFor` сервера — `null`; при снятой на время регистрации (`CARDS.delete` в `try/finally`) камера открывается формой по схеме, `handCam` истина, камера есть в списке источников правила. Запуск — падает (функций нет).
- [ ] **Step 3:** реализовать раздел в `js/data-kinds.js`; перевести места правила 2 на функции чтения; ветви `n.type==="camera"` в `tabsForHand` и `formBase` — в функции (`camTabs`, `camGenHtml`, `camRecHtml` — новые, с приставкой), которые регистрирует временный вызов в `js/start.js`.
- [ ] **Step 4:** `python3 tools/check_ui.py tests/ui-cards.js tests/ui-cards-absent.js` и сценарии камеры (`ui-ptz*.js`, `ui-video*.js`, `ui-overlay*.js`, `ui-drv-params.js`, `ui-devices.js` — какие есть) — проходят; снимок шага 1 — без расхождений.
- [ ] **Step 5:** полные проверки `api/TESTS.md` (`check_api.py`, `check_ui.py`, `check_perf.py --quick`); коммит `Макет: точка регистрации карточек cardRegister; камера регистрирует вкладки из ядра, поведение то же`. Здесь — точка «можно отправить отдельно».

### Task 6: Перенос кода в cards/vms.camera.js

**Files:**
- Create: `cards/vms.camera.js`
- Modify: `index.html` (тег `<script src="cards/vms.camera.js">` до `js/start.js`; тег `js/camera-frame.js` — убрать, если файл пуст)
- Modify: `js/camera-frame.js` (убрать файл и его строку в `tools/split_map.json`, если пуст), `js/video.js`, `js/devices.js`, `js/tables.js`, `js/access-groups.js`, `js/folders.js`, `js/start.js` (временный вызов уезжает в карточку)

**Interfaces:**
- Consumes: функции чтения из задачи 5.
- Produces: `cards/vms.camera.js` — строка-проверка, заголовок `// ── Карточка камеры (vms.camera/1, vms.ptz/1) ──`, разделы с прежними заголовками `// ── … ──`, в конце — `cardRegister("vms.camera/1",{…})`.

- [ ] **Step 1: Скрипт переноса** (scratchpad, не коммитить): по списку разделов дизайна (раздел 5) и функций (`outline.py -d`) вырезает объявления целиком и пишет их в карточку по порядку; печатает имена, которые зовёт код вне карточки (правило 2) — должны быть только функции чтения.
- [ ] **Step 2:** прогнать скрипт; `python3 tools/check_cards.py` — правило 2 пусто, правило 1/5 пусто; имена-помощники, которые зовёт ядро (`allNodes`, `swCol`, `fontOpts`, `colorFull` и др.), вернуть в ядро.
- [ ] **Step 3: Загрузка:** открыть `index.html` в headless Chrome (`python3 tools/check_ui.py tests/ui-cards.js`), ошибок консоли нет; затем `tests/ui-cards-absent.js` (два прогона: с карточкой и без).
- [ ] **Step 4:** снимок задачи 5 шаг 1 — без расхождений.
- [ ] **Step 5:** коммит `Макет: карточка камеры — в cards/vms.camera.js (перенос целыми объявлениями, код не менялся)` (метки `?v=` ставит хук).

### Task 7: Списки общего и долга

**Files:**
- Modify: `tools/cards_api.json`, `tools/cards.allow.json`

- [ ] **Step 1:** взять список правила 3 из `check_cards.py`; по категориям дизайна (раздел 6): разметка, объекты и виды, API, план и очередь, навигация, права, функции чтения регистрации — в `cards_api.json` (`shared`, по алфавиту); хранилище, детекторы, таблицы и периферия, доступ, прочие подсистемы — в `cards.allow.json` (`links`: `{"from":"cards/vms.camera.js","to":имя}`).
- [ ] **Step 2:** `python3 tools/check_cards.py` и `python3 tools/check_check_cards.py` — проходят.
- [ ] **Step 3:** коммит `Тесты: общее ядра для карточек (cards_api.json) и долг камеры (cards.allow.json)` — с числами в сообщении (сколько общего, сколько долга).

### Task 8: Полные проверки и сверка

- [ ] **Step 1:** `python3 tools/check_api.py` — проходит.
- [ ] **Step 2:** `python3 tools/check_ui.py` (весь набор, с `ui-cards-absent.js`) — проходит.
- [ ] **Step 3:** `python3 tools/check_perf.py --quick` — проходит, время не хуже `main` больше чем на 10 %.
- [ ] **Step 4:** снимок задачи 5 шаг 1 против итога — без расхождений; снимки вкладок камеры (`tools/shot.mjs`) для владельца: `main` и ветка рядом, восемь вкладок.
- [ ] **Step 5:** прототип нового вида: `python3 tools/proto.py new 999 proverka cards/vms.camera.js` во временной копии — `check_ui.py --page` на ней проходит `ui-cards.js`; копию удалить, не коммитить.
- [ ] **Step 6:** ревью всей ветки (один проверяющий, свежий взгляд); находки — исправить, перепроверить задетое.

### Task 9: Документы и прототипы

**Files:**
- Modify: `docs/split-plan.md` (раздел 5: форма `cardRegister` выяснена — ссылка на дизайн; «экран — ядро, карточка — вкладки»; фактическое время камеры; запрет подкаталогов)
- Modify: `CLAUDE.md` (если меняется правило: подкаталоги `cards/`, `CARD_SCREENS` — строка ядра при выносе карточки)
- Modify: `protos.html` (строки 40–44: пометка «код камеры вынесен в cards/vms.camera.js; перенос — вручную»), `CHANGES.md`

- [ ] **Step 1:** правки; `python3 tools/check_ui.py` не нужен (документы), `python3 tools/check_cards.py` — проходит.
- [ ] **Step 2:** коммит `Правила: карточка камеры вынесена — план разреза, правила, пометка у прототипов 40–44`; текст сообщения Максиму — пользователю в ответе.

### Task 10: Отправка

- [ ] **Step 1:** `git fetch origin && git rebase origin/main`; конфликты — свести (в своих файлах) или спросить; метки — `python3 tools/stamp.py`.
- [ ] **Step 2:** после rebase с новыми коммитами в `main` — `python3 tools/check_ui.py tests/ui-cards.js tests/ui-cards-absent.js` и `python3 tools/check_cards.py`.
- [ ] **Step 3:** сказать владельцу: пора push (`git -c safe.directory='*' push origin HEAD:main` из `.claude/worktrees/cards-camera`).
- [ ] **Step 4:** после push — `python3 tools/index_lock.py release` и `release --card cards/vms.camera.js`; ссылка на Pages.
