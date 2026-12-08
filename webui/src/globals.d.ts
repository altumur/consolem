/** Сборка для проверок: в ней есть учебный язык (vite.config.ts) */
declare const __TEST_LANGUAGES__: boolean;
/** Каталог обучения этой сборки (tools/learn-catalog.ts) */
declare const __LEARN_CATALOG__: { version: string | null; available: boolean };
interface Window {
  /** Модули загрузились: читает assets/load-guard.js */
  appReady?: boolean;
}
