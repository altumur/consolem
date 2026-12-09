import { useEffect } from "react";

const PAUSE = 400;

/** Обрезанная ячейка таблицы: подсказка — её полный текст. */
function cutCell(from: Element | null): Element | null {
  const cell = from?.closest("table:is(.lan-tbl-cams, .fl-tbl) :is(td, th)");
  return cell && cell.scrollWidth > cell.clientWidth + 1 ? cell : null;
}

/** Подсказка своего вида вместо системной: показывает title элемента под курсором или в фокусе. */
export function Tips() {
  useEffect(() => {
    const tip = document.createElement("div");
    tip.className = "tip";
    tip.id = "kit-tip";
    tip.setAttribute("role", "tooltip");
    document.body.append(tip);
    const off = new AbortController();
    let timer = 0;
    /** Чей title снят, чтобы браузер не показал свою подсказку поверх */
    let owner: { el: Element; title: string; describedBy: string | null; isCut: boolean } | null = null;

    const hide = () => {
      clearTimeout(timer);
      tip.removeAttribute("data-open");
      if (!owner) return;
      const { el, title, describedBy, isCut } = owner;
      owner = null;
      // React мог поставить новую подсказку
      if (!isCut && !el.hasAttribute("title")) el.setAttribute("title", title);
      if (describedBy === null) el.removeAttribute("aria-describedby");
      else el.setAttribute("aria-describedby", describedBy);
    };
    const show = () => {
      if (!owner?.el.isConnected) {
        hide();
        return;
      }
      const { el } = owner;
      const title = el.getAttribute("title");
      if (title !== null) {
        owner.title = title;
        el.removeAttribute("title");
      }
      tip.textContent = owner.title;
      tip.setAttribute("data-open", "");
      el.setAttribute("aria-describedby", tip.id);
      const r = el.getBoundingClientRect();
      tip.style.inset = "0 auto auto 0";
      const { offsetWidth: w, offsetHeight: h } = tip;
      const below = r.bottom + 6 + h <= innerHeight - 8 || r.top - 6 - h < 8;
      const x = Math.max(8, Math.min(r.x + r.width / 2 - w / 2, innerWidth - w - 8));
      tip.style.inset = `${below ? r.bottom + 6 : r.top - 6 - h}px auto auto ${x}px`;
    };
    const aim = (target: EventTarget | null, wait: number) => {
      const from = target instanceof Element ? target : null;
      if (owner && from && owner.el.contains(from) && !closer(from, owner.el)) return;
      hide();
      const titled = from?.closest("[title]:not([title=''])");
      const el = titled ?? cutCell(from);
      if (!el || el.tagName === "IFRAME") return;
      const title = titled ? (el.getAttribute("title") ?? "") : el.textContent.replace(/\s+/g, " ").trim();
      if (!title) return;
      owner = { el, title, isCut: !titled, describedBy: el.getAttribute("aria-describedby") };
      el.removeAttribute("title");
      if (wait) timer = window.setTimeout(show, wait);
      else show();
    };
    const closer = (from: Element, top: Element) => {
      const el = from.closest("[title]:not([title=''])");
      return el !== null && el !== top && top.contains(el);
    };
    const on = { capture: true, signal: off.signal };
    document.addEventListener("pointerover", (e) => aim(e.target, PAUSE), on);
    document.addEventListener("pointerleave", hide, on);
    document.addEventListener(
      "focusin",
      (e) => {
        if (e.target instanceof Element && e.target.matches(":focus-visible")) aim(e.target, 0);
      },
      on,
    );
    document.addEventListener("focusout", hide, on);
    document.addEventListener("pointerdown", hide, on);
    document.addEventListener("keydown", (e) => e.key === "Escape" && hide(), on);
    window.addEventListener("scroll", hide, on);
    return () => {
      off.abort();
      hide();
      tip.remove();
    };
  }, []);
  return null;
}
