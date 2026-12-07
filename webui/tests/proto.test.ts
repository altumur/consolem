import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { build, type Plugin } from "vite";
import { expect, test } from "vitest";
import { protoFiles } from "../tools/vite-proto.ts";

const root = path.resolve(import.meta.dirname, "..");

async function code(plugins: Plugin[]) {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "consolem-proto-"));
  try {
    await build({ root, mode: "demo", logLevel: "error", plugins, build: { outDir, emptyOutDir: true } });
    const assets = path.join(outDir, "assets");
    const js = fs.readdirSync(assets).filter((f) => f.endsWith(".js"));
    return js.map((f) => fs.readFileSync(path.join(assets, f), "utf8")).join("\n");
  } finally {
    fs.rmSync(outDir, { recursive: true });
  }
}

test("прототип меняет надпись и добавляет файл, основной их не видит", { timeout: 60_000 }, async () => {
  const proto = fs.mkdtempSync(path.join(os.tmpdir(), "consolem-proto-src-"));
  try {
    fs.mkdirSync(path.join(proto, "src/shell"), { recursive: true });
    const rail = fs.readFileSync(path.join(root, "src/shell/Rail.tsx"), "utf8");
    expect(rail).toContain('label: "Оборудование"');
    const changed = `import { LABEL } from "./label";\n${rail.replace('label: "Оборудование"', "label: LABEL")}`;
    fs.writeFileSync(path.join(proto, "src/shell/Rail.tsx"), changed);
    fs.writeFileSync(path.join(proto, "src/shell/label.ts"), 'export const LABEL = "Надпись прототипа";\n');
    const withProto = await code([protoFiles(root, proto)]);
    expect(withProto).toContain("Надпись прототипа");
    expect(withProto).not.toContain("Оборудование");
    // Общие файлы прототип берёт из основного
    expect(withProto).toContain("Видов объектов");
    expect(await code([])).not.toContain("Надпись прототипа");
  } finally {
    fs.rmSync(proto, { recursive: true });
  }
});
