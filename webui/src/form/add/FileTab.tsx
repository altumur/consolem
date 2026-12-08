import { useQuery } from "@tanstack/react-query";
import { useState, type DragEvent } from "react";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { unitsQuery } from "../../core/units/lists";
import { Button } from "../../ui/Button";
import { saveCsv } from "../../ui/csv";
import { csvDevices, csvSample, decodeCsv, parseCsv } from "./csv";
import { deviceKinds, isRtsp, knownVendor, modelsOf, newDevice, vendorsOf, type Device } from "./device";
import { FileLines } from "./FileLines";
import type { Line } from "./FileTable";
import { addressOf } from "./issues";
import { editAdd, fileKey, useAdd } from "./store";
import type { Facts } from "./useFacts";

/** Вкладка «Из файла»: CSV со списком устройств. */
export function FileTab({ facts }: { facts: Facts }) {
  const t = useT();
  const file = useAdd((s) => s.file);
  const [error, setError] = useState("");
  const read = async (list: FileList | null) => {
    const picked = list?.[0];
    if (!picked) return;
    setError("");
    try {
      const rows = parseCsv(decodeCsv(await picked.arrayBuffer()));
      editAdd({ file: rows.length ? { name: picked.name, rows, n: Date.now() } : null });
      if (!rows.length) setError(t("add.file.empty"));
    } catch {
      editAdd({ file: null });
      setError(t("add.file.unreadable"));
    }
  };
  return (
    <div className="plan-left-body">
      <div className={file ? "dev-wrap" : "dev-wrap dev-wrap-scroll"}>
        {file ? <Lines key={file.n} facts={facts} onFiles={read} /> : <Drop facts={facts} onFiles={read} />}
        {error && <div className="nt err">{error}</div>}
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

function Drop({ facts, onFiles }: { facts: Facts; onFiles: OnFiles }) {
  const t = useT();
  const archive = facts.archiveOptions("")[0]?.label;
  const folder = facts.folders[0]?.label;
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
    const all = { vendor: "Hikvision", port: "80", login: "admin", password: "password" };
    saveCsv(
      "devices-example.csv",
      csvSample(headers, [
        {
          ...all,
          ...{ ip: "192.168.1.101", model: "DS-2CD2143G2", identifier: "16", short: "1" },
          ...{ name: t("add.csv.camera", { x: 101 }), lat: "53.212558", lon: "50.204991", azimuth: "0" },
          ...{ archive: archive ?? "", record: t("add.record.motion"), folder: folder ?? "" },
        },
        {
          ...all,
          ...{ ip: "192.168.1.200", model: "DS-7716NI-I4/16P", short: "nvr1", name: t("add.csv.nvr") },
          ...{ lat: "53.21", lon: "50.20", record: t("add.record.none") },
        },
        {
          ...all,
          ...{ ip: "192.168.1.210", port: "554", vendor: "RTSP", model: "8_channel_device", short: "dvr1" },
          ...{ name: t("add.csv.dvr"), record: t("add.record.none"), rtsp: t("add.csv.dvrUrl") },
        },
      ]),
    );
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
  const { file, rows, server, done } = useAdd((s) => s);
  const folders = useQuery(unitsQuery({ implements: "core.folder/1", domainId: facts.domainId })).data ?? [];
  const at = server || facts.firstServer;
  const reach = facts.archives(at);
  const every = facts.archiveOptions("");
  const camera = deviceKinds(system)[0] ?? "camera";
  const vendors = vendorsOf(system, camera);
  const found = csvDevices(file?.rows ?? [], {
    camera,
    vendor: (name) => knownVendor(vendors, name),
    archive: (name) => {
      const own = server ? reach.find((a) => a.name === name || a.uid === name)?.uid : undefined;
      const any = every.find((a) => a.label === name || a.value === name)?.value;
      return own ?? (server && any ? null : (any ?? ""));
    },
    folder: (name) => folders.find((f) => f.name === name || f.uid === name)?.uid ?? null,
    name: (row, n, hub) => (hub ? row.model || t("add.csv.hub") : t("add.csv.camera", { x: row.ip ?? n })),
  });
  return found.map((line, i) => {
    const device = newDevice(line.device);
    const key = addressOf(device) || device.rtsp;
    const odd = line.skip || device.kind !== camera || device.rtsp ? null : oddity(device);
    return {
      ...line,
      n: i + 1,
      state: line.skip || line.problems.length ? "bad" : odd ? "fix" : "ok",
      planned:
        key && !line.problems.length ? rows.find((r) => (addressOf(r.device) || r.device.rtsp) === key)?.id : undefined,
      added: done[fileKey(facts.domainId, device)],
      why: [...line.problems, ...(odd ? [odd] : [])].map((p) => t(`add.file.why.${p}`)),
    };
  });
  function oddity(d: Device): "rtsp" | "vendor" | "model" | null {
    if (isRtsp(system, d)) return "rtsp";
    if (!knownVendor(vendors, d.vendor)) return vendors.length ? "vendor" : null;
    const models = modelsOf(system, camera, d.vendor);
    return models.length && !models.includes(d.model) ? "model" : null;
  }
}

function Lines({ facts, onFiles }: { facts: Facts; onFiles: OnFiles }) {
  const t = useT();
  const name = useAdd((s) => s.file?.name ?? "");
  const { over, handlers } = useDrop(onFiles);
  const lines = useLines(facts);
  const skipped = lines.filter((l) => l.skip).length;
  return (
    <>
      <div className={over ? "csv-drop csv-file over" : "csv-drop csv-file"} {...handlers}>
        <span className="csv-file-name">
          {t("add.file.sum", {
            name,
            n: lines.length,
            ok: lines.filter((l) => l.state !== "bad" && !l.planned && !l.added).length,
          })}
          {skipped > 0 && t("add.file.sumSkip", { n: skipped })}
        </span>
        <label className="btn s" style={{ display: "inline-flex" }}>
          {t("add.file.other")}
          <Picker onFiles={onFiles} />
        </label>
      </div>
      <FileLines lines={lines} facts={facts} />
    </>
  );
}
