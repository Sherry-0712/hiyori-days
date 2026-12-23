import { describe, expect, it } from "vitest";
import { newlyUnlocked } from "@/lib/achievements";
import { reviewWeek } from "@/lib/date";
import { demoData, emptyData } from "@/lib/demo";
import { completeTask } from "@/lib/game";
import { buildLetter } from "@/lib/letter";
import { isAppData, normalize } from "@/lib/store/store";
import type { Task } from "@/lib/types";
import { weekLine, weekSummary } from "@/lib/weekly";

const at = new Date("2026-12-22T04:00:00Z");
const task = (p: Partial<Task> = {}): Task => ({ id: "t1", kind: "todo", title: "寄包裹", dueDate: "2026-12-22", dueTime: null, category: "生活", priority: "medium", difficulty: "normal", bonus: false, note: "", status: "open", completedAt: null, postponeCount: 1, remindMinutes: null, repeat: "none", repeatUntil: null, seriesId: null, createdAt: at.toISOString(), updatedAt: at.toISOString(), ...p });

describe("每日信件", () => {
  it("寫進昨天完成的事、今天的約、明天要帶的東西", () => {
    let d = { ...demoData("Asia/Taipei"), tasks: [task()] };
    d = completeTask(d, "t1", at).data as typeof d;
    d.events[0] = { ...d.events[0], bringItems: "訂房資料" };
    expect(buildLetter(d, "2026-12-23", "08:00").join("")).toMatch(/昨天你完成了「寄包裹」.*空白.*星期六有 19:00 和堯家的「老爺酒店」。要帶訂房資料/);
    const day = buildLetter(d, "2026-12-26", "19:30").join("");
    expect(day).toContain("晚上好"); expect(day).toContain("今天有 19:00 和堯家的「老爺酒店」。記得帶訂房資料");
  });
});
describe("每週回顧", () => {
  it("週一到週日算一週", () => { expect(reviewWeek("2026-12-27")).toBe("2026-12-21"); expect(reviewWeek("2026-12-28")).toBe("2026-12-28"); });
  it("統計完成的事與見過的人，空白週不責備", () => {
    const d = completeTask({ ...demoData("Asia/Taipei"), tasks: [task()] }, "t1", at).data;
    expect(weekLine(weekSummary(d, "2026-12-21", "2026-12-27"))).toBe("這週你完成了 1 件事，也和堯家見了面。");
    expect(weekLine(weekSummary(d, "2026-12-14", "2026-12-27"))).toContain("休息也是生活");
  });
});
describe("成就", () => {
  it("達成才解鎖、不重複、刪掉任務不倒退", () => {
    const d = completeTask({ ...emptyData("Asia/Taipei"), tasks: [task()] }, "t1", at).data;
    expect(newlyUnlocked(d, at)).toEqual(["first-task", "late-is-fine"]);
    expect(newlyUnlocked({ ...d, tasks: [] }, at)).toEqual(["first-task"]);
    expect(newlyUnlocked({ ...d, achievements: [{ achievementId: "first-task", unlockedAt: "" }, { achievementId: "late-is-fine", unlockedAt: "" }] }, at)).toEqual([]);
  });
  it("舊版資料升級不會壞", () => {
    const old = JSON.parse(JSON.stringify(emptyData("Asia/Taipei"))); delete old.letters; delete old.weeklyReviews; delete old.achievements;
    expect(isAppData(old)).toBe(true); expect(normalize(old).letters).toEqual([]);
  });
});
