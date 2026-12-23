import { addDays, startOfMonth, startOfWeek, zonedParts } from "./date";
import type { AppData } from "./types";

export function reviewStats(data: AppData, today: string) {
  const tz = data.profile.timezone;
  const day = (iso: string) => zonedParts(new Date(iso), tz).date;
  const done = data.tasks.filter((t) => t.status === "done" && t.completedAt).map((t) => ({ t, day: day(t.completedAt!) }));
  const count = (from: string, to = today) => done.filter((d) => d.day >= from && d.day <= to).length;

  const kinds = { todo: 0, shopping: 0, reservation: 0 };
  const categories = new Map<string, number>();
  for (const { t, day: d } of done) {
    if (d < startOfMonth(today)) continue;
    kinds[t.kind]++;
    categories.set(t.category, (categories.get(t.category) ?? 0) + 1);
  }
  const postponed = data.tasks.filter((t) => t.postponeCount > 0);
  return {
    today: count(today), week: count(startOfWeek(today)), month: count(startOfMonth(today)), total: done.length,
    last7: Array.from({ length: 7 }, (_, i) => { const d = addDays(today, i - 6); return { day: d, count: count(d, d) }; }),
    kinds,
    categories: [...categories].sort((a, b) => b[1] - a[1]),
    postponed: {
      tasks: postponed.length,
      times: postponed.reduce((n, t) => n + t.postponeCount, 0),
      finished: postponed.filter((t) => t.status === "done").length,
      open: postponed.filter((t) => t.status === "open"),
    },
    growth: data.transactions.filter((t) => t.kind !== "task" && t.kind !== "level").sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    levels: data.transactions.filter((t) => t.kind === "level").sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    dayOf: day,
  };
}
