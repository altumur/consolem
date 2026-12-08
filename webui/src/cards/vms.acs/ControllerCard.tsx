import type { Unit } from "../../core/api/gen/contract.schemas";
import { useT } from "../../core/i18n/I18n";
import { useText } from "../../core/i18n/useText";
import { inFolders } from "../../core/kinds/abilities";
import { useSystem } from "../../core/kinds/SystemProvider";
import { ChildList } from "../../form/ChildList";
import { UnitCard } from "../../form/UnitCard";
import { useChildren } from "../../form/useChildren";
import { useUnitSchema } from "../../form/useUnitSchema";
import { FoldersSection } from "../../tree/FoldersSection";
import { Card } from "../../ui/Card";

/** Контроллер СКУД: корневой — с подключением, вложенный — с адресом. */
export function ControllerCard({ unit, tab }: { unit: Unit; tab: string }) {
  const t = useT();
  const system = useSystem();
  const schema = useUnitSchema(unit);
  if (tab === "kids") return <Elements unit={unit} />;
  if (!schema) return null;
  if (unit.parentId !== null)
    return (
      <UnitCard
        unit={unit}
        schema={schema}
        title={t("acs.controller")}
        fields={["name", "path"]}
        labels={{ path: t("acs.address") }}
      >
        <p className="sub">{t("acs.nested")}</p>
      </UnitCard>
    );
  const hasServer = unit.properties["serverId"] !== undefined;
  return (
    <>
      <UnitCard
        unit={unit}
        schema={schema}
        title={t("acs.tab.gen")}
        fields={["name", "vendor", "model", "ip", "port", "login", "password", "mac", "serverId"]}
      >
        {schema.properties?.["serverId"] && <p className="sub">{t(hasServer ? "acs.server" : "acs.noServer")}</p>}
      </UnitCard>
      {inFolders(system, unit.kind) && (
        <Card title={t("cam.folders")}>
          <FoldersSection unit={unit} />
        </Card>
      )}
    </>
  );
}

/** Подобъекты контроллера по видам. */
function Elements({ unit }: { unit: Unit }) {
  const t = useT();
  const text = useText();
  const { kinds } = useSystem();
  const children = useChildren(unit.uid);
  const label = (code: string) => {
    const kind = kinds.get(code);
    return text(kind?.labelPlural) || text(kind?.label) || code;
  };
  return (
    <>
      {(kinds.get(unit.kind)?.children ?? []).map((code) => (
        <ChildList
          key={code}
          title={label(code)}
          list={children && children.filter((u) => u.kind === code)}
          empty={t("acs.noKids")}
        />
      ))}
      <p className="sub">{t("acs.about")}</p>
    </>
  );
}
