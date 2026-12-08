import { useId } from "react";
import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import type { Login } from "./readFolder";

interface Props {
  value: Login;
  onChange: (value: Login) => void;
  onConnect: () => void;
}
export function NetLogin({ value, onChange, onConnect }: Props) {
  const t = useT();
  const id = useId();
  return (
    <div className="sp-net">
      <b className="sp-net-h">{t("files.net")}</b>
      <div>
        <label htmlFor={`${id}u`}>{t("stor.nas.login")}</label>
        <input
          id={`${id}u`}
          className="sp-nu"
          autoComplete="off"
          title={t("stor.nas.loginHint")}
          value={value.login}
          onChange={(e) => onChange({ ...value, login: e.target.value })}
        />
      </div>
      <div>
        <label htmlFor={`${id}p`}>{t("stor.nas.password")}</label>
        <input
          id={`${id}p`}
          className="sp-np"
          type="password"
          autoComplete="new-password"
          value={value.password}
          onChange={(e) => onChange({ ...value, password: e.target.value })}
        />
      </div>
      <Button small onClick={onConnect}>
        {t("files.connect")}
      </Button>
    </div>
  );
}
