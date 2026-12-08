import { useState } from "react";
import { useT } from "../../core/i18n/I18n";
import { learning, startShow } from "../../core/learn/mode";
import { Button } from "../../ui/Button";
import { Confirm } from "../../ui/Confirm";
import { Icon } from "../../ui/Icon";
import type { ChapterId, TopicId } from "./chapters";

interface PlayProps {
  topic: TopicId;
  chapter: ChapterId | null;
  label: string;
  primary?: boolean;
}
/** Показ начинает только человек: на его время вкладка уходит от рабочих данных. */
export function PlayButton({ topic, chapter, label, primary = false }: PlayProps) {
  const t = useT();
  const [asking, setAsking] = useState(false);
  const start = () => startShow(topic, chapter);
  return (
    <>
      <Button small primary={primary} onClick={() => (learning ? start() : setAsking(true))}>
        <Icon name="play" />
        {label}
      </Button>
      {asking && (
        <Confirm
          title={t("learn.ask")}
          action={t("learn.start")}
          warn={t("learn.ask.alarms")}
          onConfirm={start}
          onClose={() => setAsking(false)}
        >
          {t("learn.ask.safe")}
        </Confirm>
      )}
    </>
  );
}
