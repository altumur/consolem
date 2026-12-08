import { expect, test } from "vitest";
import { csv, unquoteFormula } from "./csv";

test("таблица: кавычки, разделитель и формулы", () => {
  expect(
    csv([
      ["a,b", 'x"y'],
      ["=1+1", -5],
    ]),
  ).toBe('"a,b","x""y"\r\n\'=1+1,-5');
  expect(csv([["a,b", "c;d"]], ";")).toBe('a,b;"c;d"');
  expect(unquoteFormula("'=1")).toBe("=1");
});
