import { useT } from "../../core/i18n/I18n";
import { START, type Conditions } from "./conditions";
import { useFacets, useKinds } from "./queries";
import type { Names } from "./words";

const CHANGES = ["cam.set", "rule.set", "role.set"];
const FAILED_LOGIN = "login.fail";
const ROOT = "root";

/** Готовые поиски: только по тому, что в этой системе есть. */
export function useExamples(names: Names): { label: string; conditions: Conditions }[] {
  const t = useT();
  const kinds = useKinds();
  const counts = useFacets()?.counts;
  const changes = CHANGES.filter((k) => kinds?.has(k));
  const camera = [...(counts?.deviceId.keys() ?? [])].find(names.isCamera);
  const only = (field: "kind" | "deviceId", value: string[]) => ({ ...START.only, [field]: value });
  return [
    ...(changes.length
      ? [
          {
            label: t("log.example.changes"),
            conditions: { ...START, range: "7d" as const, only: only("kind", changes) },
          },
        ]
      : []),
    ...(kinds?.has(FAILED_LOGIN)
      ? [
          {
            label: t("log.example.logins"),
            conditions: { ...START, range: "7d" as const, only: only("kind", [FAILED_LOGIN]) },
          },
        ]
      : []),
    ...(counts?.actor.has(ROOT)
      ? [
          {
            label: t("log.example.users", { user: ROOT }),
            conditions: { ...START, levels: ["audit" as const], not: { ...START.not, actor: [ROOT] } },
          },
        ]
      : []),
    { label: t("log.example.errors"), conditions: { ...START, levels: ["error"] } },
    ...(camera
      ? [
          {
            label: t("log.example.alarms", { x: names.object(camera) }),
            conditions: {
              ...START,
              range: "7d" as const,
              levels: ["alarm" as const],
              only: only("deviceId", [camera]),
            },
          },
        ]
      : []),
  ];
}
