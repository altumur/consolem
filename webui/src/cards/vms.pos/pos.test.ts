import { expect, test } from "vitest";
import { dragArea, overflows, setSide, START_AREA } from "./area";
import { protocolEdits } from "./protocol";
import { bounds, fullColor, highlight, visibleLines, type ReceiptRules } from "./receiptText";

const RULES: ReceiptRules = {
  start: ["чек"],
  end: ["СПАСИБО"],
  byStart: false,
  ignoreCase: true,
  billsOnly: false,
  eraseOnEnd: false,
};
const LINES = ["КАССА 3", "ЧЕК 12", "Хлеб 54", "СПАСИБО", "ОЖИДАНИЕ"];

test("границы чека", () => {
  expect(bounds(LINES, RULES)).toEqual({ first: 1, last: 3 });
  expect(bounds(LINES, { ...RULES, byStart: true })).toEqual({ first: 1, last: -1 });
  expect(bounds(LINES, { ...RULES, ignoreCase: false }).first).toBe(-1);
});

test("что видит оператор", () => {
  expect(visibleLines(LINES, { ...RULES, billsOnly: true })).toEqual(LINES.slice(1, 4));
  expect(visibleLines(LINES, { ...RULES, eraseOnEnd: true })).toEqual(LINES.slice(0, 4));
  expect(visibleLines(LINES, RULES)).toEqual(LINES);
});

test("подсветка: слово, вся строка, наложение", () => {
  const word = { msg: "хлеб" };
  expect(highlight("Хлеб 54", [word])).toEqual([
    { text: "Хлеб", word },
    { text: " 54", word: null },
  ]);
  const whole = { msg: "54", wholeLine: true };
  expect(highlight("Хлеб 54", [word, whole])).toEqual([{ text: "Хлеб 54", word: whole }]);
  const other = { msg: "леб 5" };
  expect(highlight("Хлеб 54", [word, other])[0]).toEqual({ text: "Хлеб", word });
  expect(highlight("Хлеб", [{ msg: "хлеб", caseSensitive: true }])).toEqual([{ text: "Хлеб", word: null }]);
});

test("короткий цвет", () => {
  expect(fullColor("#0aF")).toBe("#00aaFF");
  expect(fullColor(undefined)).toBe("#000000");
});

test("зона не выходит за кадр и не меньше предела", () => {
  expect(dragArea(START_AREA, "move", -1, 1)).toEqual({ ...START_AREA, x: 0, y: 0.26 });
  expect(dragArea(START_AREA, "se", 1, 1)).toEqual({ x: 0.02, y: 0.04, w: 0.98, h: 0.96 });
  expect(dragArea(START_AREA, "nw", 1, 1)).toEqual({ x: 0.46, y: 0.7, w: 0.08, h: 0.08 });
  expect(setSide(START_AREA, "x", 90).x).toBe(0.48);
  expect(setSide(START_AREA, "w", 1).w).toBe(0.08);
});

test("строки не помещаются", () => {
  expect(overflows(["a"], 0.06, START_AREA)).toBe(false);
  expect(overflows(new Array<string>(20).fill("a"), 0.06, START_AREA)).toBe(true);
  expect(overflows(["a".repeat(60)], 0.06, START_AREA)).toBe(true);
});

test("поля протокола живут только с ним", () => {
  expect(protocolEdits("rs232", {}, 9600)).toEqual({ comPort: "COM1", baudRate: 9600, udpMaxPacket: undefined });
  expect(protocolEdits("rs232", { comPort: "COM2" }, 9600)["comPort"]).toBe("COM2");
  expect(protocolEdits("udp", {}, 9600)).toEqual({ comPort: undefined, baudRate: undefined, parity: undefined });
});
