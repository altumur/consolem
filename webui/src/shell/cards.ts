import { channelCard } from "../cards/channel";
import { recorderCard } from "../cards/ipsrv";
import { periphCards } from "../cards/periph";
import { acsCards } from "../cards/vms.acs";
import { cameraCard } from "../cards/vms.camera";
import { inputCard } from "../cards/vms.input";
import { posCard } from "../cards/vms.pos";
import { speakerCard } from "../cards/vms.talk";
import type { ProfileCard } from "../core/kinds/card";

// Новая карточка — строка здесь. Убрать строку — объект откроется формой по схеме
export const CARDS: readonly ProfileCard[] = [
  cameraCard,
  recorderCard,
  channelCard,
  ...acsCards,
  // После СКУД: реле СКУД — её подобъект
  ...periphCards,
  speakerCard,
  inputCard,
  posCard,
];
