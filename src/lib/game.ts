/**
 * 遊戲規則（純函式）。
 * Demo Mode 直接以這裡為準；雲端模式只拿來做畫面的即時預覽，
 * 真正的發獎與扣款由 supabase/migrations 裡的資料庫函式重新計算。
 */
import { BONUS_EXP, BUILDINGS, CROPS, type Cost, DIFFICULTY, LEVEL_UP_ITEMS, PLOTS, SLOTS, buildingType, expToNext, itemType } from "./catalog";
import { zonedParts } from "./date";
import { activeFavor } from "./residents";
import { newId } from "./id";
import type { AppData, PlayerStats, RewardTransaction, Task, TaskItem } from "./types";

export class GameError extends Error {}

export interface Reward { exp: number; coins: number; items: Record<string, number> }
export interface CompleteResult {
  data: AppData;
  reward: Reward | null;
  /** 沒有發獎的原因，給畫面說明用 */
  skipped: "already-claimed" | "series-today" | null;
  levelUps: number[];
}

export function taskReward(task: Task, items: TaskItem[]): Reward {
  const base = DIFFICULTY[task.difficulty];
  let exp = base.exp;
  const own = items.filter((i) => i.taskId === task.id);
  if (task.kind === "shopping" && own.length > 0 && own.every((i) => i.checked)) exp += BONUS_EXP;
  if (task.difficulty === "important" && task.bonus) exp += BONUS_EXP;
  return { exp, coins: base.coins, items: { ...base.items } };
}

export function applyExp(stats: PlayerStats, gained: number): { stats: PlayerStats; levelUps: number[] } {
  let { level, exp } = stats;
  exp += gained;
  const levelUps: number[] = [];
  while (exp >= expToNext(level)) {
    exp -= expToNext(level);
    level += 1;
    levelUps.push(level);
  }
  return { stats: { ...stats, level, exp, totalExp: stats.totalExp + gained }, levelUps };
}

const addItems = (inv: Record<string, number>, items: Record<string, number>, sign = 1) => {
  const next = { ...inv };
  for (const [k, n] of Object.entries(items)) next[k] = (next[k] ?? 0) + n * sign;
  return next;
};

function tx(data: AppData, at: Date, t: Partial<RewardTransaction> & Pick<RewardTransaction, "idempotencyKey" | "kind" | "label">): RewardTransaction {
  return {
    id: newId(), exp: 0, coins: 0, items: {}, taskId: null, seriesId: null,
    rewardDay: zonedParts(at, data.profile.timezone).date, createdAt: at.toISOString(), ...t,
  };
}

export function completeTask(data: AppData, taskId: string, at: Date): CompleteResult {
  const task = data.tasks.find((t) => t.id === taskId);
  if (!task) throw new GameError("找不到這個任務");
  if (task.status === "cancelled") throw new GameError("已取消的任務不能完成");

  const done: AppData = {
    ...data,
    tasks: data.tasks.map((t) => t.id === taskId ? { ...t, status: "done", completedAt: at.toISOString(), updatedAt: at.toISOString() } : t),
    reservations: data.reservations.map((r) => (r.taskId === taskId ? { ...r, status: "completed" } : r)),
  };
  const key = `task:${taskId}`;
  if (data.transactions.some((t) => t.idempotencyKey === key))
    return { data: done, reward: null, skipped: "already-claimed", levelUps: [] };
  const day = zonedParts(at, data.profile.timezone).date;
  if (task.seriesId && data.transactions.some((t) => t.kind === "task" && t.seriesId === task.seriesId && t.rewardDay === day))
    return { data: done, reward: null, skipped: "series-today", levelUps: [] };

  const reward = taskReward(task, data.taskItems);
  const { stats, levelUps } = applyExp(data.stats, reward.exp);
  let inventory = addItems(data.inventory, reward.items);
  const log = [tx(data, at, { idempotencyKey: key, kind: "task", label: task.title, ...reward, taskId, seriesId: task.seriesId })];
  for (const lv of levelUps) {
    inventory = addItems(inventory, LEVEL_UP_ITEMS);
    log.push(tx(data, at, { idempotencyKey: `level:${lv}`, kind: "level", label: `升到 Lv.${lv}`, items: LEVEL_UP_ITEMS }));
  }
  return {
    data: { ...done, stats: { ...stats, coins: stats.coins + reward.coins }, inventory, transactions: [...data.transactions, ...log] },
    reward, skipped: null, levelUps,
  };
}

export function canAfford(data: AppData, cost: Cost, qty = 1): boolean {
  return Object.entries(cost).every(([k, n]) => (k === "coins" ? data.stats.coins : (data.inventory[k] ?? 0)) >= (n ?? 0) * qty);
}

function pay(data: AppData, cost: Cost, qty = 1): { data: AppData; spent: Record<string, number>; coins: number } {
  if (!canAfford(data, cost, qty)) throw new GameError("材料或金幣還不夠");
  const { coins = 0, ...items } = cost;
  const spent = Object.fromEntries(Object.entries(items).map(([k, n]) => [k, -(n ?? 0) * qty]));
  return {
    data: { ...data, stats: { ...data.stats, coins: data.stats.coins - coins * qty }, inventory: addItems(data.inventory, spent) },
    spent, coins: -coins * qty,
  };
}

export function build(data: AppData, typeId: string, at: Date): AppData {
  const type = buildingType(typeId);
  if (!type) throw new GameError("找不到這棟建築");
  if (data.buildings.some((b) => b.buildingTypeId === typeId)) throw new GameError("這棟建築已經蓋好了");
  if (data.stats.level < type.level) throw new GameError(`Lv.${type.level} 才能蓋${type.name}`);
  const p = pay(data, type.cost);
  return {
    ...p.data,
    buildings: [...data.buildings, { id: newId(), buildingTypeId: typeId, x: type.x, y: type.y, builtAt: at.toISOString() }],
    transactions: [...data.transactions, tx(data, at, { idempotencyKey: `build:${typeId}`, kind: "build", label: `蓋好${type.name}`, coins: p.coins, items: p.spent })],
  };
}

export function purchase(data: AppData, itemId: string, qty: number, key: string, at: Date): AppData {
  const type = itemType(itemId);
  if (!type?.price) throw new GameError("這個東西沒有在賣");
  if (!Number.isInteger(qty) || qty < 1 || qty > 99) throw new GameError("數量不正確");
  if (data.transactions.some((t) => t.idempotencyKey === key)) return data;
  const p = pay(data, type.price, qty);
  return {
    ...p.data,
    inventory: addItems(p.data.inventory, { [itemId]: qty }),
    transactions: [...data.transactions, tx(data, at, { idempotencyKey: key, kind: "purchase", label: `買了${type.name}`, coins: p.coins, items: addItems(p.spent, { [itemId]: qty }) })],
  };
}

export function placeDecoration(data: AppData, id: string, itemId: string, slot: string, at: Date): AppData {
  const type = itemType(itemId);
  if (!type || type.category === "material") throw new GameError("這個東西不能擺放");
  if (!SLOTS.some((s) => s.id === slot)) throw new GameError("找不到這個位置");
  if (data.decorations.some((d) => d.slot === slot)) throw new GameError("這個位置已經有東西了");
  if ((data.inventory[itemId] ?? 0) < 1) throw new GameError("背包裡沒有這個東西");
  return {
    ...data, inventory: addItems(data.inventory, { [itemId]: -1 }),
    decorations: [...data.decorations, { id, itemTypeId: itemId, slot, placedAt: at.toISOString() }],
  };
}

export function removeDecoration(data: AppData, id: string): AppData {
  const d = data.decorations.find((x) => x.id === id);
  if (!d) return data;
  return { ...data, inventory: addItems(data.inventory, { [d.itemTypeId]: 1 }), decorations: data.decorations.filter((x) => x.id !== id) };
}

export const plotCount = (data: AppData) => data.buildings.some((b) => b.buildingTypeId === "garden") ? PLOTS.withGarden : PLOTS.base;

export function plant(data: AppData, id: string, plot: number, cropId: string, at: Date): AppData {
  const crop = CROPS.find((c) => c.id === cropId);
  if (!crop) throw new GameError("找不到這種花");
  if (plot < 0 || plot >= plotCount(data)) throw new GameError("這塊花圃還沒開放");
  if (data.plants.some((p) => p.plot === plot && !p.harvestedAt)) throw new GameError("這塊花圃已經種了花");
  if ((data.inventory[crop.seedItem] ?? 0) < 1) throw new GameError("沒有種子了，可以到商店買");
  return {
    ...data, inventory: addItems(data.inventory, { [crop.seedItem]: -1 }),
    plants: [...data.plants, { id, plot, cropId, plantedAt: at.toISOString(), matureAt: new Date(at.getTime() + crop.growHours * 3_600_000).toISOString(), harvestedAt: null }],
    transactions: [...data.transactions, tx(data, at, { idempotencyKey: `plant:${id}`, kind: "plant", label: `種下${crop.name}`, items: { [crop.seedItem]: -1 } })],
  };
}

export function harvest(data: AppData, id: string, at: Date): AppData {
  const p = data.plants.find((x) => x.id === id);
  if (!p || p.harvestedAt) return data;
  if (new Date(p.matureAt) > at) throw new GameError("還沒開花，再等一下");
  const crop = CROPS.find((c) => c.id === p.cropId)!;
  return {
    ...data, inventory: addItems(data.inventory, { flower: crop.yield }),
    plants: data.plants.map((x) => (x.id === id ? { ...x, harvestedAt: at.toISOString() } : x)),
    transactions: [...data.transactions, tx(data, at, { idempotencyKey: `harvest:${id}`, kind: "harvest", label: `收成${crop.name}`, items: { flower: crop.yield } })],
  };
}

/** 幫居民一個小忙：key 對不上目前的請求（連點、另一個分頁已經幫過）就什麼都不做。 */
export function helpFavor(data: AppData, key: string, at: Date): AppData {
  const f = activeFavor(data, zonedParts(at, data.profile.timezone).date);
  if (!f || f.key !== key) return data;
  const p = pay(data, f.cost);
  return {
    ...p.data, stats: { ...p.data.stats, coins: p.data.stats.coins + f.coins },
    transactions: [...data.transactions, tx(data, at, { idempotencyKey: key, kind: "favor", label: `幫了${f.resident.name}一個忙`, coins: f.coins, items: p.spent })],
  };
}

/** 建築佔七成、裝飾佔三成 */
export function townGrowth(data: AppData): number {
  const b = data.buildings.length / BUILDINGS.length;
  const d = Math.min(1, data.decorations.length / SLOTS.length);
  return Math.round(b * 70 + d * 30);
}
