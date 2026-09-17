import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";

export interface Banner {
  id: string;
  image_url: string;
  link_url?: string;
  position: string;
  active: boolean;
  sort_order: number;
  description?: string | null;
  market_code?: string;  // references app_markets.market_code (NOT app_countries.code)
}

/**
 * Hook to fetch banners by position, optionally scoped to a market.
 * @param position   - 'home', 'companies', or 'applicants'
 * @param marketCode - active market (e.g. 'KW', 'SA', 'AE'); fetches all if omitted
 */
export function useBannersQuery(position: string, marketCode?: string) {
  return useQuery<Banner[]>({
    queryKey: ["banners", position, marketCode],
    queryFn: async () => {
      let q = supabase
        .from("banners")
        .select("*")
        .eq("position", position)
        .eq("active", true);

      if (marketCode) {
        q = q.eq("market_code", marketCode);
      }

      const { data, error } = await q.order("sort_order", { ascending: true });

      if (error) throw error;
      return data || [];
    },
    staleTime: 1000 * 60 * 5, // 5 minutes cache
  });
}

