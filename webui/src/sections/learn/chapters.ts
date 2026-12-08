// Темы и главы по порядку: «тема.глава». ID — навсегда: по ним ссылаются адрес показа, learn-catalog.json и ассистент.
// ID удалённой главы другой главе не дают. Названия — в словаре: learn.t.<тема>, learn.t.<тема.глава>, «….why» — зачем.
export const CHAPTERS = [
  "tree.slices",
  "tree.status",
  "tree.services",
  "folders.list",
  "folders.content",
  "folders.subfolder",
  "folders.move",
  "folders.unfiled",
  "storage.table",
  "storage.unrecorded",
  "storage.new",
  "wizards.steps",
  "wizards.draft",
  "wizards.storage",
  "wizards.role",
  "wizards.short",
  "rules.start",
  "rules.simple",
  "rules.condition",
  "rules.branches",
  "rules.template",
  "rules.search",
  "rules.logic",
  "rules.events",
  "rules.flow",
  "rules.actions",
  "rules.modes-what",
  "rules.modes-manual",
  "rules.modes-overlap",
  "rules.modes-off",
] as const;

export type ChapterId = (typeof CHAPTERS)[number];
type TopicOf<C> = C extends `${infer T}.${string}` ? T : never;
export type TopicId = TopicOf<ChapterId>;
export const topicOf = <C extends ChapterId>(id: C) => id.slice(0, id.indexOf(".")) as TopicOf<C>;
