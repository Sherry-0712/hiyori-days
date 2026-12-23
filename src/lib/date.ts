/**
 * 任務、行程、月曆共用的唯一日期邏輯。
 * 日期一律是使用者時區的 "YYYY-MM-DD"、時間是 "HH:mm"，運算不經過本機時區，
 * 避免 new Date("2027-01-24") 這類寫法在不同時區跳一天。
 */
import type { Repeat } from "./types";

const DAY = 86_400_000;
const WEEK = ["日", "一", "二", "三", "四", "五", "六"];

const toUtc = (d: string) => {
  const [y, m, day] = d.split("-").map(Number);
  return Date.UTC(y, m - 1, day);
};
const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const makeDate = (y: number, m: number, d: number) =>
  `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

export function isValidDate(d: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && fromUtc(toUtc(d)) === d;
}

export const addDays = (d: string, n: number) => fromUtc(toUtc(d) + n * DAY);
export const diffDays = (a: string, b: string) => Math.round((toUtc(b) - toUtc(a)) / DAY);
export const weekday = (d: string) => new Date(toUtc(d)).getUTCDay();
export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** 月底會貼齊：1/31 加一個月是 2/28。 */
export function addMonths(d: string, n: number): string {
  const [y, m, day] = d.split("-").map(Number);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return makeDate(ny, nm, Math.min(day, daysInMonth(ny, nm)));
}

export const startOfWeek = (d: string) => addDays(d, -weekday(d));
/** 回顧用的一週：週一到週日，週日晚上剛好回看整週。 */
export const reviewWeek = (d: string) => addDays(d, -((weekday(d) + 6) % 7));
export const startOfMonth = (d: string) => d.slice(0, 8) + "01";

/** 固定 6 週的月曆格，週日開頭。 */
export function monthGrid(d: string): string[] {
  const first = startOfWeek(startOfMonth(d));
  return Array.from({ length: 42 }, (_, i) => addDays(first, i));
}

export function zonedParts(at: Date, timezone: string): { date: string; time: string } {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit",
    }).formatToParts(at).map((x) => [x.type, x.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

/** 某時區的「日期＋時間」換成絕對時間（含日光節約修正）。 */
export function zonedToDate(date: string, time: string, timezone: string): Date {
  const [h, mi] = time.split(":").map(Number);
  const target = toUtc(date) + (h * 60 + mi) * 60_000;
  let guess = target;
  for (let i = 0; i < 2; i++) {
    const p = zonedParts(new Date(guess), timezone);
    const [ph, pm] = p.time.split(":").map(Number);
    guess += target - (toUtc(p.date) + (ph * 60 + pm) * 60_000);
  }
  return new Date(guess);
}

/** 第 n 次重複的日期；一律從起始日推算，避免月底誤差累積。 */
function nthOccurrence(start: string, repeat: Repeat, n: number): string {
  switch (repeat) {
    case "daily": return addDays(start, n);
    case "weekly": return addDays(start, n * 7);
    case "monthly": return addMonths(start, n);
    case "yearly": return addMonths(start, n * 12);
    default: return start;
  }
}

function firstIndex(start: string, repeat: Repeat, from: string): number {
  if (from <= start) return 0;
  const days = diffDays(start, from);
  const per = { daily: 1, weekly: 7, monthly: 31, yearly: 366, none: Infinity }[repeat];
  return Math.max(0, Math.floor(days / per) - 1);
}

/** [from, to] 內所有「開始日」。none 只回傳起始日本身。 */
export function occurrences(start: string, repeat: Repeat, until: string | null, from: string, to: string): string[] {
  if (repeat === "none") return start >= from && start <= to ? [start] : [];
  const out: string[] = [];
  for (let n = firstIndex(start, repeat, from); ; n++) {
    const d = nthOccurrence(start, repeat, n);
    if (d > to || (until && d > until)) return out;
    if (d >= from) out.push(d);
  }
}

/** 重複任務完成後的下一期：在 after 之後的第一次。 */
export function nextOccurrence(start: string, repeat: Repeat, until: string | null, after: string): string | null {
  if (repeat === "none") return null;
  for (let n = firstIndex(start, repeat, after); ; n++) {
    const d = nthOccurrence(start, repeat, n);
    if (until && d > until) return null;
    if (d > after) return d;
  }
}

// ── 顯示 ──
export const weekdayLabel = (d: string) => WEEK[weekday(d)];

export function formatDate(d: string, today?: string): string {
  const [y, m, day] = d.split("-").map(Number);
  const year = today && today.slice(0, 4) === d.slice(0, 4) ? "" : `${y}/`;
  return `${year}${m}/${day}（${weekdayLabel(d)}）`;
}

export function relativeDay(d: string, today: string): string {
  const n = diffDays(today, d);
  if (n === 0) return "今天";
  if (n === 1) return "明天";
  if (n === 2) return "後天";
  if (n === -1) return "昨天";
  return n > 0 ? `${n} 天後` : `${-n} 天前`;
}
