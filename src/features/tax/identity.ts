import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/api/client";

export const entities = {
  unknown: "Not specified", individual: "Individual", sole_proprietor: "Sole proprietor",
  partnership: "Partnership", ltd: "Limited company (Ltd)", plc: "Public limited company (PLC)", other: "Other",
};

export interface TaxIdentity {
  year: number;
  entity: keyof typeof entities;
  source: "verified" | "declared" | "unknown";
  regime: "PIT" | "CIT" | "review";
  cit_mode: "standard" | "scenarios" | "review";
  size: "micro" | "small" | "medium" | "large" | "unclassified";
  turnover: string;
  recorded_turnover: string;
  external_turnover: string;
  fixed_assets: string | null;
  declared_turnover: string | null;
  professional_services: boolean | null;
  alerts: string[];
}

type Changes = Pick<TaxIdentity, "external_turnover" | "fixed_assets" | "declared_turnover" | "professional_services">
  & { entity?: TaxIdentity["entity"] };

export function useIdentity(year: number) {
  return useQuery({
    queryKey: ["taxIdentity", year],
    queryFn: async () => {
      const { data } = await apiClient.get<TaxIdentity>("/tax/identity", { params: { year } });
      if (data.year !== year) throw new Error("Incorrect tax year");
      return data;
    },
    staleTime: 0,
  });
}

export function useSaveIdentity(year: number) {
  const client = useQueryClient();
  return useMutation({
    mutationKey: ["saveTaxIdentity", year],
    mutationFn: (changes: Changes) => apiClient.put("/tax/identity", changes, { params: { year } }),
    onSuccess: async () => {
      await Promise.all(["taxIdentity", "taxReport", "taxCompliance", "taxProfile"].map(key =>
        client.invalidateQueries({ queryKey: [key] })));
    },
  });
}
