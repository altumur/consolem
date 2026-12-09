import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { createAction } from "../core/api/action";
import { createUnits, runUnitAction } from "../core/api/gen/contract";
import type {
  ActionDescriptor,
  Unit,
  UnitActionRequest,
  UnitActionResult,
  UnitKind,
  UnitsCreateRequest,
  UnitsCreateResult,
} from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { useProblemText } from "../core/i18n/useProblemText";
import { useText } from "../core/i18n/useText";
import { useSystem } from "../core/kinds/SystemProvider";
import { allUnits } from "../core/units/lists";
import { Button } from "../ui/Button";
import { matches } from "../ui/pages";
import { Pager } from "../ui/Pager";
import { SearchBox } from "../ui/SearchBox";
import { toast } from "../ui/toasts";
import { usePages } from "../ui/usePages";
import { asFields, defaults } from "./schema";

type Item = Readonly<Record<string, unknown>>;
interface Found {
  items: readonly Item[];
  /** Уже под объектом: адрес и порт */
  have: ReadonlySet<string>;
}
const text = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");
const keyOf = (it: Item) => `${text(it["ip"])}:${text(it["port"])}`;

/** Команда поиска: её итог — список items, а найденное становится объектами под этим. */
export function discoverAction(kind: UnitKind): ActionDescriptor | undefined {
  if (!kind.children?.length) return undefined;
  return kind.actions?.find(
    (a) =>
      a["ruleOnly"] !== true &&
      a["execution"] !== "longRunning" &&
      (a.scope ?? ["unit"]).includes("unit") &&
      asFields(a.result).properties?.["items"]?.type === "array",
  );
}

/** «Найденные устройства»: найти и сразу добавить. */
export function Discovery({ unit, kind, action }: { unit: Unit; kind: UnitKind; action: ActionDescriptor }) {
  const t = useT();
  const label = useText();
  const problemText = useProblemText();
  const client = useQueryClient();
  const { kinds, feature } = useSystem();
  const [busy, setBusy] = useState<"find" | "add" | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [query, setQuery] = useState("");
  const rules = feature("autoRules") ? { autoRules: true } : undefined;
  const [create] = useState(() =>
    createAction<UnitsCreateRequest, UnitsCreateResult>((body) => createUnits(body, rules)),
  );
  const child = kind.children?.[0] ?? "";
  const fits = ({ vendor, model, firmware, ip, mac }: Item) =>
    matches(query, ...[vendor, model, firmware, ip, mac].map(text));
  const rows = (found?.items ?? []).filter(fits);
  const pages = usePages(rows);
  const addable = rows.filter((it) => !found?.have.has(keyOf(it)));
  // Скрыл поиск — не уйдёт на сервер
  const chosen = addable.filter((it) => picked.has(keyOf(it)));
  const find = async () => {
    setBusy("find");
    setFound(null);
    setQuery("");
    setPicked(new Set());
    const call = createAction<UnitActionRequest, UnitActionResult | object>((body) =>
      runUnitAction(unit.uid, action.id, body),
    );
    try {
      const answer = await call(action.params ? { params: defaults(asFields(action.params)) } : {});
      const list = "result" in answer ? (answer.result as Item)["items"] : [];
      const kids = await allUnits({ parentId: unit.uid, kind: child });
      setFound({
        items: Array.isArray(list) ? (list as Item[]) : [],
        have: new Set(kids.map((u) => keyOf(u.properties))),
      });
    } catch (e) {
      toast(`${label(action.label)}: ${problemText(e)}`);
    } finally {
      setBusy(null);
    }
  };
  const add = async () => {
    setBusy("add");
    const fields = asFields(kinds.get(child)?.schema).properties ?? {};
    try {
      const { done, failed } = await create({
        items: chosen.map((it) => ({
          kind: child,
          parentId: unit.uid,
          ...(unit.domainId && { domainId: unit.domainId }),
          properties: Object.fromEntries(Object.entries(it).filter(([name, v]) => name in fields && text(v) !== "")),
        })),
      });
      const added = chosen.filter((_, i) => done.some((d) => d.index === i)).map(keyOf);
      setFound((was) => was && { ...was, have: new Set([...was.have, ...added]) });
      const why = failed.slice(0, 3).map((f) => {
        const it = chosen[f.index] ?? {};
        return `${[it["model"], it["ip"]].map(text).filter(Boolean).join(" ")}: ${problemText(f)}`;
      });
      toast(
        failed.length
          ? t("disc.failed", { n: added.length, bad: failed.length, why: why.join("; ") })
          : t("disc.added", { n: added.length }),
      );
      for (const key of ["tree", "units"]) void client.invalidateQueries({ queryKey: [key] });
    } catch (e) {
      toast(problemText(e));
    } finally {
      setBusy(null);
    }
  };
  const pick = (list: readonly Item[], on: boolean) => {
    const next = new Set(picked);
    for (const key of list.map(keyOf))
      if (on) next.add(key);
      else next.delete(key);
    setPicked(next);
  };
  const off = unit.properties["enabled"] === false;
  return (
    <section className="card" aria-label={t("disc.title")}>
      <div className="ch">
        {t("disc.title")}
        <Button
          small
          busy={busy !== null}
          disabled={off}
          title={off ? t("disc.off") : busy ? t(busy === "add" ? "disc.adding" : "disc.searching") : undefined}
          onClick={() => void find()}
        >
          {label(action.label) || action.id}
        </Button>
      </div>
      <div className="cb">
        {!found ? (
          <p className="sub">{t(busy === "find" ? "disc.searching" : "disc.hint")}</p>
        ) : !found.items.length ? (
          <p className="sub">{t("disc.none")}</p>
        ) : (
          <>
            <SearchBox placeholder={t("disc.find")} value={query} onChange={setQuery} />
            {query.trim() && (
              <p className="sub disc-cnt">{t("disc.shown", { n: rows.length, m: found.items.length })}</p>
            )}
            {rows.length === 0 ? (
              <p className="sub">{t("common.nothing")}</p>
            ) : (
              <table className="disc-tbl">
                <colgroup>
                  {[40, undefined, undefined, 176, 152].map((width, i) => (
                    <col key={i} style={{ width }} />
                  ))}
                </colgroup>
                <thead>
                  <tr>
                    <th>
                      <input
                        type="checkbox"
                        aria-label={t("disc.all")}
                        checked={addable.length > 0 && chosen.length === addable.length}
                        onChange={(e) => pick(addable, e.target.checked)}
                      />
                    </th>
                    <th>{t("disc.vendor")}</th>
                    <th>{t("disc.model")}</th>
                    <th>{t("disc.ip")}</th>
                    <th>{"MAC"}</th>
                  </tr>
                </thead>
                <tbody>
                  {pages.rows.map((it) => {
                    const key = keyOf(it);
                    const have = found.have.has(key);
                    return (
                      <tr key={key}>
                        <td>
                          {!have && (
                            <input
                              type="checkbox"
                              aria-label={`${t("disc.pick")} ${key}`}
                              checked={picked.has(key)}
                              onChange={(e) => pick([it], e.target.checked)}
                            />
                          )}
                        </td>
                        <td>{text(it["vendor"]) || "—"}</td>
                        <td>
                          <div className="disc-m">
                            <span>{text(it["model"]) || "—"}</span>
                            {have && <span className="tag">{t("disc.have")}</span>}
                          </div>
                        </td>
                        <td className="tnum">{text(it["port"]) ? key : text(it["ip"]) || "—"}</td>
                        <td>{text(it["mac"]) || "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
            <div className="disc-add">
              <Button
                small
                primary
                busy={busy === "add"}
                disabled={!chosen.length}
                title={chosen.length ? undefined : t("disc.pickFirst")}
                onClick={() => void add()}
              >
                {t("disc.add", { n: chosen.length })}
              </Button>
            </div>
            {/* Под кнопкой и без слова «объектов», как в старой */}
            <Pager {...pages} />
          </>
        )}
      </div>
    </section>
  );
}
