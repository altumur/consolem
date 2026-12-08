import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { useDeferredValue, useRef, useState } from "react";
import { modelOf } from "../../../core/units/modelOf";
import { listUnits } from "../../../core/api/gen/contract";
import type { Unit } from "../../../core/api/gen/contract.schemas";
import { useT } from "../../../core/i18n/I18n";
import { useProblemText } from "../../../core/i18n/useProblemText";
import { useNames } from "../../../form/RefField";
import { Button } from "../../../ui/Button";
import { Icon } from "../../../ui/Icon";
import { missedBy, type Choice } from "./copy";
import { StepTitle } from "./CopyWhat";

const PAGE = 100;

interface Props {
  step: number;
  choice: Choice;
  value: ReadonlyMap<string, Unit>;
  onChange: (next: ReadonlyMap<string, Unit>) => void;
}
/** «Кому»: камеры с сервера страницами. */
export function Recipients({ step, choice, value, onChange }: Props) {
  const t = useT();
  const problemText = useProblemText();
  const { source } = choice;
  const { serverId, model } = source.properties;
  const [typed, setTyped] = useState("");
  const [sameModel, setSameModel] = useState(modelOf(source) !== "");
  const [sameServer, setSameServer] = useState(false);
  const q = useDeferredValue(typed.trim());
  const found = useInfiniteQuery({
    queryKey: ["units", "copy", model, serverId, { q, sameModel, sameServer }],
    initialPageParam: "",
    placeholderData: keepPreviousData,
    queryFn: ({ pageParam }) =>
      listUnits({
        implements: "vms.camera/1",
        limit: PAGE,
        // Текст у запроса один: модель вместе с поиском отбирает консоль
        ...(q ? { q } : sameModel && typeof model === "string" && { q: model, fields: "model" }),
        ...(sameServer && typeof serverId === "string" && { serverId }),
        ...(pageParam !== "" && { cursor: pageParam }),
      }),
    getNextPageParam: (page) => page.nextCursor,
  });
  const list = (found.data?.pages ?? [])
    .flatMap((p) => p.items)
    .filter((u) => u.uid !== source.uid && (!sameModel || modelOf(u) === modelOf(source)));
  const servers = useNames([...new Set(list.map(serverOf).filter((s) => s !== ""))]);

  const pick = (units: Unit[], on: boolean) => {
    const next = new Map(value);
    for (const u of units)
      if (on) next.set(u.uid, u);
      else next.delete(u.uid);
    onChange(next);
  };
  const anchor = useRef("");
  const pickRow = (uid: string, on: boolean, range: boolean) => {
    const at = list.findIndex((u) => u.uid === uid);
    const from = range ? list.findIndex((u) => u.uid === anchor.current) : -1;
    pick(from < 0 ? list.slice(at, at + 1) : list.slice(Math.min(from, at), Math.max(from, at) + 1), on);
    anchor.current = uid;
  };
  const every = list.length > 0 && list.every((u) => value.has(u.uid));
  return (
    <section className="cp-col cp-col-list">
      <StepTitle n={step}>{t("copy.whom")}</StepTitle>
      <div className="sq lan-sq cp-sq">
        <input
          value={typed}
          placeholder={t("copy.search")}
          aria-label={t("copy.search")}
          onChange={(e) => setTyped(e.target.value)}
        />
      </div>
      <div className="cp-tools">
        <span className="bk-scope-l">{t("copy.show")}</span>
        {modelOf(source) !== "" && (
          <Chip on={sameModel} onChange={setSameModel}>
            {modelOf(source)}
          </Chip>
        )}
        {typeof serverId === "string" && (
          <Chip on={sameServer} onChange={setSameServer}>
            {t("copy.sameServer")}
          </Chip>
        )}
      </div>
      <div className="cp-tools">
        <label className="cp-all">
          <input type="checkbox" checked={every} disabled={!list.length} onChange={() => pick(list, !every)} />
          <span>{t("copy.pickShown", { n: list.length })}</span>
        </label>
        <span className="sel-cnt">{t("copy.picked", { n: value.size })}</span>
      </div>
      <div className="cp-list">
        {list.map((u) => {
          const missed = missedBy(choice, u);
          const { ip } = u.properties;
          return (
            <label key={u.uid} className="cp-row cp-pick">
              <input
                type="checkbox"
                checked={value.has(u.uid)}
                onChange={(e) =>
                  pickRow(u.uid, e.target.checked, e.nativeEvent instanceof MouseEvent && e.nativeEvent.shiftKey)
                }
              />
              <span className="cp-name">
                <Icon name="cctv" /> {u.name}
              </span>
              <span className="cp-meta">
                {[servers.get(serverOf(u)), modelOf(u), typeof ip === "string" && ip].filter(Boolean).join(" · ")}
              </span>
              {missed.length > 0 && (
                <span className="cp-note">
                  {t("copy.missed", { list: missed.map((m) => t(`copy.missed.${m}`)).join(", ") })}
                </span>
              )}
            </label>
          );
        })}
        {!list.length && (
          <div className="empty">
            {found.error ? problemText(found.error) : t(found.isFetching ? "common.loading" : "common.nothing")}
          </div>
        )}
        {found.hasNextPage && (
          <Button small busy={found.isFetchingNextPage} onClick={() => void found.fetchNextPage()}>
            {t("common.more")}
          </Button>
        )}
      </div>
      <p className="sub cp-hint">{t("copy.shift")}</p>
    </section>
  );
}

function serverOf({ properties: { serverId } }: Unit): string {
  return typeof serverId === "string" ? serverId : "";
}

function Chip({ on, onChange, children }: { on: boolean; onChange: (on: boolean) => void; children: string }) {
  return (
    <button
      type="button"
      className={on ? "stchip bk-chip on" : "stchip bk-chip"}
      aria-pressed={on}
      onClick={() => onChange(!on)}
    >
      <span className="stchip-lab">{children}</span>
    </button>
  );
}
