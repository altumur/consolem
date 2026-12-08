import { cameraCard } from "../cards/vms.camera";
import { domainCard } from "../cards/core.domain";
import { folderCard } from "../cards/core.folder";
import { detectorCard, subdetectorCard } from "../cards/vms.detector";
import { serverCard } from "../cards/vms.server";
import type { ProfileCard } from "../core/kinds/card";

// Новая карточка — строка здесь. Убрать строку — объект откроется формой по схеме
export const CARDS: readonly ProfileCard[] = [
  cameraCard,
  detectorCard,
  subdetectorCard,
  domainCard,
  folderCard,
  serverCard,
];
