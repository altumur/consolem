import type { Export } from "../../core/api/gen/contract.schemas";
import { usePending } from "../../core/deletion/deletion";
import { useT } from "../../core/i18n/I18n";
import { useSystem } from "../../core/kinds/SystemProvider";
import { useNav } from "../../core/nav/nav";
import { isRunning } from "../../form/export/exports";
import { Icon, type IconName } from "../../ui/Icon";
import { useExports, useJobWords, useOpenExport } from "./useExports";

export function ExportList() {
  const t = useT();
  const { can } = useSystem();
  const go = useNav((s) => s.go);
  const jobs = useExports().data;
  const open = useOpenExport();
  const words = useJobWords(jobs ?? []);
  return (
    <aside id="aside">
      <div className="tree" id="tree">
        {can("createExport") && (
          <Row
            icon="plus"
            on={!open}
            name={t("exp.new")}
            onOpen={() => {
              go({ app: "exp" });
            }}
          />
        )}
        {jobs?.map((job) => (
          <JobRow
            key={job.id}
            job={job}
            on={job.id === open?.id}
            title={words.title(job)}
            when={words.when(job.parts[0])}
            onOpen={() => {
              go({ app: "exp", job: job.id });
            }}
          />
        ))}
        {jobs?.length === 0 && (
          <p className="sub" style={{ padding: "8px 12px" }}>
            {t("exp.empty")}
          </p>
        )}
      </div>
    </aside>
  );
}

interface JobProps {
  job: Export;
  on: boolean;
  title: string;
  when: string;
  onOpen: () => void;
}
function JobRow({ job, on, title, when, onOpen }: JobProps) {
  const t = useT();
  const deleting = usePending(job.id);
  const running = isRunning(job);
  const dot = job.state === "done" ? "ok" : job.state === "failed" ? "bad" : running ? "run" : "";
  return (
    <Row icon={job.request.mode === "frame" ? "scan-eye" : "download"} on={on} name={title} sub={when} onOpen={onOpen}>
      {deleting && <span className="bd off">{t("exp.deleting")}</span>}
      <span className={`exp-dot ${dot}`} title={t(`exp.state.${job.state}`)}>
        {running && `${String(job.progress.percent)}%`}
      </span>
    </Row>
  );
}

interface RowProps {
  icon: IconName;
  on: boolean;
  name: string;
  sub?: string;
  onOpen: () => void;
  children?: React.ReactNode;
}
function Row({ icon, on, name, sub, onOpen, children }: RowProps) {
  return (
    <div
      className={on ? "n on" : "n"}
      role="button"
      tabIndex={0}
      aria-current={on ? "page" : undefined}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter") onOpen();
      }}
    >
      <span className="tw" />
      <span className="ici">
        <Icon name={icon} />
      </span>
      <span className="nm">
        {name}
        {sub && <small className="sub"> {sub}</small>}
      </span>
      {children}
    </div>
  );
}
