import { useDomainChoice, useDomains } from "../core/domain/domain";
import { useNav } from "../core/nav/nav";

/** Что открыто в «Оборудовании». Объект не выбирали — первый домен. */
export function useOpened(): string | undefined {
  const { app, node } = useNav((s) => s.place);
  const domain = useDomainChoice();
  const first = useDomains().data?.[0]?.uid;
  return app === "hw" ? (node ?? domain ?? first) : undefined;
}
