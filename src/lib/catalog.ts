import raw from "@/data/catalog.json";
import type { Difficulty } from "./types";

export type Cost = { coins?: number } & Record<string, number | undefined>;
export interface BuildingType { id: string; name: string; level: number; x: number; y: number; width: number; cost: Cost; art: string; description: string }
export interface ItemType { id: string; name: string; category: "material" | "decor" | "furniture" | "collectible"; art: string; width?: number; price?: Cost; description: string }
export interface Crop { id: string; name: string; seedItem: string; growHours: number; yield: number }

export const DIFFICULTY = raw.difficulty as Record<Difficulty, { label: string; exp: number; coins: number; items: Record<string, number> }>;
export const BONUS_EXP = raw.bonusExp;
export const LEVEL_UP_ITEMS = raw.levelUpItems as Record<string, number>;
export const BUILDINGS = raw.buildings as unknown as BuildingType[];
export const ITEMS = raw.items as unknown as ItemType[];
export const CROPS = raw.crops as Crop[];
export const SLOTS = raw.slots;
export const PLOTS = raw.plots;

export const itemType = (id: string) => ITEMS.find((i) => i.id === id);
export const buildingType = (id: string) => BUILDINGS.find((b) => b.id === id);
export const expToNext = (level: number) => 100 + 50 * (level - 1);

export const TASK_CATEGORIES = ["家務", "工作", "生活", "健康", "財務", "其他"];
export const EVENT_CATEGORIES = ["活動", "聚會", "旅行", "運動", "工作", "其他"];
export const REMINDERS: { value: number | null; label: string }[] = [
  { value: null, label: "不提醒" }, { value: 0, label: "準時" }, { value: 10, label: "10 分鐘前" },
  { value: 30, label: "30 分鐘前" }, { value: 60, label: "1 小時前" }, { value: 1440, label: "1 天前" },
];
export const REPEATS = [
  { value: "none", label: "不重複" }, { value: "daily", label: "每天" }, { value: "weekly", label: "每週" },
  { value: "monthly", label: "每月" }, { value: "yearly", label: "每年" },
] as const;
