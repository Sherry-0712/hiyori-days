import { describe, expect, it } from "vitest";
import { backupDue } from "@/lib/backup";
import { itemType } from "@/lib/catalog";
import { demoData } from "@/lib/demo";
import { helpFavor } from "@/lib/game";
import { RESIDENTS, activeFavor } from "@/lib/residents";
import type { AppData } from "@/lib/types";

const TZ = "Asia/Taipei", D1 = new Date("2026-12-24T02:00:00Z"), D2 = new Date("2026-12-25T02:00:00Z");
const rich = (): AppData => ({ ...demoData(TZ), inventory: { wood: 20, stone: 20, flower: 20, seed: 20 } });

describe("居民的小請求", () => {
  it("一天一個，連點不會重複領", () => {
    const d = rich(), f = activeFavor(d, "2026-12-24")!;
    expect(f.resident.id).toBe("postman");
    const a = helpFavor(d, f.key, D1);
    expect(a.stats.coins).toBe(d.stats.coins + f.coins);
    expect(a.inventory.wood).toBe(18);
    expect(helpFavor(a, f.key, D1)).toBe(a);
    expect(activeFavor(a, "2026-12-24")).toBeNull();
    expect(helpFavor(a, f.key, D2)).toBe(a);
    expect(activeFavor(a, "2026-12-25")!.key).not.toBe(f.key);
  });
  it("材料不夠不會扣東西；不理也不會消失", () => {
    const d = { ...rich(), inventory: {} }, f = activeFavor(d, "2026-12-24")!;
    expect(() => helpFavor(d, f.key, D1)).toThrow("還不夠");
    expect(activeFavor(d, "2027-03-01")!.key).toBe(f.key);
  });
  it("店蓋好、動物擺出來後才輪得到；收回去也不會壞", () => {
    let d = rich();
    d = { ...d, buildings: [...d.buildings, { id: "s", buildingTypeId: "store", x: 0, y: 0, builtAt: "" }], decorations: [{ id: "c", itemTypeId: "cat", slot: "s1", placedAt: "" }] };
    const seen: string[] = [];
    for (let n = 0; n < 9; n++) {
      const at = new Date(D1.getTime() + n * 86_400_000), f = activeFavor(d, at.toISOString().slice(0, 10))!;
      seen.push(f.resident.id); d = helpFavor(d, f.key, at);
    }
    expect(seen).toEqual(["postman", "villager", "cat", "postman", "villager", "cat", "postman", "villager", "cat"]);
    expect(new Set(d.transactions.map((t) => t.idempotencyKey)).size).toBe(d.transactions.length);
    expect(activeFavor({ ...d, decorations: [] }, "2027-02-01")).not.toBeNull();
  });
  it("請求用到的材料和圖都存在", () => {
    for (const r of RESIDENTS) for (const f of r.favors) for (const k of Object.keys(f.cost)) expect(itemType(k)?.category).toBe("material");
  });
});

describe("備份提醒", () => {
  const d = demoData(TZ); d.buildings[0].builtAt = "2026-12-23T04:00:00Z";
  it("沒備份過滿 7 天、備份過隔 14 天、暫停 5 天", () => {
    expect(backupDue(d, "2026-12-29", null, null)).toBeNull();
    expect(backupDue(d, "2026-12-30", null, null)).toBe(7);
    expect(backupDue(d, "2027-01-12", "2026-12-30", null)).toBeNull();
    expect(backupDue(d, "2027-01-13", "2026-12-30", null)).toBe(14);
    expect(backupDue(d, "2027-01-13", "2026-12-30", "2027-01-10")).toBeNull();
    expect(backupDue(d, "2027-01-15", "2026-12-30", "2027-01-10")).toBe(16);
  });
});
