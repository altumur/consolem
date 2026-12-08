import type { ReactNode } from "react";
import { useT } from "../../core/i18n/I18n";
import { ProfileMenu, ProfileSelect } from "./Profile";
import { SendSwitch } from "./SendSwitch";
import { editAdd, useAdd } from "./store";

interface Props {
  /** Чьи настройки можно взять с другой камеры; без него — только свои или умолчания */
  like?: { domainId: string; vendor: string; model: string };
  /** У устройства есть «Отправлять настройки» */
  sends?: boolean;
  children: ReactNode;
}
/** Низ вкладки: с какими настройками добавить и «В план». */
export function TabFoot({ like, sends = true, children }: Props) {
  const t = useT();
  const send = useAdd((s) => s.send);
  return (
    <div className="plan-left-ft dev-footer-manual dev-foot-col">
      <div className="dev-foot-row">
        <div className="dev-footer-params">
          <div className="dev-mode-field">{like ? <ProfileMenu like={like} /> : <ProfileSelect />}</div>
        </div>
        {sends && <SendSwitch on={send} onChange={(on) => editAdd({ send: on })} />}
        {children}
      </div>
      {sends && <p className="sub dev-send-hint">{t(send ? "add.sendOn" : "add.sendOff")}</p>}
    </div>
  );
}
