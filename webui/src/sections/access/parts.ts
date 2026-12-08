// Как администратор читает права: функции и классы доступа по группам
const FEATURES: Record<string, readonly string[]> = {
  login: [
    "WEB_UI_LOGIN",
    "IS_GUARD_ROLE",
    "MINMAX_BUTTON_ALLOWED",
    "SHOW_ERROR_MESSAGES",
    "ALLOW_BUTTON_MENU_CAMERA",
    "ALLOW_SHOW_TITLES",
    "GROUP_PANEL",
    "OBJECT_PANEL_AND_CAMERA_SEARCH_PANEL",
  ],
  setup: [
    "DEVICES_SETUP",
    "ARCHIVES_SETUP",
    "DETECTORS_SETUP",
    "REALTIME_RECOGNITION_SETUP",
    "PROGRAMMING_SETUP",
    "USERS_RIGHTS_SETUP",
    "SETTINGS_SETUP",
    "DOMAIN_MANAGING_OPS",
  ],
  layouts: ["LAYOUTS_TAB", "CHANGING_LAYOUTS", "ADD_CAMERA_TO_LAYOUT_IN_MONITORING", "EDIT_PTZ_PRESETS"],
  archive: [
    "SEARCH",
    "COMMENT",
    "EXPORT",
    "ALLOW_UNPROTECTED_EXPORT",
    "ALLOW_DELETE_RECORDS",
    "ALLOW_SHOW_PRIVACY_VIDEO_IN_ARCHIVE",
    "ALLOW_SHOW_FACES_IN_LIVE",
    "CONFIDENTIAL_BOOKMARKS",
  ],
  journal: ["SYSTEM_JOURNAL"],
};
const CLASSES: Record<string, readonly string[]> = {
  video: ["cam", "tel", "arch"],
  sound: ["mic", "spk"],
  automation: ["sens", "relay", "pos", "macro"],
  security: ["acfa"],
  client: ["vw", "plug"],
};

/** Коды по группам, в порядке системы; незнакомые — в «Прочее». Пустых групп нет. */
function split(parts: Record<string, readonly string[]>, codes: readonly string[]): [string, string[]][] {
  const partOf = (code: string) => Object.keys(parts).find((p) => parts[p]?.includes(code)) ?? "other";
  return [...Object.keys(parts), "other"]
    .map((p): [string, string[]] => [p, codes.filter((c) => partOf(c) === p)])
    .filter(([, list]) => list.length);
}
export const featureParts = (codes: readonly string[]) => split(FEATURES, codes);
export const classParts = (codes: readonly string[]) => split(CLASSES, codes);
