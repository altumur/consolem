import { useT } from "../core/i18n/I18n";
import { Confirm } from "../ui/Confirm";
import type { Question } from "./bridge/asking";
import type { Owner } from "./messages";

const SHOWN = 10;

interface Props {
  owner: Owner;
  question: Question;
  onAnswer: (yes: boolean) => void;
}
/** Вопрос страницы. Кто спрашивает, пишет консоль: страница не выдаст свой вопрос за вопрос консоли. */
export function PageQuestion({ owner, question, onAnswer }: Props) {
  const t = useT();
  const { title, text, lose, keep, notes = [], action, danger = false, count } = question;
  return (
    <Confirm
      asker={
        owner.section === null
          ? t("page.asker.kind", { kind: owner.label })
          : t("page.asker.section", { section: owner.label })
      }
      title={title}
      action={action}
      danger={danger}
      {...(count !== undefined && { count })}
      onConfirm={() => {
        onAnswer(true);
      }}
      onClose={() => {
        // Confirm закрывает окно и перед согласием: отказ засчитываем после него
        queueMicrotask(() => onAnswer(false));
      }}
    >
      <p style={{ whiteSpace: "pre-wrap" }}>{text}</p>
      <List head={t("page.ask.lose")} items={lose} />
      <List head={t("page.ask.keep")} items={keep} />
      {notes.map((note) => (
        <p key={note}>{note}</p>
      ))}
    </Confirm>
  );
}

function List({ head, items = [] }: { head: string; items: readonly string[] | undefined }) {
  const t = useT();
  if (!items.length) return null;
  return (
    <>
      <p>{head}</p>
      <ul className="bk-del">
        {items.slice(0, SHOWN).map((item, i) => (
          <li key={i}>{item}</li>
        ))}
        {items.length > SHOWN && <li>{t("page.ask.more", { n: items.length - SHOWN })}</li>}
      </ul>
    </>
  );
}
