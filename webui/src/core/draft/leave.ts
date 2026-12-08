import { drafts } from "./drafts";

/** Кто держит непримененные правки: true — закрыть вкладку без вопроса нельзя. */
export const leaveGuards = new Set<() => boolean>([
  () => {
    const all = drafts.getState();
    return Object.keys(all.drafts).length + Object.keys(all.steps).length > 0;
  },
]);
