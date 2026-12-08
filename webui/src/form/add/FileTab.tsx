import { useQuery } from "@tanstack/react-query";
import { useState, type DragEvent } from "react";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitsQuery } from "../../core/units/lists";
import { Button } from "../../ui/Button";
import { matches } from "../../ui/pages";
import { saveCsv } from "../../ui/csv";
import { SearchBox } from "../../ui/SearchBox";
import { toast } from "../../ui/toasts";
import { csvDevices, csvSample, decodeCsv, parseCsv } from "./csv";
import { deviceKinds, isRtsp, knownVendor, newDevice, vendorsOf } from "./device";
import { FileTable, STATES, type Line, type State } from "./FileTable";
import { addressOf } from "./issues";
import { editAdd, useAdd } from "./store";
import type { Facts } from "./useFacts";
import { usePush } from "./usePush";

/** Вкладка «Из файла»: CSV со списком устройств. */
export function FileTab({ facts }: { facts: Facts }) {
  const t = useT();
  const file = useAdd((s) => s.file);
  const read = async (list: FileList | null) => {
    const picked = list?.[0];
    if (!picked) return;
    try {
      const rows = parseCsv(decodeCsv(await picked.arrayBuffer()));
      if (rows.length) editAdd({ file: { name: picked.name, rows } });
      else toast(t("add.file.empty"));
    } catch {
      toast(t("add.file.unreadable"));
    }
  };
  return (
    <div className="plan-left-body">
      <div className="dev-wrap">
        {file ? <Lines key={file.name} facts={facts} onFiles={read} /> : <Drop onFiles={read} />}
      </div>
    </div>
  );
}

type OnFiles = (list: FileList | null) => Promise<void>;
function useDrop(onFiles: OnFiles) {
  const [over, setOver] = useState(false);
  return {
    over,
    handlers: {
      onDragOver: (e: DragEvent) => {
        e.preventDefault();
        setOver(true);
      },
      onDragLeave: () => setOver(false),
      onDrop: (e: DragEvent) => {
        e.preventDefault();
        setOver(false);
        void onFiles(e.dataTransfer.files);
      },
    },
  };
}
const Picker = ({ onFiles }: { onFiles: OnFiles }) => (
  <input type="file" accept=".csv,text/csv" onChange={(e) => void onFiles(e.target.files)} />
);

function Drop({ onFiles }: { onFiles: OnFiles }) {
  const t = useT();
  const { over, handlers } = useDrop(onFiles);
  const sample = () => {
    const headers = {
      ip: t("add.f.ip"),
      port: t("add.f.port"),
      vendor: t("add.f.vendor"),
      model: t("add.f.model"),
      login: t("add.csv.login"),
      password: t("add.f.password"),
      identifier: "ID",
      short: t("add.f.short"),
      name: t("add.csv.name"),
      lat: t("add.f.lat"),
      lon: t("add.f.lon"),
      azimuth: t("add.f.azimuth"),
      archive: t("add.csv.archive"),
      record: t("add.f.record"),
      folder: t("add.f.folder"),
      rtsp: t("add.csv.rtsp"),
    };
    const row = { ip: "192.168.1.100", port: "80", vendor: "Hikvision", model: "DS-2CD2143G2", login: "admin" };
    saveCsv("devices-example.csv", csvSample(headers, { ...row, record: t("add.record.motion") }));
  };
  return (
    <div className={over ? "csv-drop over" : "csv-drop"} {...handlers}>
      <b>{t("add.file.drop")}</b>
      <p className="sub">{t("add.file.or")}</p>
      <label className="btn pri" style={{ display: "inline-flex", color: "var(--one-accent-on)" }}>
        {t("add.file.pick")}
        <Picker onFiles={onFiles} />
      </label>{" "}
      <Button onClick={sample}>{t("add.file.sample")}</Button>
      <p className="sub" style={{ margin: "10px 0 0" }}>
        {t("add.file.about")}
      </p>
    </div>
  );
}

function useLines(facts: Facts): Line[] {
  const t = useT();
  const system = useSystem();
  const { file, rows, server } = useAdd((s) => s);
  const folders = useQuery(unitsQuery({ implements: "core.folder/1", domainId: facts.domainId })).data ?? [];
  const archives = facts.archives(server || facts.firstServer);
  const camera = deviceKinds(system)[0] ?? "camera";
  const vendors = vendorsOf(system, camera);
  const byName = (list: readonly { uid: string; name: string }[]) => (name: string) =>
    list.find((x) => x.name === name || x.uid === name)?.uid ?? null;
  const planned = new Set(rows.map((r) => addressOf(r.device) || r.device.rtsp));
  const found = csvDevices(file?.rows ?? [], {
    camera,
    vendor: (name) => knownVendor(vendors, name),
    archive: byName(archives),
    folder: byName(folders),
  });
  return found.map((line, i) => {
    const device = newDevice(line.device);
    const unknown =
      !line.skip && device.kind === camera && !isRtsp(system, device) && !knownVendor(vendors, device.vendor);
    return {
      ...line,
      n: i + 1,
      state: line.skip || line.problems.length ? "bad" : unknown ? "fix" : "ok",
      planned: planned.has(addressOf(device) || device.rtsp),
      why: [
        ...(line.skip ? [t("add.file.skip")] : line.problems.map((p) => t(`add.file.why.${p}`))),
        ...(unknown ? [t("add.file.why.vendor")] : []),
      ],
    };
  });
}

function Lines({ facts, onFiles }: { facts: Facts; onFiles: OnFiles }) {
  const t = useT();
  const push = usePush();
  const { file, folder, server } = useAdd((s) => s);
  const { over, handlers } = useDrop(onFiles);
  const lines = useLines(facts);
  const [marked, setMarked] = useState<ReadonlySet<number>>(new Set());
  const [query, setQuery] = useState("");
  const [state, setState] = useState<State | null>(null);
  const can = (l: Line) => l.state !== "bad" && !l.planned;
  const shown = lines.filter(
    ({ device: d, ...l }) => (!state || l.state === state) && matches(query, d.ip, d.vendor, d.model, d.name),
  );
  const free = shown.filter(can);
  const picked = lines.filter((l) => can(l) && marked.has(l.n));
  const all = free.length > 0 && free.every((l) => marked.has(l.n));
  const mark = (list: readonly Line[], on: boolean) => {
    const ids = new Set(list.map((l) => l.n));
    setMarked(new Set([...[...marked].filter((n) => !ids.has(n)), ...(on ? ids : [])]));
  };
  const serverId = server || facts.firstServer;
  const put = () => {
    push(
      picked.map(({ device }) => ({
        source: "file",
        device: newDevice({ ...device, folder: device.folder || folder }),
        serverId,
        domainId: facts.domainId,
      })),
    );
    setMarked(new Set());
  };
  return (
    <>
      <div className={over ? "csv-drop csv-file over" : "csv-drop csv-file"} {...handlers}>
        <span className="csv-file-name">
          {t("add.file.sum", {
            name: file?.name ?? "",
            n: lines.length,
            ok: lines.filter((l) => l.state !== "bad").length,
          })}
        </span>
        <label className="btn s" style={{ display: "inline-flex" }}>
          {t("add.file.other")}
          <Picker onFiles={onFiles} />
        </label>
      </div>
      <div className="dev-search-head">
        <div className="dev-toolbar">
          <div className="dev-toolbar-row">
            <input
              type="checkbox"
              aria-label={t("add.markAll")}
              checked={all}
              disabled={!free.length}
              onChange={() => mark(free, !all)}
            />
            <span />
            <SearchBox value={query} placeholder={t("add.file.find")} onChange={setQuery} />
            <div className="dev-toolbar-actions">
              {STATES.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={s === state ? "stchip on" : "stchip"}
                  aria-pressed={s === state}
                  onClick={() => setState(s === state ? null : s)}
                >
                  <span className="stchip-lab">{t(`add.file.state.${s}`)}</span>
                  <span className="stchip-cnt">{lines.filter((l) => l.state === s).length}</span>
                </button>
              ))}
              <Button primary small disabled={!picked.length} onClick={put}>
                {t("add.toPlanN", { n: picked.length })}
              </Button>
            </div>
          </div>
        </div>
      </div>
      <FileTable lines={shown} can={can} marked={marked} onMark={(l, on) => mark([l], on)} />
    </>
  );
}
