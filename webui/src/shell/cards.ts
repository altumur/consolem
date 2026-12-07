import { cameraCard } from "../cards/vms.camera";
import { detectorCard, subdetectorCard } from "../cards/vms.detector";
import type { ProfileCard } from "../core/kinds/card";

// Новая карточка — строка здесь. Убрать строку — объект откроется формой по схеме
export const CARDS: readonly ProfileCard[] = [cameraCard, detectorCard, subdetectorCard];
