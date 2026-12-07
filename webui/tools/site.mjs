// React-часть сайта Pages: node tools/site.mjs ПАПКА → ПАПКА/next/ и ПАПКА/p/NN/ для каждого прототипа.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const webui = path.resolve(import.meta.dirname, "..");
const out = process.argv[2] && path.resolve(process.argv[2]);
if (!out) throw new Error("Куда собирать: node tools/site.mjs ПАПКА");

function build(target, proto) {
  const args = ["node_modules/vite/bin/vite.js", "build", "--mode", "demo", "--logLevel", "warn", "--outDir", target];
  const env = { ...process.env, CONSOLEM_PROTO: proto ?? "" };
  return spawnSync("node", args, { cwd: webui, env, stdio: "inherit" }).status === 0;
}

if (!build(path.join(out, "next"))) process.exit(1);
const protos = path.join(webui, "protos");
for (const name of fs.existsSync(protos) ? fs.readdirSync(protos).sort() : []) {
  if (!/^\d+$/.test(name)) continue;
  const target = path.join(out, "p", name);
  if (build(target, name)) continue;
  // Сломанный прототип не держит остальной сайт
  console.log(`::error::Прототип ${name} не собрался`);
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(target, { recursive: true });
  const text = `Прототип ${name} не собрался. Причина — в GitHub Actions.`;
  fs.writeFileSync(path.join(target, "index.html"), `<!doctype html><meta charset="utf-8"><p>${text}</p>\n`);
}
