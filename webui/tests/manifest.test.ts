import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { build } from "vite";
import { expect, test } from "vitest";
import { cspProblems } from "../tools/vite-manifest.ts";

const root = path.resolve(import.meta.dirname, "..");

test("сборка для консоли: повтор даёт те же байты, MANIFEST.json называет все файлы", { timeout: 60_000 }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "consolem-build-"));
  try {
    const once = async (name: string) => {
      const outDir = path.join(tmp, name);
      await build({ root, mode: "console", logLevel: "error", build: { outDir, emptyOutDir: true } });
      return fs
        .readdirSync(outDir, { recursive: true, withFileTypes: true })
        .filter((e) => e.isFile())
        .map((e) => path.join(e.parentPath, e.name))
        .sort()
        .map((f) => [path.relative(outDir, f), fs.readFileSync(f, "base64")]);
    };
    const first = await once("a");
    expect(await once("b")).toEqual(first);
    const manifest = JSON.parse(fs.readFileSync(path.join(tmp, "a/MANIFEST.json"), "utf8")) as { name: string }[];
    const names = first.map(([name]) => name).filter((name) => name !== "MANIFEST.json");
    expect(manifest.map((m) => m.name).sort()).toEqual(names);
  } finally {
    fs.rmSync(tmp, { recursive: true });
  }
});

test.each([
  ["<script>alert(1)</script>", "встроенный <script>"],
  ['<button onclick="x()">', "атрибут onclick"],
  ['<base href="x">', "<base>"],
  ['<script src="/assets/a.js"></script>', "путь от корня сайта: страница живёт под /backend/"],
])("%s под CSP не годится", (html, problem) => {
  expect(cspProblems(html)).toEqual([problem]);
});
