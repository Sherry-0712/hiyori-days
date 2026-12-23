/** 把待辦與行程（分開建模）合併成月曆、首頁共用的清單。 */
import { addDays, diffDays, occurrences } from "./date";
import type { AppData, TaskKind, TaskStatus } from "./types";

export interface AgendaItem {
  key: string;
  source: "task" | "event";
  kind: TaskKind | "event";
  id: string;
  title: string;
  /** 這一次的開始日／結束日（跨日行程會不同） */
  start: string;
  end: string;
  time: string | null;
  endTime: string | null;
  allDay: boolean;
  location: string;
  category: string;
  personIds: string[];
  status: TaskStatus | null;
  /** 重複任務尚未產生的未來期數 */
  projected: boolean;
}

export function agenda(data: AppData, from: string, to: string): AgendaItem[] {
  const out: AgendaItem[] = [];
  for (const e of data.events) {
    const span = diffDays(e.startDate, e.endDate);
    for (const start of occurrences(e.startDate, e.repeat, e.repeatUntil, addDays(from, -span), to)) {
      if (e.excludedDates.includes(start)) continue;
      out.push({
        key: `event:${e.id}:${start}`, source: "event", kind: "event", id: e.id, title: e.title, start, end: addDays(start, span),
        time: e.allDay ? null : e.startTime, endTime: e.allDay ? null : e.endTime, allDay: e.allDay,
        location: e.location, category: e.category, personIds: e.personIds, status: null, projected: false,
      });
    }
  }
  for (const t of data.tasks) {
    if (!t.dueDate || t.status === "cancelled") continue;
    const dates = t.repeat !== "none" && t.status === "open" ? occurrences(t.dueDate, t.repeat, t.repeatUntil, from, to)
      : t.dueDate >= from && t.dueDate <= to ? [t.dueDate] : [];
    const address = data.reservations.find((r) => r.taskId === t.id)?.address ?? "";
    for (const d of dates)
      out.push({
        key: `task:${t.id}:${d}`, source: "task", kind: t.kind, id: t.id, title: t.title, start: d, end: d,
        time: t.dueTime, endTime: null, allDay: !t.dueTime, location: address, category: t.category, personIds: [],
        status: t.status, projected: d !== t.dueDate,
      });
  }
  return out.sort((a, b) => a.start.localeCompare(b.start) || (a.time ?? "").localeCompare(b.time ?? "") || a.title.localeCompare(b.title));
}

export const onDay = (items: AgendaItem[], day: string) => items.filter((i) => i.start <= day && i.end >= day);

/** 某一天該顯示的時間文字；跨日行程會依第一天／中間／最後一天不同。 */
export function timeLabel(i: AgendaItem, day?: string): string {
  if (i.start !== i.end && day) {
    const n = diffDays(i.start, day) + 1;
    const suffix = `第 ${n} 天，共 ${diffDays(i.start, i.end) + 1} 天`;
    if (i.time && day === i.start) return `${i.time} 開始，${suffix}`;
    if (i.endTime && day === i.end) return `到 ${i.endTime}，${suffix}`;
    return suffix;
  }
  if (!i.time) return i.source === "event" ? "全天" : "";
  return i.endTime ? `${i.time}–${i.endTime}` : i.time;
}
