import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FormattedMessage } from "react-intl";
import { listUnits } from "../../core/api/gen/contract";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { ButtonChevron } from "../../ui/Chevron";
import { Icon } from "../../ui/Icon";
import { editAdd, useAdd } from "./store";

const OWN = ["current", "default"] as const;
const ALL = [...OWN, "template"] as const;

/** Подпись «Профиль при добавлении» и «?» с пояснением. */
function Label({ about, modes }: { about: ReactNode; modes: readonly (typeof ALL)[number][] }) {
  const t = useT();
  return (
    <>
      <span className="dev-mode-label">{t("add.config")}</span>
      <span className="dev-mode-help">
        <button type="button" className="dev-mode-help-btn" aria-label={t("add.config.help")}>
          {"?"}
        </button>
        <span className="dev-mode-tip" role="tooltip">
          <p>{about}</p>
          {modes.map((m) => (
            <p key={m}>
              <b>{`${t(`add.config.${m}`)}.`}</b> {t(`add.config.${m}About`)}
            </p>
          ))}
        </span>
      </span>
    </>
  );
}

/** Найденному: свои настройки или умолчания модели. */
export function ProfileSelect() {
  const t = useT();
  const config = useAdd((s) => s.foundConfig);
  return (
    <>
      <Label about={t("add.config.aboutFound")} modes={OWN} />
      <select
        className="dev-inline-select"
        aria-label={t("add.config.label")}
        value={config}
        onChange={(e) => editAdd({ foundConfig: e.target.value === "default" ? "default" : "current" })}
      >
        {OWN.map((c) => (
          <option key={c} value={c}>
            {t(`add.config.${c}`)}
          </option>
        ))}
      </select>
    </>
  );
}

interface Like {
  domainId: string;
  vendor: string;
  model: string;
}
const prop = (u: Unit, name: string) => {
  const value = u.properties[name];
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
};
const cameraLabel = (u: Unit) => {
  const what = [prop(u, "vendor"), prop(u, "model")].filter(Boolean).join(" ");
  return (prop(u, "short") && `${prop(u, "short")}.`) + u.name + (what && ` (${what})`);
};
/** Камеры той же модели: с них можно взять настройки. */
function useTemplates({ domainId, vendor, model }: Like): readonly Unit[] {
  const { data } = useQuery({
    queryKey: ["add", "templates", domainId, model],
    enabled: model !== "",
    queryFn: () => listUnits({ implements: "vms.camera/1", domainId, q: model, limit: 200 }),
    select: (page) => page.items,
  });
  return data?.filter((u) => prop(u, "vendor") === vendor && prop(u, "model") === model) ?? [];
}

/** Устройству по адресу: ещё и настройки с другой камеры. */
export function ProfileMenu({ like }: { like: Like }) {
  const t = useT();
  const { config, template } = useAdd((s) => s);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const cameras = useTemplates(like);
  const picked = cameras.find((u) => u.uid === template);
  const q = query.trim().toLowerCase();
  const found = cameras.filter((u) => cameraLabel(u).toLowerCase().includes(q));
  const close = () => {
    setOpen(false);
    setQuery("");
  };
  const pick = (mode: typeof config, uid = "") => {
    editAdd({ config: mode, template: uid });
    close();
  };
  useEffect(() => {
    if (!open) return undefined;
    const outside = (e: MouseEvent) => {
      if (e.target instanceof Node && !box.current?.contains(e.target)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", outside);
    return () => document.removeEventListener("mousedown", outside);
  }, [open]);
  const empty = config === "template" && !picked;
  const value =
    config === "template" ? (picked ? cameraLabel(picked) : t("add.config.pickCamera")) : t(`add.config.${config}`);
  return (
    <div ref={box} style={{ display: "contents" }}>
      <Label about={<FormattedMessage id="add.config.about" values={{ b: (x) => <b>{x}</b> }} />} modes={ALL} />
      <button
        type="button"
        className="dev-tpl-btn"
        aria-label={t("add.config.label")}
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <span className={empty ? "dev-tpl-val ph" : "dev-tpl-val"}>{value}</span>
        <span className={open ? "dev-tpl-chev up" : "dev-tpl-chev"}>
          <ButtonChevron />
        </span>
      </button>
      {open && (
        <div className="dev-tpl-pop open">
          <div className="sq">
            <span className="sq-lead">
              <Icon name="search" />
            </span>
            <input
              ref={(el) => el?.focus()}
              value={query}
              placeholder={t("add.config.find")}
              aria-label={t("add.config.find")}
              autoComplete="off"
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="dev-tpl-list">
            {OWN.map((m) => (
              <button
                key={m}
                type="button"
                className={m === config ? "dev-mode-opt base on" : "dev-mode-opt base"}
                onClick={() => pick(m)}
              >
                {t(`add.config.${m}`)}
              </button>
            ))}
            <div className="dev-mode-sep" role="separator" />
            <div className="dev-mode-sec">{t("add.config.cameras")}</div>
            {found.map((u) => (
              <button
                key={u.uid}
                type="button"
                className={u === picked && config === "template" ? "dev-mode-opt on" : "dev-mode-opt"}
                onClick={() => pick("template", u.uid)}
              >
                {cameraLabel(u)}
              </button>
            ))}
            {!found.length && <div className="dev-tpl-empty">{t(q ? "combo.none" : "add.config.noCameras")}</div>}
          </div>
        </div>
      )}
    </div>
  );
}
