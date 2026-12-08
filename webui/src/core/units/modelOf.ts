import type { Unit } from "../api/gen/contract.schemas";

/** Производитель и модель одной строкой. */
export const modelOf = ({ properties: { vendor, model } }: Pick<Unit, "properties">) =>
  [vendor, model].filter((x) => typeof x === "string" && x !== "").join(" ");
