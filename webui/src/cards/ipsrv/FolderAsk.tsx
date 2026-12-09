import { useRef, useState, type ReactNode } from "react";
import { FormattedMessage } from "react-intl";
import type { Unit } from "../../core/api/gen/contract.schemas";
import { useDrafts } from "../../core/draft/drafts";
import { useT } from "../../core/i18n/I18n";
import { foldersOf, setFolders } from "../../tree/movedUnits";
import { useAllFolders, type FolderName } from "../../tree/useAllFolders";
import { Confirm } from "../../ui/Confirm";
import { Marked } from "../../ui/Marked";
import { matches } from "../../ui/pages";
import { toast } from "../../ui/toasts";
import { channelNo } from "./parts";

const SEARCH_FROM = 8;
const bold = (x: ReactNode) => <b key="n">{x}</b>;

interface Props {
  unit: Unit;
  cameras: readonly Unit[];
  folder: FolderName;
  onClose: () => void;
}
/** Регистратор — в папку; вместе с ним — отмеченные камеры: сами они его папку не берут. */
export function FolderAsk({ unit, cameras, folder, onClose }: Props) {
  const t = useT();
  const drafts = useDrafts((s) => s.drafts);
  const { all } = useAllFolders();
  const places = new Map(cameras.map((c) => [c.uid, foldersOf(c, drafts[c.uid])]));
  const isIn = ({ uid }: Unit) => places.get(uid)?.includes(folder.uid) ?? false;
  const isLoose = ({ uid }: Unit) => !places.get(uid)?.length;
  const uids = (list: readonly Unit[]) => new Set(list.map((c) => c.uid));
  // Камеры без расположения, скорее всего, ещё никуда не клали
  const [picked, setPicked] = useState(() => uids(cameras.filter(isLoose)));
  const search = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const free = cameras.filter((c) => !isIn(c));
  const found = cameras.filter((c) => matches(q, c.name, channelNo(c)));
  const n = picked.size;
  const add = () => {
    const name = folder.name;
    for (const u of [unit, ...cameras.filter((c) => picked.has(c.uid))])
      setFolders(u, [...new Set([...foldersOf(u), folder.uid])]);
    toast(n ? t("ips.folders.doneAll", { n, name }) : t("ips.folders.doneOne", { name }));
  };
  const where = (c: Unit) => {
    if (isIn(c)) return t("ips.folders.here");
    if (isLoose(c)) return t("ips.folders.loose");
    const names = (places.get(c.uid) ?? []).map((uid) => all?.find((f) => f.uid === uid)?.name ?? "");
    return names.filter(Boolean).join(", ");
  };
  const mark = (label: string, list: readonly Unit[]) => (
    <button type="button" className="lk lk-act" onClick={() => setPicked(uids(list))}>
      {label}
    </button>
  );
  return (
    <Confirm
      title={t("ips.folders.title")}
      action={n ? t("ips.folders.addAll", { n }) : t("ips.folders.addOne")}
      {...(cameras.length >= SEARCH_FROM && { focus: search })}
      onConfirm={add}
      onClose={onClose}
    >
      <p>{t("ips.folders.ask", { name: unit.name, folder: folder.name })}</p>
      <p>{t("ips.folders.askCameras")}</p>
      <div className="ips-fa-tools">
        {cameras.length >= SEARCH_FROM && (
          <input
            type="search"
            ref={search}
            placeholder={t("ips.folders.find")}
            aria-label={t("ips.folders.findName")}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        )}
        <span className="ips-fa-l">{t("ips.folders.mark")}</span>
        {mark(t("ips.folders.loose"), free.filter(isLoose))}
        {mark(t("ips.folders.markAll"), free)}
        {mark(t("ips.folders.markNone"), [])}
      </div>
      <div className="ips-fa-list">
        {found.map((c) => (
          <label key={c.uid} className={isIn(c) ? "ips-fa-row dis" : "ips-fa-row"}>
            <input
              type="checkbox"
              checked={isIn(c) || picked.has(c.uid)}
              disabled={isIn(c)}
              onChange={({ target }) =>
                setPicked(uids(free.filter(({ uid }) => (uid === c.uid ? target.checked : picked.has(uid)))))
              }
            />
            <span className="ips-fa-no">{channelNo(c)}</span>
            <span title={c.name}>
              <Marked text={c.name} q={q} />
            </span>
            <span className="ips-fa-w" title={where(c)}>
              {where(c)}
            </span>
          </label>
        ))}
        {!found.length && (
          <div className="ips-fa-row dis">
            <span />
            <span />
            <span>{t("tree.found.none")}</span>
          </div>
        )}
      </div>
      <div className="ips-fa-foot">
        <FormattedMessage id="ips.folders.marked" values={{ n, total: cameras.length, b: bold }} />
        {q.trim() && t("ips.folders.shown", { n: found.length, total: cameras.length })}
      </div>
    </Confirm>
  );
}
