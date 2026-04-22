// constants/sectors.ts

import { Sector } from "./types";
import { Feather } from "@expo/vector-icons";
import type { ComponentProps } from "react";

export type FeatherIconName = ComponentProps<typeof Feather>["name"];

export interface SectorInfo {
  id: Sector;
  name: string;
  nameAr: string;
  iconName: FeatherIconName; // اسم الأيقونة فقط
  color: string;
  gradient: string[];
}

export const SECTORS: SectorInfo[] = [
  {
    id: "construction",
    name: "Construction",
    nameAr: "قطاع المقاولات",
    iconName: "tool", // 🔹 أيقونة من Feather
    color: "#FF6B35",
    gradient: ["#FF6B35", "#F7931E"],
  },
  {
    id: "medical",
    name: "Medical Services",
    nameAr: "قطاع الخدمات الطبية",
    iconName: "heart",
    color: "#00B4D8",
    gradient: ["#00B4D8", "#0077B6"],
  },
  {
    id: "delivery",
    name: "Delivery",
    nameAr: "قطاع التوصيل",
    iconName: "truck",
    color: "#06D6A0",
    gradient: ["#06D6A0", "#118AB2"],
  },
];

export const getSectorInfo = (sectorId: Sector): SectorInfo => {
  return SECTORS.find((s) => s.id === sectorId) || SECTORS[0];
};
