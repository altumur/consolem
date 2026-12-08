import { describe, expect, test } from "vitest";
import { ipRange, parseTargets, SERVER_PORT } from "./addresses";
import { csvDevices, decodeCsv, parseCsv } from "./csv";
import { parseGbt } from "./gbt";

describe("адреса", () => {
  test("диапазон — включая концы, не больше 500", () => {
    expect(ipRange("10.0.0.254", "10.0.1.1")).toEqual(["10.0.0.254", "10.0.0.255", "10.0.1.0", "10.0.1.1"]);
    expect(ipRange("10.0.0.2", "10.0.0.1")).toBeNull();
    expect(ipRange("10.0.0.0", "10.0.1.244")).toBeNull();
    expect(ipRange("10.0.0.300", "10.0.1.1")).toBeNull();
  });
  test("список адресов серверов: IP, диапазон, подсеть, порт, повтор и мусор", () => {
    const { targets, bad, over } = parseTargets("10.0.0.1:99, 10.0.0.1 10.0.0.1; 10.0.0.8-9\n10.1.0.0/30 сервер", 100);
    expect(targets.map((t) => `${t.ip}:${t.port}`)).toEqual([
      "10.0.0.1:99",
      `10.0.0.1:${SERVER_PORT}`,
      `10.0.0.8:${SERVER_PORT}`,
      `10.0.0.9:${SERVER_PORT}`,
      `10.1.0.1:${SERVER_PORT}`,
      `10.1.0.2:${SERVER_PORT}`,
    ]);
    expect(bad).toEqual(["сервер"]);
    expect(over).toBe(false);
    expect(parseTargets("10.0.0.0/8", 5)).toMatchObject({ over: true, targets: { length: 5 } });
  });
  test("GB/T28181", () => {
    const id = "34020000001320000001";
    expect(parseGbt(`${id}/5000-5100@${id}-10.0.0.1/1.2.3.4`)).toMatchObject({ sip: `${id}-10.0.0.1/1.2.3.4` });
    expect(parseGbt(id)).toEqual({ error: "noServer" });
    expect(parseGbt(`${id}/9-1@${id}`)).toEqual({ error: "portRange" });
    expect(parseGbt(`${id}@${id}-`)).toEqual({ error: "tail" });
    expect(parseGbt(`${id}@${id}-10.0.0`)).toEqual({ error: "local" });
  });
});

describe("CSV", () => {
  const known = {
    camera: "camera",
    vendor: (v: string) => (v.toLowerCase() === "hikvision" ? "Hikvision" : null),
    archive: (name: string) => (name === "А" ? "a1" : null),
    folder: () => null,
    name: () => "",
  };
  test("заголовок на любом языке, запятая в кавычках", () => {
    expect(parseCsv('Модель,IP-адрес,Имя объекта\r\nX,10.0.0.1,"Вход, двор"\r\n')).toEqual([
      { model: "X", ip: "10.0.0.1", name: "Вход, двор" },
    ]);
  });
  test("без заголовка — порядок Axxon One; потерянная запятая перед режимом записи", () => {
    const [row] = parseCsv("10.0.0.1,80,V,M,u,p,7,Имя,1,2,А,Всегда");
    expect(row).toMatchObject({ ip: "10.0.0.1", identifier: "7", archive: "А", record: "Всегда" });
    expect(row?.azimuth).toBeUndefined();
  });
  test("устройства: поправка производителя, пропуск, повтор, чужой архив", () => {
    const list = csvDevices(
      [
        { ip: "10.0.0.1", vendor: "HIKVISION", model: "X", archive: "А" },
        { ip: "10.0.0.1", vendor: "hikvision", model: "X", archive: "Б" },
        { identifier: "3/1" },
        { ip: "10.0.0.9", vendor: "Hikvision", model: "NVR 16", identifier: "авто" },
      ],
      known,
    );
    expect(list[0]?.device).toMatchObject({ kind: "camera", vendor: "Hikvision", archive: "a1", record: "motion" });
    expect(list[1]?.problems).toEqual(["archive", "twice"]);
    expect(list[2]?.skip).toBe(true);
    expect(list[3]?.device).toMatchObject({ kind: "ipsrv", identifier: "" });
  });
  test("UTF-32 с меткой", () => {
    const codes = [0xfeff, ..."Да".split("").map((c) => c.charCodeAt(0))];
    expect(decodeCsv(new Uint32Array(codes).buffer)).toBe("Да");
  });
});
