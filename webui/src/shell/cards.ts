import { cameraCard } from "../cards/vms.camera";
import { volumeCard } from "../cards/vms.volume";
import type { ProfileCard } from "../core/kinds/card";

// Новая карточка — строка здесь. Убрать строку — объект откроется формой по схеме
export const CARDS: readonly ProfileCard[] = [cameraCard, volumeCard];
