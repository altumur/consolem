import { createNodeResolver, importX } from "eslint-plugin-import-x";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";
import { layers } from "./eslint/layers.js";

const domSearch = [
  "querySelector",
  "querySelectorAll",
  "getElementById",
  "getElementsByClassName",
  "getElementsByTagName",
].map((name) => ({
  selector: `MemberExpression[property.name='${name}']`,
  message: "Поиск по DOM — только в ui/ (docs/react-plan.md, раздел 4, правило 10).",
}));
const noHtml = "Разметка строкой запрещена: React экранирует сам.";
const banned = [
  { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: noHtml },
  { selector: "Property[key.name='dangerouslySetInnerHTML']", message: noHtml },
  { selector: "AssignmentExpression[left.property.name=/^(innerHTML|outerHTML)$/]", message: noHtml },
  {
    selector: ":matches(Program, Program > ExportNamedDeclaration) > VariableDeclaration[kind!='const']",
    message: "Общая изменяемая переменная модуля запрещена: состояние — в хранилище.",
  },
];

export default tseslint.config(
  { ignores: ["dist", "node_modules", "guards", "src/core/api/gen", "protos"] },
  { linterOptions: { reportUnusedDisableDirectives: "error" } },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: {
        project: ["tsconfig.json", "tsconfig.node.json", "guards/tsconfig.json"],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
    },
  },
  {
    files: ["**/src/**/*.{ts,tsx}"],
    plugins: { "import-x": importX, "react-hooks": reactHooks, local: { rules: { layers } } },
    settings: {
      "import-x/extensions": [".ts", ".tsx"],
      "import-x/parsers": { "@typescript-eslint/parser": [".ts", ".tsx"] },
      "import-x/resolver-next": [createNodeResolver({ extensions: [".ts", ".tsx", ".js", ".json"] })],
    },
    rules: {
      ...reactHooks.configs.flat.recommended.rules,
      "import-x/no-cycle": ["error", { ignoreExternal: true }],
      "local/layers": "error",
      "no-eval": "error",
      "no-new-func": "error",
      "no-restricted-syntax": ["error", ...banned, ...domSearch],
    },
  },
  // ui/ ищет по DOM (фокус, размеры), вход — корневой узел страницы
  { files: ["**/src/ui/**/*.{ts,tsx}", "src/main.tsx"], rules: { "no-restricted-syntax": ["error", ...banned] } },
);
