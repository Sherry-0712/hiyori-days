/** Supabase 資料存取層：讀取整份快照、逐筆送出離線佇列裡的操作。 */
import { type SupabaseClient, createClient } from "@supabase/supabase-js";
import { emptyData } from "../demo";
import type { AppData } from "../types";

export type Op =
  | { id: string; type: "upsert"; table: string; row: Record<string, unknown>; label: string }
  | { id: string; type: "delete"; table: string; match: Record<string, unknown>; label: string }
  | { id: string; type: "rpc"; fn: string; args: Record<string, unknown>; label: string };

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
/** 個人版預設不登入。日後要跨裝置同步，才同時設定金鑰並打開 NEXT_PUBLIC_ENABLE_LOGIN=1。 */
export const cloudConfigured = process.env.NEXT_PUBLIC_ENABLE_LOGIN === "1" && Boolean(url && key);

let client: SupabaseClient | null = null;
export function supabase(): SupabaseClient {
  if (!url || !key) throw new Error("尚未設定 Supabase 環境變數");
  return (client ??= createClient(url, key));
}

const toSnake = (k: string) => k.replace(/[A-Z]/g, (c) => "_" + c.toLowerCase());
const toCamel = (k: string) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
export const snakeRow = (row: object) => Object.fromEntries(Object.entries(row).map(([k, v]) => [toSnake(k), v]));
const TIME_KEYS = new Set(["due_time", "start_time", "end_time"]);
export const camelRow = <T,>(row: Record<string, unknown>): T =>
  Object.fromEntries(Object.entries(row).filter(([k]) => k !== "user_id")
    .map(([k, v]) => [toCamel(k), TIME_KEYS.has(k) && typeof v === "string" ? v.slice(0, 5) : v])) as T;

export class NetworkError extends Error {}

function check<T>(res: { data: T; error: { message: string; code?: string } | null; status: number }): T {
  if (!res.error) return res.data;
  if (res.status === 0 || res.status >= 500 || res.status === 429 || /fetch|network|load failed/i.test(res.error.message))
    throw new NetworkError(res.error.message);
  // 登入過期時保留佇列，等重新登入再送
  if (res.status === 401) throw new NetworkError("登入已過期，請重新登入");
  throw new Error(res.error.message);
}

const PAGE = 1000;
async function all(table: string, order: string): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = [];
  for (let from = 0; ; from += PAGE) {
    const page = check(await supabase().from(table).select("*").order(order).range(from, from + PAGE - 1)) ?? [];
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

export async function fetchAll(timezone: string): Promise<AppData> {
  check(await supabase().rpc("ensure_player", { p_timezone: timezone }));
  const [profile, tasks, items, reservations, events, people, participants, notifications, stats, inventory, buildings, decorations, plants, txs, letters, weekly, achievements] =
    await Promise.all([
      all("user_profiles", "user_id"), all("tasks", "id"), all("task_items", "id"), all("reservation_details", "task_id"), all("calendar_events", "id"),
      all("people", "id"), all("event_participants", "event_id"), all("notifications", "id"), all("player_stats", "user_id"), all("inventory", "item_type_id"),
      all("town_buildings", "id"), all("town_decorations", "id"), all("farm_plants", "id"), all("reward_transactions", "id"),
      all("daily_letters", "id"), all("weekly_reviews", "id"), all("user_achievements", "achievement_id"),
    ]);
  const base = emptyData(timezone);
  return {
    ...base,
    profile: profile[0] ? camelRow(profile[0]) : base.profile,
    tasks: tasks.map((r) => camelRow(r)),
    taskItems: items.map((r) => camelRow(r)),
    reservations: reservations.map((r) => camelRow(r)),
    events: events.map((r) => ({
      ...camelRow<AppData["events"][number]>(r),
      personIds: participants.filter((p) => p.event_id === r.id).map((p) => p.person_id as string),
    })),
    people: people.map((r) => camelRow(r)),
    notifications: notifications.map((r) => camelRow(r)),
    stats: stats[0] ? camelRow(stats[0]) : base.stats,
    inventory: Object.fromEntries(inventory.map((r) => [r.item_type_id as string, r.quantity as number])),
    buildings: buildings.map((r) => ({ ...camelRow<AppData["buildings"][number]>(r), x: Number(r.x), y: Number(r.y) })),
    decorations: decorations.map((r) => camelRow(r)),
    plants: plants.map((r) => camelRow(r)),
    transactions: txs.map((r) => camelRow(r)),
    letters: letters.map((r) => camelRow(r)),
    weeklyReviews: weekly.map((r) => camelRow(r)),
    achievements: achievements.map((r) => camelRow(r)),
  };
}

const CONFLICT: Record<string, string> = { reservation_details: "task_id", user_profiles: "user_id", daily_letters: "user_id,letter_date", weekly_reviews: "user_id,week_start", user_achievements: "user_id,achievement_id" };

export async function sendOp(op: Op, userId: string): Promise<void> {
  const db = supabase();
  if (op.type === "upsert") check(await db.from(op.table).upsert({ ...op.row, user_id: userId }, { onConflict: CONFLICT[op.table] ?? "id" }));
  else if (op.type === "delete") check(await db.from(op.table).delete().match(op.match));
  else check(await db.rpc(op.fn, op.args));
}
