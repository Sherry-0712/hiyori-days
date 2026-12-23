import { describe, expect, it } from "vitest";
import { agenda, onDay } from "@/lib/agenda";
import { expToNext } from "@/lib/catalog";
import { addMonths, nextOccurrence, occurrences, zonedParts, zonedToDate } from "@/lib/date";
import { demoData, emptyData } from "@/lib/demo";
import { applyExp, build, completeTask, harvest, placeDecoration, plant, purchase } from "@/lib/game";
import { parseQuick } from "@/lib/parse";
import { dueReminders } from "@/lib/reminders";
import type { AppData, Task } from "@/lib/types";

const TZ = "Asia/Taipei";
const T = "2026-12-23";
const at = new Date("2026-12-23T04:00:00Z");
const task = (p: Partial<Task> = {}): Task => ({
  id: "t1", kind: "todo", title: "洗衣服", dueDate: T, dueTime: null, category: "家務", priority: "medium", difficulty: "normal", bonus: false, note: "",
  status: "open", completedAt: null, postponeCount: 0, remindMinutes: null, repeat: "none", repeatUntil: null, seriesId: null, createdAt: at.toISOString(), updatedAt: at.toISOString(), ...p,
});
const withTasks = (...tasks: Task[]): AppData => ({ ...emptyData(TZ), tasks });

describe("日期", () => {
  it("月底與閏年", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(occurrences("2027-01-31", "monthly", null, "2027-01-01", "2027-04-30")).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
    expect(occurrences("2024-02-29", "yearly", null, "2025-01-01", "2028-12-31")).toEqual(["2025-02-28", "2026-02-28", "2027-02-28", "2028-02-29"]);
  });
  it("重複期限與下一期", () => {
    expect(occurrences("2026-12-20", "weekly", "2027-01-03", "2026-12-21", "2027-02-01")).toEqual(["2026-12-27", "2027-01-03"]);
    expect(nextOccurrence("2026-12-01", "weekly", null, T)).toBe("2026-12-29");
    expect(nextOccurrence("2020-01-01", "daily", null, T)).toBe("2026-12-24");
  });
  it("時區換算", () => {
    expect(zonedParts(new Date("2026-12-23T16:30:00Z"), TZ)).toEqual({ date: "2026-12-24", time: "00:30" });
    expect(zonedToDate("2026-12-26", "19:00", TZ).toISOString()).toBe("2026-12-26T11:00:00.000Z");
    expect(zonedToDate("2027-07-01", "09:00", "America/New_York").toISOString()).toBe("2027-07-01T13:00:00.000Z");
  });
});

describe("月曆", () => {
  it("Demo 行程與跨日", () => {
    const d = demoData(TZ);
    const items = agenda(d, "2027-01-01", "2027-01-31");
    expect(items.map((i) => i.title)).toEqual(["職涯博覽會", "婚紗", "台北巧克力展"]);
    expect(onDay(items, "2027-01-11").map((i) => i.title)).toEqual(["婚紗"]);
    expect(agenda(d, "2027-01-11", "2027-01-12").map((i) => i.title)).toEqual(["婚紗"]);
  });
  it("重複行程可跳過單次", () => {
    const d = demoData(TZ);
    d.events = [{ ...d.events[0], repeat: "weekly", excludedDates: ["2027-01-02"] }];
    expect(agenda(d, T, "2027-01-10").map((i) => i.start)).toEqual(["2026-12-26", "2027-01-09"]);
  });
});

describe("獎勵", () => {
  it("升級公式", () => {
    expect([1, 2, 3].map(expToNext)).toEqual([100, 150, 200]);
    expect(applyExp({ level: 1, exp: 95, totalExp: 95, coins: 0 }, 160)).toEqual({ stats: { level: 3, exp: 5, totalExp: 255, coins: 0 }, levelUps: [2, 3] });
  });
  it("完成一次只給一次，重新打開再完成不給", () => {
    const a = completeTask(withTasks(task()), "t1", at);
    expect(a.reward).toMatchObject({ exp: 10, coins: 5 });
    const reopened = { ...a.data, tasks: [task()] };
    const b = completeTask(reopened, "t1", at);
    expect(b.reward).toBeNull();
    expect(b.data.stats).toEqual(a.data.stats);
  });
  it("取消的任務不能領獎", () => expect(() => completeTask(withTasks(task({ status: "cancelled" })), "t1", at)).toThrow());
  it("採買清單全部買齊才有加成", () => {
    const item = (id: string, checked: boolean) => ({ id, taskId: "t1", name: id, quantity: "1", note: "", checked, sortOrder: 0 });
    const d = withTasks(task({ kind: "shopping", difficulty: "easy" }));
    expect(completeTask({ ...d, taskItems: [item("a", true), item("b", true)] }, "t1", at).reward?.exp).toBe(20);
    expect(completeTask({ ...d, taskItems: [item("a", true), item("b", false)] }, "t1", at).reward?.exp).toBe(5);
    expect(completeTask(d, "t1", at).reward?.exp).toBe(5);
  });
  it("重要任務加成", () => {
    expect(completeTask(withTasks(task({ difficulty: "important", bonus: true })), "t1", at).reward?.exp).toBe(45);
    expect(completeTask(withTasks(task({ difficulty: "easy", bonus: true })), "t1", at).reward?.exp).toBe(5);
  });
  it("同系列重複任務一天領一次", () => {
    const d = withTasks(task({ seriesId: "s", repeat: "daily" }), task({ id: "t2", seriesId: "s", repeat: "daily" }));
    const a = completeTask(d, "t1", at);
    expect(completeTask(a.data, "t2", at).skipped).toBe("series-today");
    expect(completeTask(a.data, "t2", new Date("2026-12-24T04:00:00Z")).reward).not.toBeNull();
  });
});

describe("小鎮", () => {
  const rich = (): AppData => ({ ...emptyData(TZ), stats: { level: 3, exp: 0, totalExp: 250, coins: 200 }, inventory: { wood: 50, stone: 50, seed: 1 } });
  it("建造檢查等級、材料、重複", () => {
    const a = build(rich(), "store", at);
    expect(a.stats.coins).toBe(160);
    expect(a.inventory.wood).toBe(44);
    expect(() => build(a, "store", at)).toThrow();
    expect(() => build(a, "cafe", at)).toThrow(/Lv.5/);
    expect(() => build({ ...rich(), inventory: {} }, "store", at)).toThrow();
  });
  it("購買 idempotency 與擺放", () => {
    const a = purchase(rich(), "bench", 1, "k", at);
    expect(purchase(a, "bench", 1, "k", at)).toBe(a);
    const b = placeDecoration(a, "d1", "bench", "s1", at);
    expect(b.inventory.bench).toBe(0);
    expect(() => placeDecoration(b, "d2", "bench", "s2", at)).toThrow();
  });
  it("種植不枯萎、只能收成一次", () => {
    const a = plant(rich(), "p", 0, "daisy", at);
    expect(() => harvest(a, "p", at)).toThrow();
    const later = new Date("2028-01-01T00:00:00Z");
    const b = harvest(a, "p", later);
    expect(b.inventory.flower).toBe(2);
    expect(harvest(b, "p", later)).toBe(b);
  });
});

describe("快速輸入", () => {
  it("規格範例", () => expect(parseQuick("1/24 跟媽媽去台北巧克力展", T)).toMatchObject({
    type: "event", title: "台北巧克力展", startDate: "2027-01-24", location: "台北", people: ["媽媽"], category: "活動",
  }));
  it.each([
    ["明天下午3點半 開會", { type: "event", title: "開會", startDate: "2026-12-24", startTime: "15:30" }],
    ["寄包裹", { type: "todo", title: "寄包裹", startDate: null }],
    ["今天 繳電話費", { type: "todo", title: "繳電話費", startDate: T, category: "財務" }],
    ["12/26 19:00 和堯家吃老爺酒店", { type: "event", people: ["堯家"], startDate: "2026-12-26", startTime: "19:00", title: "吃老爺酒店" }],
    ["1/10-1/11 拍婚紗", { type: "event", startDate: "2027-01-10", endDate: "2027-01-11", title: "拍婚紗" }],
    ["12/30-1/2 沖繩旅行", { type: "event", startDate: "2026-12-30", endDate: "2027-01-02", location: "沖繩", category: "旅行" }],
    ["下週三 晚上7點 訂位 鼎泰豐 4人", { type: "reservation", title: "鼎泰豐", partySize: 4, startDate: "2026-12-30", startTime: "19:00" }],
    ["週六 14:00-16:00 看電影", { type: "event", startDate: "2026-12-26", startTime: "14:00", endTime: "16:00", title: "看電影" }],
    ["3/27 路跑 6K", { type: "event", startDate: "2027-03-27", category: "運動", title: "路跑 6K" }],
    ["2/30 看牙醫", { startDate: null }],
  ])("%s", (text, want) => expect(parseQuick(text, T)).toMatchObject(want));
  it("採買清單", () => expect(parseQuick("買牛奶、雞蛋 2盒、衛生紙", T)).toMatchObject({
    type: "shopping", items: [{ name: "牛奶", quantity: "1" }, { name: "雞蛋", quantity: "2盒" }, { name: "衛生紙", quantity: "1" }],
  }));
});

describe("提醒", () => {
  it("到時間才跳、不重複、完成就不跳", () => {
    const d = withTasks(task({ dueTime: "13:00", remindMinutes: 30 }));
    expect(dueReminders(d, new Date("2026-12-23T04:20:00Z"))).toHaveLength(0);
    const n = dueReminders(d, new Date("2026-12-23T04:31:00Z"));
    expect(n).toHaveLength(1);
    expect(dueReminders({ ...d, notifications: n }, new Date("2026-12-23T04:32:00Z"))).toHaveLength(0);
    expect(dueReminders(withTasks(task({ dueTime: "13:00", remindMinutes: 30, status: "done" })), new Date("2026-12-23T04:31:00Z"))).toHaveLength(0);
  });
});
