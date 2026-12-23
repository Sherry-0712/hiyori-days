import { agenda } from "./agenda";
import { addDays, formatDate, zonedParts, zonedToDate } from "./date";
import { newId } from "./id";
import type { AppData, AppNotification } from "./types";

/** 沒有時間的事項以早上 9 點為準。 */
const ALL_DAY_AT = "09:00";

/** 找出現在該跳出、而且還沒跳過的提醒（App 關著時錯過的，24 小時內打開會補上）。 */
export function dueReminders(data: AppData, now: Date): AppNotification[] {
  const tz = data.profile.timezone;
  const today = zonedParts(now, tz).date;
  const seen = new Set(data.notifications.map((n) => n.dedupeKey));
  const out: AppNotification[] = [];
  for (const i of agenda(data, addDays(today, -1), addDays(today, 2))) {
    const src = i.source === "event" ? data.events.find((e) => e.id === i.id) : data.tasks.find((t) => t.id === i.id);
    if (!src || src.remindMinutes === null || i.status === "done" || i.projected) continue;
    const fire = zonedToDate(i.start, i.time ?? ALL_DAY_AT, tz).getTime() - src.remindMinutes * 60_000;
    if (fire > now.getTime() || fire < now.getTime() - 86_400_000 || fire < Date.parse(src.updatedAt) - 60_000) continue;
    const dedupeKey = `${i.key}:${src.remindMinutes}:${i.time ?? ""}`;
    if (seen.has(dedupeKey)) continue;
    out.push({
      id: newId(), dedupeKey, title: i.title, sourceType: i.source, sourceId: i.id, readAt: null, fireAt: new Date(fire).toISOString(),
      body: [formatDate(i.start, today), i.time, i.location].filter(Boolean).join(" "),
    });
  }
  return out;
}
