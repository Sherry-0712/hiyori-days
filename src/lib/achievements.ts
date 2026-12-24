import list from "@/data/achievements.json";
import { zonedParts } from "./date";
import type { AppData } from "./types";

export const ACHIEVEMENTS = list;

/** 每個成就目前的進度。刻意不做連續天數，休息不會讓任何進度歸零。 */
export function achievementCounts(data: AppData, now: Date): Record<string, number> {
  const today = zonedParts(now, data.profile.timezone).date;
  // 用獎勵紀錄計數，刪掉任務也不會倒退
  const finished = data.transactions.filter((t) => t.kind === "task").length;
  const done = data.tasks.filter((t) => t.status === "done");
  const items = (id: string) => data.taskItems.filter((i) => i.taskId === id);
  const harvest = data.transactions.filter((t) => t.kind === "harvest").length;
  const notes = data.weeklyReviews.filter((w) => w.note.trim()).length;
  const built = data.buildings.length;
  return {
    "first-task": finished, "tasks-10": finished, "tasks-50": finished, "tasks-100": finished,
    shopping: done.filter((t) => t.kind === "shopping" && items(t.id).length > 0 && items(t.id).every((i) => i.checked)).length,
    reservation: done.filter((t) => t.kind === "reservation").length,
    "late-is-fine": done.filter((t) => t.postponeCount > 0).length,
    together: data.events.filter((e) => e.personIds.length > 0 && e.endDate < today).length,
    favors: data.transactions.filter((t) => t.kind === "favor").length,
    "first-build": built - 1, "all-build": built,
    "level-5": data.stats.level, "level-10": data.stats.level,
    "first-decor": data.decorations.length, "all-decor": data.decorations.length,
    "first-harvest": harvest, "harvest-10": harvest,
    cat: data.decorations.filter((d) => d.itemTypeId === "cat").length,
    "letters-7": data.letters.length, "weekly-1": notes, "weekly-8": notes,
  };
}

export function newlyUnlocked(data: AppData, now: Date): string[] {
  const c = achievementCounts(data, now);
  const have = new Set(data.achievements.map((a) => a.achievementId));
  return ACHIEVEMENTS.filter((a) => !have.has(a.id) && (c[a.id] ?? 0) >= a.target).map((a) => a.id);
}
