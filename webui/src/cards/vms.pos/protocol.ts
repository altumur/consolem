/** Правки вслед за протоколом: без полей RS-232 сервер откажет, с чужими — тоже. */
export function protocolEdits(
  protocol: string,
  now: Readonly<Record<string, unknown>>,
  baudRate: unknown,
): Record<string, unknown> {
  return {
    ...(protocol === "rs232"
      ? { comPort: now["comPort"] ?? "COM1", baudRate: now["baudRate"] ?? baudRate }
      : { comPort: undefined, baudRate: undefined, parity: undefined }),
    ...(protocol !== "udp" && { udpMaxPacket: undefined }),
  };
}
