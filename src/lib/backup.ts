"use client";
import { diffDays, zonedParts } from "./date";
import { useLocalText } from "./hooks";
import type { AppData } from "./types";

export const BACKUP_KEY = "hiyori:last-backup";
const SNOOZE_KEY = "hiyori:backup-snooze";
/** 沒備份過：用滿 7 天提醒；備份過：隔 14 天提醒；按「過幾天再說」安靜 5 天。 */
export function backupDue(data: AppData, today: string, last: string | null, snoozed: string | null): number | null {
  if (snoozed && diffDays(snoozed, today) < 5) return null;
  const house = data.buildings[0];
  const since = last ?? (house ? zonedParts(new Date(house.builtAt), data.profile.timezone).date : today);
  const days = diffDays(since, today);
  return days >= (last ? 14 : 7) ? days : null;
}

/** 存成檔案。使用者取消分享時回傳 false。 */
export async function exportBackup(data: AppData, today: string): Promise<boolean> {
  const name = `hiyori-backup-${today}.json`;
  const file = new File([JSON.stringify(data, null, 2)], name, { type: "application/json" });
  // iPhone 加到主畫面後不一定能直接下載，改用分享選單存到「檔案」
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); }
    catch (e) { if ((e as Error).name === "AbortError") return false; throw new Error("沒有匯出成功，請再試一次"); }
    return true;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  return true;
}

export function useBackup(data: AppData, today: string) {
  const [last, setLast] = useLocalText(BACKUP_KEY);
  const [snoozed, setSnoozed] = useLocalText(SNOOZE_KEY);
  return {
    last, due: backupDue(data, today, last, snoozed), snooze: () => setSnoozed(today),
    save: async () => { const ok = await exportBackup(data, today); if (ok) setLast(today); return ok; },
  };
}
