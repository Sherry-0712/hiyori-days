/** 畫面唯一能改資料的入口。每個動作同時產生本機新狀態與要送往雲端的操作。 */
import { addDays, nextOccurrence, zonedParts } from "../date";
import * as game from "../game";
import { newId } from "../id";
import type { AppData, AppNotification, CalendarEvent, Letter, Person, Profile, ReservationDetails, Task, TaskItem, WeeklyReview } from "../types";
import { snakeRow } from "./cloud";
import { type OpInput, normalize, store } from "./store";

const up = (table: string, row: object, label: string): OpInput => ({ type: "upsert", table, row: snakeRow(row), label });
const del = (table: string, match: Record<string, unknown>, label: string): OpInput => ({ type: "delete", table, match, label });
const rpc = (fn: string, args: Record<string, unknown>, label: string): OpInput => ({ type: "rpc", fn, args, label });
const put = <T extends { id: string }>(list: T[], row: T) => list.some((x) => x.id === row.id) ? list.map((x) => (x.id === row.id ? row : x)) : [...list, row];
const now = () => new Date().toISOString();

/** 完成狀態可直接存，但金幣與 EXP 只有 complete_task 函式能發。 */
const taskOps = (t: Task): OpInput => up("tasks", t, t.title);
const eventOps = (e: CalendarEvent): OpInput[] => {
  const { personIds, ...row } = e;
  return [up("calendar_events", row, e.title), rpc("set_event_participants", { p_event_id: e.id, p_person_ids: personIds }, e.title)];
};

// ── 任務 ──
export function saveTask(task: Task, items: TaskItem[] = [], reservation: ReservationDetails | null = null) {
  store.commit((data) => {
    const t: Task = { ...task, seriesId: task.repeat === "none" ? null : task.seriesId ?? newId(), updatedAt: now() };
    const removed = data.taskItems.filter((i) => i.taskId === t.id && !items.some((n) => n.id === i.id));
    return {
      data: {
        ...data,
        tasks: put(data.tasks, t),
        taskItems: [...data.taskItems.filter((i) => i.taskId !== t.id), ...items],
        reservations: reservation ? [...data.reservations.filter((r) => r.taskId !== t.id), reservation] : data.reservations,
      },
      ops: [taskOps(t), ...removed.map((i) => del("task_items", { id: i.id }, i.name)), ...items.map((i) => up("task_items", i, i.name)),
        ...(reservation ? [up("reservation_details", reservation, t.title)] : [])],
    };
  });
}

/** 刪除並回傳復原函式 */
export function deleteTask(id: string): () => void {
  const data = store.getState().data!;
  const task = data.tasks.find((t) => t.id === id)!;
  const items = data.taskItems.filter((i) => i.taskId === id);
  const reservation = data.reservations.find((r) => r.taskId === id) ?? null;
  store.commit((d) => ({
    data: { ...d, tasks: d.tasks.filter((t) => t.id !== id), taskItems: d.taskItems.filter((i) => i.taskId !== id), reservations: d.reservations.filter((r) => r.taskId !== id) },
    ops: [del("tasks", { id }, task.title)],
  }));
  return () => saveTask(task, items, reservation);
}

export interface Completion extends Omit<game.CompleteResult, "data"> { undo: () => void }

export function completeTask(id: string): Completion {
  const at = new Date();
  let spawned: Task | null = null;
  const before = store.getState().data!;
  const prevReservation = before.reservations.find((r) => r.taskId === id) ?? null;
  const res = store.commit((data) => {
    const r = game.completeTask(data, id, at);
    const task = data.tasks.find((t) => t.id === id)!;
    const ops: OpInput[] = [rpc("complete_task", { p_task_id: id, p_completed_at: at.toISOString() }, task.title)];
    let next = r.data;
    // 重複任務：完成後才產生下一期，提早或晚做都不會堆積
    const already = task.seriesId && data.tasks.some((t) => t.seriesId === task.seriesId && t.id !== id && t.status === "open");
    if (task.repeat !== "none" && task.dueDate && !already && task.status !== "done") {
      const today = zonedParts(at, data.profile.timezone).date;
      const due = nextOccurrence(task.dueDate, task.repeat, task.repeatUntil, task.dueDate > today ? task.dueDate : today);
      if (due) {
        spawned = { ...task, id: newId(), dueDate: due, status: "open", completedAt: null, postponeCount: 0, createdAt: now(), updatedAt: now() };
        const items = data.taskItems.filter((i) => i.taskId === id).map((i) => ({ ...i, id: newId(), taskId: spawned!.id, checked: false }));
        const detail = data.reservations.find((x) => x.taskId === id);
        const reservation = detail ? { ...detail, taskId: spawned.id, status: "to_book" as const } : null;
        next = { ...next, tasks: [...next.tasks, spawned], taskItems: [...next.taskItems, ...items], reservations: reservation ? [...next.reservations, reservation] : next.reservations };
        ops.push(taskOps(spawned), ...items.map((i) => up("task_items", i, i.name)), ...(reservation ? [up("reservation_details", reservation, task.title)] : []));
      }
    }
    return { ...r, data: next, ops };
  });
  return {
    reward: res.reward, skipped: res.skipped, levelUps: res.levelUps,
    undo: () => reopenTask(id, (spawned as Task | null)?.id, prevReservation),
  };
}

/** 取消完成。已領的獎勵保留，之後再完成也不會重複發。 */
export function reopenTask(id: string, spawnedId?: string, reservation?: ReservationDetails | null) {
  store.commit((data) => {
    const t: Task = { ...data.tasks.find((x) => x.id === id)!, status: "open", completedAt: null, updatedAt: now() };
    const current = data.reservations.find((r) => r.taskId === id);
    const r = current ? { ...current, status: reservation?.status ?? ("booked" as const) } : null;
    const child = data.tasks.find((x) => x.id === spawnedId && x.status === "open");
    return {
      data: {
        ...data,
        tasks: put(data.tasks, t).filter((x) => x.id !== child?.id),
        taskItems: child ? data.taskItems.filter((i) => i.taskId !== child.id) : data.taskItems,
        reservations: data.reservations.filter((x) => x.taskId !== child?.id).map((x) => (r && x.taskId === id ? r : x)),
      },
      ops: [taskOps(t), ...(r ? [up("reservation_details", r, t.title)] : []), ...(child ? [del("tasks", { id: child.id }, child.title)] : [])],
    };
  });
}

export function postponeTask(id: string, date: string): () => void {
  const prev = store.getState().data!.tasks.find((t) => t.id === id)!;
  store.commit((data) => {
    const cur = data.tasks.find((t) => t.id === id)!;
    const t: Task = { ...cur, dueDate: date, postponeCount: cur.postponeCount + 1, updatedAt: now() };
    return { data: { ...data, tasks: put(data.tasks, t) }, ops: [taskOps(t)] };
  });
  return () => store.commit((data) => {
    const t = { ...data.tasks.find((x) => x.id === id)!, dueDate: prev.dueDate, postponeCount: prev.postponeCount, updatedAt: now() };
    return { data: { ...data, tasks: put(data.tasks, t) }, ops: [taskOps(t)] };
  });
}

export function saveItem(item: TaskItem) {
  store.commit((data) => ({ data: { ...data, taskItems: put(data.taskItems, item) }, ops: [up("task_items", item, item.name)] }));
}
export function deleteItem(item: TaskItem): () => void {
  store.commit((data) => ({ data: { ...data, taskItems: data.taskItems.filter((i) => i.id !== item.id) }, ops: [del("task_items", { id: item.id }, item.name)] }));
  return () => saveItem(item);
}

// ── 行程 ──
export function saveEvent(event: CalendarEvent, newPeople: Person[] = []) {
  const e = { ...event, updatedAt: now() };
  store.commit((data) => ({
    data: { ...data, people: [...data.people, ...newPeople], events: put(data.events, e) },
    ops: [...newPeople.map((p) => up("people", p, p.name)), ...eventOps(e)],
  }));
}
export function deleteEvent(id: string): () => void {
  const event = store.getState().data!.events.find((e) => e.id === id)!;
  store.commit((data) => ({ data: { ...data, events: data.events.filter((e) => e.id !== id) }, ops: [del("calendar_events", { id }, event.title)] }));
  return () => saveEvent(event);
}
export function skipOccurrence(id: string, date: string): () => void {
  const event = store.getState().data!.events.find((e) => e.id === id)!;
  saveEvent({ ...event, excludedDates: [...event.excludedDates, date] });
  return () => saveEvent(event);
}

// ── 人物 ──
export function savePerson(p: Person) {
  store.commit((data) => ({ data: { ...data, people: put(data.people, p) }, ops: [up("people", p, p.name)] }));
}
export function deletePerson(id: string): () => void {
  const before = store.getState().data!;
  const person = before.people.find((p) => p.id === id)!;
  const linked = before.events.filter((e) => e.personIds.includes(id)).map((e) => e.id);
  store.commit((data) => ({
    data: { ...data, people: data.people.filter((p) => p.id !== id), events: data.events.map((e) => ({ ...e, personIds: e.personIds.filter((x) => x !== id) })) },
    ops: [del("people", { id }, person.name)],
  }));
  return () => store.commit((data) => {
    const events = data.events.map((e) => (linked.includes(e.id) ? { ...e, personIds: [...e.personIds, id] } : e));
    return { data: { ...data, people: put(data.people, person), events }, ops: [up("people", person, person.name), ...events.filter((e) => linked.includes(e.id)).flatMap(eventOps)] };
  });
}

// ── 提醒與個人設定 ──
export function addNotifications(list: AppNotification[]) {
  store.commit((data) => ({
    data: { ...data, notifications: [...data.notifications, ...list].slice(-100) },
    ops: list.map((n) => up("notifications", n, n.title)),
  }));
}
export function markNotificationsRead() {
  store.commit((data) => {
    const at = now();
    const unread = data.notifications.filter((n) => !n.readAt).map((n) => ({ ...n, readAt: at }));
    return { data: { ...data, notifications: data.notifications.map((n) => (n.readAt ? n : { ...n, readAt: at })) }, ops: unread.map((n) => up("notifications", n, n.title)) };
  });
}
export function saveProfile(p: Profile) {
  store.commit((data) => ({ data: { ...data, profile: p }, ops: [up("user_profiles", p, "個人設定")] }));
}

// ── 信件、回顧、成就 ──
export function saveLetter(letter: Letter) {
  store.commit((d) => d.letters.some((l) => l.letterDate === letter.letterDate) ? { data: d }
    : { data: { ...d, letters: [...d.letters, letter] }, ops: [up("daily_letters", letter, "每日信件")] });
}
export function saveWeeklyNote(weekStart: string, note: string) {
  store.commit((d) => {
    const old = d.weeklyReviews.find((w) => w.weekStart === weekStart);
    const row: WeeklyReview = { id: old?.id ?? newId(), weekStart, note, createdAt: old?.createdAt ?? now() };
    return { data: { ...d, weeklyReviews: put(d.weeklyReviews, row) }, ops: [up("weekly_reviews", row, "每週回顧")] };
  });
}
export function unlockAchievements(ids: string[]) {
  store.commit((d) => {
    const rows = ids.filter((id) => !d.achievements.some((a) => a.achievementId === id)).map((achievementId) => ({ achievementId, unlockedAt: now() }));
    return { data: { ...d, achievements: [...d.achievements, ...rows] }, ops: rows.map((r) => up("user_achievements", r, "成就")) };
  });
}

// ── 小鎮 ──
export const buildBuilding = (typeId: string) =>
  store.commit((d) => ({ data: game.build(d, typeId, new Date()), ops: [rpc("build_building", { p_type: typeId }, "建造")] }));

/** key 由呼叫端在「開啟購買」時產生，同一次購買連點也只會扣一次 */
export const buyItem = (itemId: string, qty: number, key: string) =>
  store.commit((d) => ({ data: game.purchase(d, itemId, qty, key, new Date()), ops: [rpc("purchase_item", { p_item: itemId, p_quantity: qty, p_key: key }, "購買")] }));

export function placeItem(itemId: string, slot: string) {
  const id = newId();
  store.commit((d) => ({ data: game.placeDecoration(d, id, itemId, slot, new Date()), ops: [rpc("place_decoration", { p_id: id, p_item: itemId, p_slot: slot }, "擺放")] }));
}
export const takeBack = (id: string) => store.commit((d) => ({ data: game.removeDecoration(d, id), ops: [rpc("remove_decoration", { p_id: id }, "收回")] }));

export function plantSeed(plot: number, cropId: string) {
  const id = newId();
  store.commit((d) => ({ data: game.plant(d, id, plot, cropId, new Date()), ops: [rpc("plant_seed", { p_id: id, p_plot: plot, p_crop: cropId }, "種花")] }));
}
export const harvestPlant = (id: string) => store.commit((d) => ({ data: game.harvest(d, id, new Date()), ops: [rpc("harvest_plant", { p_id: id }, "收成")] }));

export const helpResident = (key: string) => store.commit((d) => ({ data: game.helpFavor(d, key, new Date()) }));

// ── 備份 ──
/** Demo Mode 完整還原；雲端只匯入生活資料，遊戲進度由伺服器計算，不能匯入。 */
export function importData(raw: AppData) {
  const input = normalize(raw);
  if (store.getState().mode === "demo") { store.resetDemo(input); return; }
  store.commit((data: AppData) => {
    const merge = <T extends { id: string }>(a: T[], b: T[]) => b.reduce(put, a);
    const seen = new Set(data.taskItems.map((i) => i.id));
    return {
      data: {
        ...data, tasks: merge(data.tasks, input.tasks), events: merge(data.events, input.events), people: merge(data.people, input.people),
        taskItems: [...data.taskItems, ...input.taskItems.filter((i) => !seen.has(i.id))],
        reservations: [...data.reservations.filter((r) => !input.reservations.some((x) => x.taskId === r.taskId)), ...input.reservations],
      },
      ops: [
        ...input.people.map((p) => up("people", p, p.name)), ...input.tasks.map(taskOps), ...input.taskItems.map((i) => up("task_items", i, i.name)),
        ...input.reservations.map((r) => up("reservation_details", r, "預約")), ...input.events.flatMap(eventOps),
      ],
    };
  });
}

export const tomorrow = (today: string) => addDays(today, 1);
