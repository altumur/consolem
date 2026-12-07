import path from "node:path";

// Кто кого видит (docs/react-plan.md, раздел 4): импорт только из своего слоя и слоёв левее.
const TIERS = [["core"], ["ui"], ["tree", "form", "subsystem"], ["cards", "sections", "assistant"], ["shell"]];
const tierOf = (dir) => TIERS.findIndex((names) => names.includes(dir));
// Папки этих слоёв не видят соседей: карточка — другую карточку, раздел — другой раздел.
const SEPARATE = new Set(["cards", "sections"]);

// Путь внутри src. Файлы прямо в src — вход приложения, им можно всё.
function srcParts(file) {
  const parts = file.split(path.sep);
  const at = parts.lastIndexOf("src");
  return at < 0 ? null : parts.slice(at + 1);
}

/** @type {import("eslint").Rule.RuleModule} */
export const layers = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      unknown: "Папки «{{dir}}» нет в списке слоёв (eslint/layers.js).",
      up: "Слой «{{from}}» не видит «{{to}}»: импорт только справа налево.",
      neighbour: "«{{from}}» не видит «{{to}}»: карточки и разделы независимы.",
    },
  },
  create(context) {
    const from = srcParts(context.filename);
    if (!from || from.length < 2) return {};
    const fromTier = tierOf(from[0]);
    function check(node, source) {
      if (typeof source !== "string" || !source.startsWith(".")) return;
      const to = srcParts(path.resolve(path.dirname(context.filename), source));
      if (!to) return;
      const toTier = tierOf(to[0]);
      if (toTier < 0 || toTier > fromTier) {
        context.report({ node, messageId: "up", data: { from: from[0], to: to[0] } });
      } else if (from[0] === to[0] && SEPARATE.has(from[0]) && from[1] !== to[1]) {
        const name = (p) => p.slice(0, 2).join("/");
        context.report({ node, messageId: "neighbour", data: { from: name(from), to: name(to) } });
      }
    }
    return {
      Program(node) {
        if (fromTier < 0) context.report({ node, messageId: "unknown", data: { dir: from[0] } });
      },
      ImportDeclaration: (n) => check(n, n.source.value),
      ExportAllDeclaration: (n) => check(n, n.source.value),
      ExportNamedDeclaration: (n) => n.source && check(n, n.source.value),
      ImportExpression: (n) => check(n, n.source.value),
    };
  },
};
