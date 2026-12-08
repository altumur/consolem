// Как шаг показа называет элемент: «роль имя», внутри другого — через « > »: «dialog > button Далее».
// «css:…» — селектор, «… ^ css:…» — предок, «… #2» — второй такой. Имя — подпись элемента: точное совпадение, иначе часть.
// «Видимый» — нарисован на экране.

const ROLES: Record<string, string> = {
  button: "button,[role=button]",
  link: "a[href],[role=link],button.as-link,button.lk",
  tab: "[role=tab]",
  radio: "[role=radio],input[type=radio]",
  checkbox: "[role=checkbox],input[type=checkbox]",
  switch: "[role=switch]",
  textbox: "input:not([type=checkbox],[type=radio]),textarea,[role=textbox],[role=searchbox]",
  select: "select,[role=combobox]",
  option: "[role=option]",
  menuitem: "[role^=menuitem]",
  treeitem: "[role=treeitem]",
  tree: "[role=tree],#tree",
  row: "tr,[role=row]",
  table: "table,[role=table],[role=grid]",
  dialog: "[role=dialog],[role=alertdialog]",
  group: "[role=group],[role=radiogroup],[role=toolbar],fieldset",
  heading: "h1,h2,h3,[role=heading]",
  label: "label",
  text: "*",
};

export function findElement(path: string, root: ParentNode = document): Element | null {
  let found: ParentNode = root;
  for (const part of path.split(" > ")) {
    const next = findPart(part, found);
    if (!next) return null;
    found = next;
  }
  return found instanceof Element ? found : null;
}

function findPart(part: string, root: ParentNode): Element | null {
  const [what = "", ancestor] = part.split(" ^ css:");
  const nth = / #(\d+)$/.exec(what);
  const list = matching(nth ? what.slice(0, nth.index) : what, root);
  const el = list[nth ? Number(nth[1]) - 1 : 0];
  return (ancestor && el ? el.closest(ancestor) : el) ?? null;
}

function matching(what: string, root: ParentNode): Element[] {
  if (what.startsWith("css:")) return [...root.querySelectorAll(what.slice(4))].filter(isShown);
  const space = what.indexOf(" ");
  const role = space < 0 ? what : what.slice(0, space);
  const name = space < 0 ? "" : what.slice(space + 1);
  const css = ROLES[role];
  if (!css) throw new Error(`Нет роли «${role}»: ${what}`);
  const all = [...root.querySelectorAll(css)];
  if (!name) return all.filter(isShown);
  const exact = all.filter((e) => names(e).includes(name) && isShown(e));
  const some = exact.length ? exact : all.filter((e) => names(e).some((n) => n.includes(name)) && isShown(e));
  // У текста — самый глубокий элемент: он стоит ровно на слове
  return role === "text" ? some.filter((e) => !some.some((x) => x !== e && e.contains(x))) : some;
}

const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

function names(e: Element): string[] {
  const field = e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement || e instanceof HTMLSelectElement;
  const labels = field ? [...(e.labels ?? [])].map((l) => l.textContent) : [];
  const by = (e.getAttribute("aria-labelledby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent);
  return [e.getAttribute("aria-label"), ...by, ...labels, e.textContent, e.getAttribute("title"), placeholder(e)]
    .map(clean)
    .filter(Boolean);
}
const placeholder = (e: Element) => e.getAttribute("placeholder");

function isShown(e: Element): boolean {
  return e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";
}
export function isEnabled(e: Element): boolean {
  return !e.matches(":disabled,[aria-disabled=true]");
}
