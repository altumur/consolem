import { expect, test } from "vitest";
import { createAsking } from "./asking";

const question = { title: "", text: "", action: "" };

test("три отказа подряд — пауза 10 секунд на все вопросы рамки; переход на страницу её снимает", async () => {
  let now = 0;
  let yes = false;
  const asking = createAsking(
    () => Promise.resolve(yes),
    () => false,
    () => now,
  );
  const refuse = async (times: number) => {
    yes = false;
    for (let i = 0; i < times; i++) expect(await asking.ask(question)).toBe(false);
  };
  await refuse(2);
  yes = true;
  expect(await asking.ask(question)).toBe(true);
  await refuse(3);
  await expect(asking.ask(question)).rejects.toMatchObject({ code: "BUSY" });
  now = 10_000;
  await refuse(3);
  asking.unmute();
  await refuse(1);
});

test("второй вопрос и вопрос поверх окна консоли — занято", async () => {
  const busy = { code: "BUSY" };
  const waiting = createAsking(
    () => new Promise(() => undefined),
    () => false,
  );
  void waiting.ask(question);
  await expect(waiting.ask(question)).rejects.toMatchObject(busy);
  const covered = createAsking(
    () => Promise.resolve(true),
    () => true,
  );
  await expect(covered.ask(question)).rejects.toMatchObject(busy);
});
