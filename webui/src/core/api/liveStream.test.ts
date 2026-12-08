import { expect, test, vi } from "vitest";
import type { StreamMessage } from "./gen/contract.schemas";
import { openStream, type Subscription } from "./liveStream";
import { ApiError } from "./problem";

function setup(putWatch: (client: string, ids: string[]) => Promise<unknown> = () => Promise.resolve()) {
  let send: (m: StreamMessage) => void = () => undefined;
  const reopen = vi.fn();
  const put = vi.fn(putWatch);
  const on = { onMessage: vi.fn(), onMissed: vi.fn() };
  const stream = openStream({
    ...on,
    watchMax: 3,
    putWatch: put,
    subscribe: (fn) => {
      send = fn;
      const sub: Subscription = Object.assign(() => undefined, { reopen });
      return sub;
    },
  });
  const hello = (clientId: string) => {
    send({ id: "1", at: "", type: "stream.hello", clientId });
  };
  return { stream, put, reopen, hello, ...on };
}
const settle = () => new Promise((ok) => setTimeout(ok, 0));

test("список наблюдаемых ждёт hello, без повторов и не больше предела", () => {
  const { stream, put, hello } = setup();
  stream.watch(["a", "b", "a", "c", "d"]);
  expect(put).not.toHaveBeenCalled();
  hello("k1");
  expect(put).toHaveBeenCalledExactlyOnceWith("k1", ["a", "b", "c"]);
  stream.watch(["a", "b", "c"]);
  expect(put).toHaveBeenCalledTimes(1);
});

test("404: новый поток со списком; после hello открытое перечитано, лишнего PUT нет", async () => {
  const { stream, put, reopen, hello, onMissed } = setup(() => Promise.reject(new ApiError(404, null)));
  stream.watch(["a"]);
  hello("k1");
  await settle();
  expect(reopen).toHaveBeenCalledExactlyOnceWith(["a"]);
  hello("k2");
  expect(onMissed).toHaveBeenCalledTimes(1);
  expect(put).toHaveBeenCalledTimes(1);
});

test("обрыв PUT: список уйдёт снова со следующим изменением", async () => {
  let fail = true;
  const { stream, put, hello, reopen } = setup(() =>
    fail ? Promise.reject(new ApiError(0, null)) : Promise.resolve(),
  );
  stream.watch(["a"]);
  hello("k1");
  await settle();
  fail = false;
  stream.watch(["a"]);
  expect(put).toHaveBeenCalledTimes(2);
  expect(reopen).not.toHaveBeenCalled();
});
