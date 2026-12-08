import { useT } from "../../core/i18n/I18n";
import { Button } from "../../ui/Button";
import { Icon } from "../../ui/Icon";
import type { Action, Clash } from "./bindings";
import type { PadState } from "./usePad";
import { useWords } from "./useWords";

interface Props {
  action: Action;
  pad: PadState;
}
/** Строка действия: кнопка, её правка и помеха под строкой. */
export function ActionRow({ action, pad }: Props) {
  const t = useT();
  const { actionName, actionIn } = useWords();
  const { now, byDefault } = pad;
  const { id } = action;
  const button = now[id];
  const picking = pad.picking === id;
  const clash = pad.clash(id);
  const same = pad.catalog.filter((a) => button && a.function !== action.function && now[a.id] === button);
  const hit = pad.pressed !== null && pad.pressed === button;
  const start = byDefault[id];
  const resetTip = t("kbd.reset", { button: start ?? t("kbd.resetNone") });
  return (
    <>
      <tr className={["kb-tr", picking && "kb-on", hit && "kb-hit"].filter(Boolean).join(" ")}>
        <td className="kb-a">
          {actionName(action)}
          {same.length > 0 && (
            <small className="sub kb-also">{t("kbd.also", { list: same.map(actionIn).join(", ") })}</small>
          )}
        </td>
        <td className="kb-k" colSpan={picking || !pad.canEdit ? 2 : 1}>
          {picking ? (
            <PickBox pad={pad} id={id} />
          ) : (
            <>
              {button ? <kbd className="kb-key">{button}</kbd> : <span className="sub">{t("kbd.none")}</span>}
              {pad.isDirty(id) && (
                <span className="kb-dot" role="img" title={t("kbd.dirty")} aria-label={t("kbd.dirty")} />
              )}
              {pad.fixed && (
                <span className="kb-lock" title={t("kbd.fixed")}>
                  <Icon name="lock" size={12} />
                </span>
              )}
            </>
          )}
        </td>
        {!picking && pad.canEdit && (
          <td className="kb-x">
            <div className="kb-xb">
              <Button small onClick={() => pad.pick(id)}>
                {t(button ? "kbd.change" : "kbd.assign")}
              </Button>
              {button ? (
                <IconButton icon="x" label={t("kbd.clear")} onClick={() => pad.clear(id)} />
              ) : (
                <span className="kb-ib-n" />
              )}
              {start === button ? (
                <span className="kb-ib-n" />
              ) : (
                <IconButton icon="rotate-ccw" label={resetTip} onClick={() => pad.assign(id, start)} />
              )}
            </div>
          </td>
        )}
      </tr>
      {clash && <ClashRow action={action} clash={clash} pad={pad} />}
    </>
  );
}

function IconButton({ icon, label, onClick }: { icon: "x" | "rotate-ccw"; label: string; onClick: () => void }) {
  return (
    <button type="button" className="kb-ib" title={label} aria-label={label} onClick={onClick}>
      <Icon name={icon} size={14} />
    </button>
  );
}

function PickBox({ id, pad }: { id: string; pad: PadState }) {
  const t = useT();
  return (
    <div className="kb-capbox">
      <span className="kb-cap" role="status">
        <Icon name="keyboard" size={14} />
        {t("kbd.cap")}
      </span>
      <select
        className="kb-pick"
        autoFocus
        aria-label={t("kbd.capList")}
        value=""
        onChange={(e) => pad.assign(id, e.target.value)}
      >
        <option value="">{t("kbd.capPick")}</option>
        {pad.buttons.map((b) => (
          <option key={b}>{b}</option>
        ))}
      </select>
      <IconButton icon="x" label={t("kbd.capStop")} onClick={() => pad.pick(null)} />
    </div>
  );
}

function ClashRow({ action, clash, pad }: Props & { clash: Clash }) {
  const t = useT();
  const { actionName, fnName } = useWords();
  const other = pad.catalog.find((a) => a.id === clash.other);
  const words = {
    button: clash.button,
    action: other ? actionName(other) : clash.other,
    fn: other ? fnName(other.function) : "",
  };
  const text = {
    globalButton: t(action.function === "global" ? "kbd.err.globalOwn" : "kbd.err.globalOther", words),
    duplicate: t("kbd.err.duplicate", words),
    unknownButton: t("kbd.err.unknownButton", words),
    unknownAction: t("kbd.err.unknownAction"),
  }[clash.reason];
  if (text === undefined) return null;
  return (
    <tr className="kb-conf">
      <td colSpan={3}>
        <div className="nt bk-warn" role="alert">
          <Icon name="triangle-alert" /> <span>{text}</span>
          {clash.reason === "duplicate" ? (
            <Button small primary onClick={() => pad.clear(clash.other)}>
              {t("kbd.move")}
            </Button>
          ) : (
            <Button small onClick={() => pad.pick(action.id)}>
              {t("kbd.another")}
            </Button>
          )}
          <button type="button" className="lk lk-act" onClick={() => pad.revert(action.id)}>
            {t("common.undo")}
          </button>
        </div>
      </td>
    </tr>
  );
}
