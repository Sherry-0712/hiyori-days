import { newId } from "@/lib/id";
import type { ParsedEntry } from "@/lib/parse";
import type { CalendarEvent, ReservationDetails, Task, TaskItem, TaskKind } from "@/lib/types";

export const KINDS = [
  { value: "todo", label: "待辦" }, { value: "shopping", label: "採買" }, { value: "reservation", label: "預約" }, { value: "event", label: "行程" },
] as const;
export type EntryKind = (typeof KINDS)[number]["value"];

export interface TaskDraft { task: Task; items: TaskItem[]; reservation: ReservationDetails }

export function newTask(kind: TaskKind, date: string | null): TaskDraft {
  const at = new Date().toISOString();
  const id = newId();
  return {
    task: {
      id, kind, title: "", dueDate: date, dueTime: null, category: "生活", priority: "medium", difficulty: kind === "todo" ? "normal" : "easy", bonus: true, note: "",
      status: "open", completedAt: null, postponeCount: 0, remindMinutes: null, repeat: "none", repeatUntil: null, seriesId: null, createdAt: at, updatedAt: at,
    },
    items: [],
    reservation: { taskId: id, address: "", phone: "", partySize: 2, status: "to_book" },
  };
}

export function newEvent(date: string): CalendarEvent {
  const at = new Date().toISOString();
  return {
    id: newId(), title: "", startDate: date, endDate: date, startTime: null, endTime: null, allDay: true, location: "", category: "活動", note: "", bringItems: "",
    remindMinutes: null, repeat: "none", repeatUntil: null, excludedDates: [], personIds: [], createdAt: at, updatedAt: at,
  };
}

export const newItem = (taskId: string, sortOrder: number, name = "", quantity = "1"): TaskItem => ({ id: newId(), taskId, name, quantity, note: "", checked: false, sortOrder });

export function taskFromParsed(p: ParsedEntry): TaskDraft {
  const d = newTask(p.type as TaskKind, p.startDate);
  Object.assign(d.task, { title: p.title, category: p.category, dueDate: p.startDate, dueTime: p.startDate ? p.startTime : null });
  d.items = p.items.map((i, n) => newItem(d.task.id, n, i.name, i.quantity));
  if (p.partySize) d.reservation.partySize = p.partySize;
  d.reservation.address = p.type === "reservation" ? p.location : "";
  return d;
}
export function eventFromParsed(p: ParsedEntry, today: string): CalendarEvent {
  const start = p.startDate ?? today;
  let end = p.endDate ?? start;
  // 23:00–01:00 這種跨午夜的時間，結束日往後一天
  if (end === start && p.startTime && p.endTime && p.endTime < p.startTime) end = new Date(Date.parse(start) + 86_400_000).toISOString().slice(0, 10);
  return { ...newEvent(start), title: p.title, endDate: end, startTime: p.startTime, endTime: p.endTime, allDay: !p.startTime, location: p.location, category: p.category };
}
