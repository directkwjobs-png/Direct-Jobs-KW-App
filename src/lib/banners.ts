import { useQuery } from "@tanstack/react-query";
import { supabase } from "./supabase";

export interface Banner {
  id: string;
  image_url: string;
  link_url?: string;
  position: string;
  active: boolean;
  sort_order: number;
}

/**
 * Hook to fetch banners by position.
 * @param position - 'home', 'companies', or 'applicants'
 */
export function useBannersQuery(position: string) {
  return useQuery<Banner[]>({
    queryKey: ["banners", position],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("banners")
        .select("*")
        .eq("position", position)
        .eq("active", true)
        .order("sort_order", { ascending: true });

      if (error) throw error;
      return data || [];
    },
    staleTime: 1000 * 60 * 5, // 5 minutes cache
  });
}
