import { drafts } from "./drafts";

/** Кто держит непримененные правки: true — закрыть вкладку без вопроса нельзя. */
export const leaveGuards = new Set<() => boolean>([() => Object.keys(drafts.getState().drafts).length > 0]);
