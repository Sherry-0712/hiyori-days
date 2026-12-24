/**
 * 居民與小請求。整個小鎮一次只有一個請求，沒有期限；幫完之後，隔天才會有下一個。
 * 輪到誰由「幫過幾次忙」的紀錄推算，不需要另外存狀態，舊資料也能直接使用。
 */
import raw from "@/data/residents.json";
import type { Cost } from "./catalog";
import type { AppData } from "./types";

export interface Favor { ask: string; cost: Cost; coins: number }
export interface Resident { id: string; name: string; art: string; home: string | null; thanks: string; lines: string[]; favors: Favor[] }
export const RESIDENTS = raw as unknown as Resident[];

/** 店蓋好、或動物擺進小鎮後才會出現 */
export const isHere = (data: AppData, r: Resident) =>
  !r.home || data.buildings.some((b) => b.buildingTypeId === r.home) || data.decorations.some((d) => d.itemTypeId === r.home);

export interface ActiveFavor extends Favor { key: string; resident: Resident }

export function activeFavor(data: AppData, today: string): ActiveFavor | null {
  const past = data.transactions.filter((t) => t.kind === "favor");
  if (past.some((t) => t.rewardDay >= today)) return null;
  const here = RESIDENTS.filter((r) => isHere(data, r));
  const resident = here[past.length % here.length];
  const times = past.filter((t) => t.idempotencyKey.startsWith(`favor:${resident.id}:`)).length;
  return { ...resident.favors[times % resident.favors.length], key: `favor:${resident.id}:${past.length}`, resident };
}
