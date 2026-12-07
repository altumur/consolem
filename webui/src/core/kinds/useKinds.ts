import { useQuery } from "@tanstack/react-query";
import { listKinds } from "../api/gen/contract";

export function useKinds() {
  return useQuery({ queryKey: ["kinds"], queryFn: () => listKinds() });
}
