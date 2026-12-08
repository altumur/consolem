import { setZone } from "../zone";
import { queryOptions } from "@tanstack/react-query";
import { getListKindsUrl, getMe, getReference } from "../api/gen/contract";
import type { KindsList } from "../api/gen/contract.schemas";
import { request } from "../api/send";

export const referenceQuery = queryOptions({ queryKey: ["reference"], queryFn: () => getReference() });
export const meQuery = queryOptions({
  queryKey: ["me"],
  queryFn: async () => {
    const me = await getMe();
    setZone(me.timezone);
    return me;
  },
});

interface KindsAnswer {
  etag: string;
  list: KindsList;
}
/** Описания видов. Перечитывание — с If-None-Match: описания не изменились — остаётся прежний объект, экран не мигает. */
export const kindsQuery = queryOptions({
  queryKey: ["kinds"],
  queryFn: async ({ client }): Promise<KindsAnswer> => {
    const was = client.getQueryData<KindsAnswer>(["kinds"]);
    const headers: Record<string, string> = was?.etag ? { "If-None-Match": was.etag } : {};
    const res = await request("GET", getListKindsUrl(), undefined, headers);
    if (res.status === 304 && was) return was;
    return { etag: res.headers["etag"] ?? "", list: res.body as KindsList };
  },
});
