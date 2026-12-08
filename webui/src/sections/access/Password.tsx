import { useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import { Dialog } from "../../ui/Dialog";
import { Icon } from "../../ui/Icon";
import { toast } from "../../ui/toasts";
import { useAccess } from "./AccessProvider";
import { makePassword, passwordProblem, passwordRules } from "./checks";
import { Foot, Labeled } from "./Controls";
import { patchUsers } from "./edits";
import type { User } from "./model";
import { useAccessReference } from "./useWords";

/** Поле пароля: показать, придумать, правила политики. */
export function PasswordField({
  login,
  value,
  onChange,
}: {
  login: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const t = useT();
  const { passwordPolicy } = useAccessReference();
  const [shown, setShown] = useState(false);
  return (
    <div className="acc-wz-f" style={{ marginBlockStart: 12 }}>
      <Labeled label={t("access.password.label")}>
        {(id) => (
          <div className="acc-pwd">
            <input
              id={id}
              type={shown ? "text" : "password"}
              autoComplete="new-password"
              value={value}
              onChange={(e) => onChange(e.target.value)}
            />
            <Button small onClick={() => setShown(!shown)}>
              {t(shown ? "common.hide" : "access.password.show")}
            </Button>
            <Button
              small
              onClick={() => {
                setShown(true);
                onChange(makePassword(Math.max(10, passwordPolicy.minLength)));
              }}
            >
              {t("access.password.make")}
            </Button>
          </div>
        )}
      </Labeled>
      <div className="acc-rules">
        {passwordRules(passwordPolicy, value, login).map(([key, ok]) => (
          <span key={key} className={value ? (ok ? "ok" : "bad") : ""}>
            {ok && value ? <Icon name="check" size={12} /> : "•"} {t(key, { n: passwordPolicy.minLength })}
          </span>
        ))}
      </div>
      <p className="acc-hint" style={{ marginBlockStart: 8 }}>
        {t("access.password.note")}
      </p>
    </div>
  );
}

export function PasswordDialog({ user, onClose }: { user: User; onClose: () => void }) {
  const t = useT();
  const { change } = useAccess();
  const { passwordPolicy } = useAccessReference();
  const [password, setPassword] = useState("");
  return (
    <Dialog
      title={t("access.password.title", { login: user.login })}
      onClose={onClose}
      foot={
        <Foot
          action={t("access.toDraft")}
          disabled={!!passwordProblem(passwordPolicy, password, user.login)}
          onClose={onClose}
          onDone={() => {
            if (!change(patchUsers(user.id, () => ({ password })))) return;
            onClose();
            toast(t("access.password.drafted"));
          }}
        />
      }
    >
      <PasswordField login={user.login} value={password} onChange={setPassword} />
    </Dialog>
  );
}
