import { domainCard } from "../cards/core.domain";
import { folderCard } from "../cards/core.folder";
import { archiveCard } from "../cards/vms.archive";
import { cameraCard } from "../cards/vms.camera";
import { detectorCard, subdetectorCard } from "../cards/vms.detector";
import { edgeCard } from "../cards/vms.edge";
import { serverCard } from "../cards/vms.server";
import { volumeCard } from "../cards/vms.volume";
import type { ProfileCard } from "../core/kinds/card";

// Новая карточка — строка здесь. Убрать строку — объект откроется формой по схеме
export const CARDS: readonly ProfileCard[] = [
  cameraCard,
  detectorCard,
  subdetectorCard,
  domainCard,
  folderCard,
  serverCard,
  archiveCard,
  volumeCard,
  edgeCard,
];
