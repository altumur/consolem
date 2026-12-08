import type { ReactNode } from "react";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useDomainChoice, useDomains } from "../../core/domain/domain";
import { useT } from "../../core/i18n/I18n";
import { useNav } from "../../core/nav/nav";
import { nodePlace } from "../../core/nav/usualTab";
import { Button } from "../../ui/Button";
import { ButtonChevron } from "../../ui/Chevron";
import { Icon } from "../../ui/Icon";
import { Menu, type MenuEntry } from "../../ui/Menu";
import { useAllFolders } from "../useAllFolders";
import { ZonesButton } from "./ZonesButton";
import { MenuLabel } from "./MenuLabel";
import { useScopeText } from "./Scope";

const NAMED = ["camera", "archive", "server", "folder", "domain", "volume", "det", "acfa"] as const;

interface Props {
  units: readonly Unit[];
  /** Вкладки камер; null — одна «Основные» */
  tabs: readonly ("gen" | "video" | "arch" | "det")[] | null;
  tab: string;
  onTab: (tab: string) => void;
  /** Скольким достанутся включение и папка */
  switched: number;
  foldered: number;
  onEnable: (on: boolean) => void;
  onFolder: (folder: string) => void;
  more: MenuEntry[];
  fullScreen: ReactNode;
}
/** Шапка выборки: путь, сколько отмечено, кнопки и вкладки. */
export function Head({ units, tabs, tab, onTab, switched, foldered, onEnable, onFolder, more, fullScreen }: Props) {
  const t = useT();
  const what = useScopeText();
  const { groups } = useAllFolders();
  const place = useNav((s) => s.place);
  const go = useNav((s) => s.go);
  const domains = useDomains().data ?? [];
  const chosen = useDomainChoice();
  const domain = domains.find((d) => d.uid === chosen);
  const first = domain ?? domains[0];
  const kind = NAMED.find((k) => units.length > 0 && units.every((u) => u.kind === k));
  const n = units.length;
  const who = what ? `«${what}»` : t("bulk.who.all");
  // Отбор: число на кнопке говорит, скольким из отмеченных это достанется
  const count = (label: string, of: number) => (what ? t("bulk.menu.count", { label, n: of }) : label);
  const folders = groups.flatMap((g): MenuEntry[] => [
    { id: g.domain.uid, gap: true, label: g.domain.name },
    ...g.folders.map((f) => ({ id: f.uid, label: <MenuLabel>{f.name}</MenuLabel>, onPick: () => onFolder(f.uid) })),
  ]);
  return (
    <div className="hd">
      <div className="cr">
        <button
          type="button"
          className="cr-link"
          onClick={() => first && go(nodePlace(place, first.uid), { link: true })}
        >
          {domain?.name ?? t("rail.allDomains")}
        </button>
        <span className="cr-sep">/</span>
        <span className="cr-cur">{t("bulk.selection")}</span>
      </div>
      <div className="hd-act">
        <h1 className="hd-ti" style={{ marginInlineEnd: "auto" }}>
          <span className="hd-ic bk-hd-ic">
            <Icon name="square-check" />
          </span>
          {kind ? t(`bulk.units.${kind}`, { n }) : t("bulk.title", { n })}
        </h1>
        {switched > 0 && (
          <>
            <Button small title={t("bulk.hint.enable", { who })} onClick={() => onEnable(true)}>
              {count(t("bulk.enable"), switched)}
            </Button>
            <Button small title={t("bulk.hint.disable", { who })} onClick={() => onEnable(false)}>
              {count(t("bulk.disable"), switched)}
            </Button>
          </>
        )}
        {foldered > 0 && (
          <Menu
            button={
              <Button small title={t("bulk.hint.toFolder", { who })}>
                {what ? t("bulk.toFolderOf", { n: foldered }) : t("bulk.toFolder")}
              </Button>
            }
            items={folders}
          />
        )}
        <ZonesButton units={units} />
        {tabs && (
          <Button small title={t("bulk.toRecordHint")} onClick={() => onTab("arch")}>
            {t("bulk.toRecord")}
          </Button>
        )}
        <Menu
          button={
            <Button small>
              {t("common.more")}
              <ButtonChevron />
            </Button>
          }
          items={more}
        />
        {fullScreen}
      </div>
      <div className="tabs">
        {(tabs ?? ["gen" as const]).map((id) => (
          <button key={id} type="button" className={id === tab ? "tab on" : "tab"} onClick={() => onTab(id)}>
            {t(tabs ? `bulk.tab.${id}` : "bulk.tab.any")}
          </button>
        ))}
      </div>
    </div>
  );
}
