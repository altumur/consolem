/** Сравнение версий по числам: 3.0.0.9 старше 3.0.0.42. Хвост после пробела («x64») не в счёт. */
export function compareVersions(a: string, b: string): number {
  const parts = (v: string) => (v.split(" ")[0] ?? "").split(".").map((x) => parseInt(x, 10) || 0);
  const x = parts(a);
  const y = parts(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return d;
  }
  return 0;
}
