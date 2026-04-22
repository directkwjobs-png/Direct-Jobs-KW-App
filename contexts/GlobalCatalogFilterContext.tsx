import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { readJobSeekerSectorsCache } from "../app/src/lib/catalogPrefetch";
import { supabase } from "../app/src/lib/supabase";

type SectorOption = {
  code: string;
  name_ar?: string | null;
  name_en?: string | null;
};

type GroupOption = {
  id: number;
  name_ar?: string | null;
  name_en?: string | null;
};

type ProfessionOption = {
  dbId: number;
  professionCode: string;
  name_ar?: string | null;
  name_en?: string | null;
  groupIds: number[];
};

type GlobalCatalogFilterState = {
  selectedSectorCode: string | null;
  selectedGroupId: number | null;
  selectedProfessionDbId: number | null;
  selectedProfessionCode: string | null;
  selectedProfessionLabel: string | null;
};

type GlobalCatalogFilterContextValue = GlobalCatalogFilterState & {
  sectors: SectorOption[];
  groups: GroupOption[];
  professions: ProfessionOption[];
  filteredProfessions: ProfessionOption[];
  loading: boolean;
  setSector: (code: string | null) => void;
  setGroup: (id: number | null) => void;
  setProfession: (p: ProfessionOption | null, label: string | null) => void;
  resetAll: () => void;
};

const GlobalCatalogFilterContext = createContext<GlobalCatalogFilterContextValue | null>(null);

export function GlobalCatalogFilterProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(false);
  const [sectors, setSectors] = useState<SectorOption[]>([]);
  const [groups, setGroups] = useState<GroupOption[]>([]);
  const [professions, setProfessions] = useState<ProfessionOption[]>([]);

  const [selectedSectorCode, setSelectedSectorCode] = useState<string | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
  const [selectedProfessionDbId, setSelectedProfessionDbId] = useState<number | null>(null);
  const [selectedProfessionCode, setSelectedProfessionCode] = useState<string | null>(null);
  const [selectedProfessionLabel, setSelectedProfessionLabel] = useState<string | null>(null);

  const fetchSectors = useCallback(async () => {
    const { data, error } = await supabase
      .from("app_sectors")
      .select("code,name_ar,name_en")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    if (error) {
      console.log("[global-filter] sectors error:", error);
      return;
    }
    setSectors((data || []) as SectorOption[]);
  }, []);

  const fetchSectorChildren = useCallback(async (sectorCode: string | null) => {
    if (!sectorCode) {
      setGroups([]);
      setProfessions([]);
      return;
    }

    const [groupsRes, profRes] = await Promise.all([
      supabase
        .from("app_sector_groups")
        .select("id,name_ar,name_en")
        .eq("sector_code", sectorCode)
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("app_professions")
        .select("id,profession_code,name_ar,name_en,parent_profession_id")
        .eq("sector_code", sectorCode)
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
    ]);

    if (groupsRes.error) console.log("[global-filter] groups error:", groupsRes.error);
    if (profRes.error) console.log("[global-filter] professions error:", profRes.error);

    const rawGroups = (groupsRes.data || []) as GroupOption[];
    setGroups(rawGroups);

    const rawProfs = ((profRes.data || []) as any[]).filter((p) => p.parent_profession_id == null);
    const profIds = rawProfs.map((p) => p.id).filter((x) => typeof x === "number");

    let linkMap = new Map<number, number[]>();
    if (profIds.length) {
      const linksRes = await supabase
        .from("app_group_professions")
        .select("group_id,profession_id")
        .in("profession_id", profIds);

      if (!linksRes.error && Array.isArray(linksRes.data)) {
        for (const r of linksRes.data as any[]) {
          const pid = Number(r.profession_id);
          const gid = Number(r.group_id);
          if (!Number.isFinite(pid) || !Number.isFinite(gid)) continue;
          const prev = linkMap.get(pid) || [];
          prev.push(gid);
          linkMap.set(pid, prev);
        }
      }
    }

    const mapped: ProfessionOption[] = rawProfs.map((p) => ({
      dbId: Number(p.id),
      professionCode: String(p.profession_code || ""),
      name_ar: p.name_ar ?? null,
      name_en: p.name_en ?? null,
      groupIds: linkMap.get(Number(p.id)) || [],
    }));
    setProfessions(mapped);
  }, []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    (async () => {
      const cached = await readJobSeekerSectorsCache();
      if (alive && cached?.length) {
        setSectors(
          cached.map((s) => ({
            code: s.code,
            name_ar: s.name_ar ?? null,
            name_en: s.name_en ?? null,
          }))
        );
      }
      await fetchSectors().catch(() => {});
      if (alive) setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [fetchSectors]);

  useEffect(() => {
    setLoading(true);
    fetchSectorChildren(selectedSectorCode)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [selectedSectorCode, fetchSectorChildren]);

  const setSector = useCallback((code: string | null) => {
    setSelectedSectorCode(code);
    setSelectedGroupId(null);
    setSelectedProfessionDbId(null);
    setSelectedProfessionCode(null);
    setSelectedProfessionLabel(null);
  }, []);

  const setGroup = useCallback((id: number | null) => {
    setSelectedGroupId(id);
    setSelectedProfessionDbId(null);
    setSelectedProfessionCode(null);
    setSelectedProfessionLabel(null);
  }, []);

  const setProfession = useCallback((p: ProfessionOption | null, label: string | null) => {
    setSelectedProfessionDbId(p?.dbId ?? null);
    setSelectedProfessionCode(p?.professionCode ?? null);
    setSelectedProfessionLabel(label ?? null);
  }, []);

  const resetAll = useCallback(() => {
    setSelectedSectorCode(null);
    setSelectedGroupId(null);
    setSelectedProfessionDbId(null);
    setSelectedProfessionCode(null);
    setSelectedProfessionLabel(null);
  }, []);

  const filteredProfessions = useMemo(() => {
    if (!selectedGroupId) return professions;
    return professions.filter((p) => p.groupIds.includes(selectedGroupId));
  }, [professions, selectedGroupId]);

  const value = useMemo<GlobalCatalogFilterContextValue>(
    () => ({
      selectedSectorCode,
      selectedGroupId,
      selectedProfessionDbId,
      selectedProfessionCode,
      selectedProfessionLabel,
      sectors,
      groups,
      professions,
      filteredProfessions,
      loading,
      setSector,
      setGroup,
      setProfession,
      resetAll,
    }),
    [
      selectedSectorCode,
      selectedGroupId,
      selectedProfessionDbId,
      selectedProfessionCode,
      selectedProfessionLabel,
      sectors,
      groups,
      professions,
      filteredProfessions,
      loading,
      setSector,
      setGroup,
      setProfession,
      resetAll,
    ]
  );

  return <GlobalCatalogFilterContext.Provider value={value}>{children}</GlobalCatalogFilterContext.Provider>;
}

export function useGlobalCatalogFilter() {
  const ctx = useContext(GlobalCatalogFilterContext);
  if (!ctx) throw new Error("useGlobalCatalogFilter must be used inside GlobalCatalogFilterProvider");
  return ctx;
}

