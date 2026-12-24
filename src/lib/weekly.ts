import { agenda } from "./agenda";
import { addDays, zonedParts } from "./date";
import type { AppData } from "./types";

export function weekSummary(data: AppData, start: string, today: string) {
  const end = addDays(start, 6);
  const inWeek = (iso: string) => { const d = zonedParts(new Date(iso), data.profile.timezone).date; return d >= start && d <= end; };
  const done = data.tasks.filter((t) => t.status === "done" && t.completedAt && inWeek(t.completedAt)).sort((a, b) => a.completedAt!.localeCompare(b.completedAt!));
  const categories = new Map<string, number>();
  done.forEach((t) => categories.set(t.category, (categories.get(t.category) ?? 0) + 1));
  const events = agenda({ ...data, tasks: [] }, start, end).filter((e) => e.start <= today);
  const people = data.people.filter((p) => events.some((e) => e.personIds.includes(p.id))).map((p) => p.nickname || p.name);
  const tx = data.transactions.filter((t) => inWeek(t.createdAt));
  return {
    end, done, events, people,
    top: [...categories].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
    exp: tx.reduce((n, t) => n + t.exp, 0),
    town: tx.filter((t) => t.kind === "build" || t.kind === "level" || t.kind === "harvest" || t.kind === "favor" || (t.kind === "purchase" && !t.items.seed)).map((t) => t.label),
    note: data.weeklyReviews.find((w) => w.weekStart === start)?.note ?? "",
  };
}
export type WeekSummary = ReturnType<typeof weekSummary>;

export function weekLine(s: WeekSummary): string {
  if (!s.done.length && !s.events.length) return "這週過得很安靜。休息也是生活的一部分。";
  const parts = [];
  if (s.done.length) parts.push(`完成了 ${s.done.length} 件事${s.top && s.done.length > 2 ? `，「${s.top}」最多` : ""}`);
  if (s.people.length) parts.push(`和${s.people.join("、")}見了面`);
  else if (s.events.length) parts.push(`去了 ${s.events.length} 個行程`);
  return `這週你${parts.join("，也")}。`;
}
