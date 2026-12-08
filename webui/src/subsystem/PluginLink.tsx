import { openUnitSetupUi } from "../core/api/gen/contract";
import type { Unit } from "../core/api/gen/contract.schemas";
import { useT } from "../core/i18n/I18n";
import { useLanguage } from "../core/i18n/language";
import { useProblemText } from "../core/i18n/useProblemText";
import { useSystem } from "../core/kinds/SystemProvider";
import { Button } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { toast } from "../ui/toasts";
import { parseUrl } from "./address";

// Адрес от сервера, который выполнил бы код в консоли
const isCode = (url: string) => /^(javascript|data|vbscript):$/.test(parseUrl(url, location.href)?.protocol ?? "");

/** «Страница плагина»: страница подсистемы в новой вкладке (setupUi.mode: tab). */
export function PluginLink({ unit }: { unit: Unit }) {
  const t = useT();
  const lang = useLanguage();
  const problemText = useProblemText();
  const { kinds, can } = useSystem();
  const page = kinds.get(unit.kind)?.setupUi;
  if (page?.mode !== "tab" || !(page.kinds ?? [unit.kind]).includes(unit.kind)) return null;
  if (!unit.capabilities?.includes("setupUi")) return null;
  const label = (
    <>
      <Icon name="external-link" />
      {t("card.pluginPage")}
    </>
  );
  if (page.url) {
    if (isCode(page.url)) return null;
    const query = new URLSearchParams({ type: unit.kind, id: unit.uid, lang }).toString();
    const href = `${page.url}${page.url.includes("?") ? "&" : "?"}${query}`;
    return (
      <a className="btn s" href={href} target="_blank" rel="noopener">
        {label}
      </a>
    );
  }
  if (!can("openUnitSetupUi")) return null;
  const open = async () => {
    // Вкладку открывают сразу: после ответа сервера браузер её уже не откроет
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    try {
      const { url } = await openUnitSetupUi(unit.uid);
      if (isCode(url)) throw new TypeError(url);
      if (tab) tab.location.href = new URL(url, location.href).href;
    } catch (e) {
      tab?.close();
      toast(e instanceof TypeError ? t("page.address.bad") : problemText(e));
    }
  };
  return (
    <Button small onClick={() => void open()}>
      {label}
    </Button>
  );
}
