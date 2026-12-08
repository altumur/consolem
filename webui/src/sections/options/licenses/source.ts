import { createLicenseKey } from "../../../core/api/gen/contract";
import type { LicenseActivationFile } from "../../../core/api/gen/contract.schemas";

/** Откуда ключ. */
export interface Source {
  way: "file" | "serial" | "free" | "offline";
  serial: string;
  file: { id: string; name: string } | null;
  /** Файл запроса без интернета: какого домена, бесплатной ли версии */
  domain: string;
  free: boolean;
  request: LicenseActivationFile | null;
}
export const EMPTY_SOURCE = { serial: "", file: null, free: false, request: null };

export const isReady = ({ way, serial, file }: Source) =>
  way === "free" || (way === "serial" ? serial.trim() !== "" : file !== null);

export const activate = ({ way, serial, file }: Source) =>
  createLicenseKey(
    way === "serial" ? { serial: serial.trim() } : way === "free" ? { edition: "free" } : { fileId: file?.id ?? "" },
  );
