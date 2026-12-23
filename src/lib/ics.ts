import { addDays } from "./date";
import type { CalendarEvent } from "./types";

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");
const compact = (s: string) => s.replace(/[-:]/g, "");

/** 匯出成 .ics，讓手機內建行事曆負責 App 關閉時的提醒。使用浮動時間（當地時間）。 */
export function toIcs(e: CalendarEvent, people: string[]): string {
  const timed = !e.allDay && e.startTime;
  const rule = { none: "", daily: "DAILY", weekly: "WEEKLY", monthly: "MONTHLY", yearly: "YEARLY" }[e.repeat];
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Hiyori Days//ZH-TW", "BEGIN:VEVENT", `UID:${e.id}@hiyori-days`,
    `DTSTAMP:${compact(new Date().toISOString().slice(0, 19))}Z`,
    timed ? `DTSTART:${compact(e.startDate)}T${compact(e.startTime!)}00` : `DTSTART;VALUE=DATE:${compact(e.startDate)}`,
    timed ? (e.endTime ? `DTEND:${compact(e.endDate)}T${compact(e.endTime)}00` : "") : `DTEND;VALUE=DATE:${compact(addDays(e.endDate, 1))}`,
    `SUMMARY:${esc(e.title)}`,
    e.location && `LOCATION:${esc(e.location)}`,
    `DESCRIPTION:${esc([people.length && `同行：${people.join("、")}`, e.bringItems && `要帶：${e.bringItems}`, e.note].filter(Boolean).join("\n"))}`,
    rule && `RRULE:FREQ=${rule}${e.repeatUntil ? `;UNTIL=${compact(e.repeatUntil)}${timed ? "T235959" : ""}` : ""}`,
    ...e.excludedDates.map((d) => (timed ? `EXDATE:${compact(d)}T${compact(e.startTime!)}00` : `EXDATE;VALUE=DATE:${compact(d)}`)),
    ...(e.remindMinutes === null ? [] : ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.title)}`, `TRIGGER:-PT${e.remindMinutes}M`, "END:VALARM"]),
    "END:VEVENT", "END:VCALENDAR",
  ];
  return lines.filter(Boolean).join("\r\n");
}
