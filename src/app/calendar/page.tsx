"use client";
import { Companion } from "@/components/companion";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useState } from "react";
import { AgendaList, KIND_STYLE } from "@/components/agenda-row";
import { useEntry } from "@/components/entry/entry-provider";
import { Button, Empty, IconButton, Segmented } from "@/components/ui/kit";
import { type AgendaItem, agenda, onDay } from "@/lib/agenda";
import { addDays, addMonths, formatDate, monthGrid, relativeDay, startOfWeek, weekday, weekdayLabel } from "@/lib/date";
import { useData, useToday } from "@/lib/hooks";

type View = "month" | "week" | "day" | "next7" | "next30";
const VIEWS = [{ value: "month", label: "月" }, { value: "week", label: "週" }, { value: "day", label: "日" }, { value: "next7", label: "未來 7 天" }, { value: "next30", label: "未來 30 天" }] as const;

export default function CalendarPage() {
  const data = useData();
  const { today } = useToday();
  const { add } = useEntry();
  const [view, setView] = useState<View>("month");
  const [picked, setPicked] = useState<string | null>(null);
  const day = picked ?? today;
  const move = (n: number) => setPicked(view === "month" ? addMonths(day, n) : addDays(day, view === "week" ? n * 7 : n));
  const range: [string, string] = view === "month" ? [monthGrid(day)[0], monthGrid(day)[41]] : view === "week" ? [startOfWeek(day), addDays(startOfWeek(day), 6)] : view === "day" ? [day, day] : [today, addDays(today, view === "next7" ? 6 : 29)];
  const items = agenda(data, ...range);
  const nav = view === "month" || view === "week" || view === "day";
  const title = view === "month" ? `${day.slice(0, 4)} 年 ${Number(day.slice(5, 7))} 月` : view === "week" ? `${formatDate(range[0], today)}起` : view === "day" ? formatDate(day, today) : `到 ${formatDate(range[1], today)}`;

  return (
    <>
      <div className="mb-3 flex min-h-11 items-center justify-between gap-1">
        <h1 className="text-[26px]">{title}</h1>
        {nav && <div className="flex items-center">{day !== today && <Button variant="ghost" className="!px-2" onClick={() => setPicked(null)}>今天</Button>}<IconButton label="往前" onClick={() => move(-1)}><ChevronLeft /></IconButton><IconButton label="往後" onClick={() => move(1)}><ChevronRight /></IconButton></div>}
      </div>
      <Segmented label="檢視方式" value={view} options={VIEWS} onChange={setView} />
      <div className="mb-1 mt-2 flex items-end justify-between gap-2"><div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-soft">{Object.values(KIND_STYLE).map((k) => <span key={k.label} className="flex items-center gap-1.5"><span className={`size-2.5 rounded-full ${k.bar}`} />{k.label}</span>)}</div><Companion page="calendar" className="shrink-0" size="h-16 w-12" /></div>

      {view === "month" && <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]"><Month items={items} day={day} today={today} onPick={setPicked} /><DayPanel day={day} today={today} items={onDay(items, day)} onAdd={() => add({ date: day })} /></div>}
      {view === "week" && <Days from={range[0]} count={7} items={items} today={today} all onAdd={(d) => add({ date: d })} />}
      {view === "day" && <DayPanel day={day} today={today} items={onDay(items, day)} onAdd={() => add({ date: day })} />}
      {view === "next7" && <Days from={today} count={7} items={items} today={today} onAdd={(d) => add({ date: d })} />}
      {view === "next30" && <Days from={today} count={30} items={items} today={today} onAdd={(d) => add({ date: d })} />}
    </>
  );
}

/** 每週固定安排跨日行程的高度，讓同一個行程在格子之間連成一條。 */
function lanes(week: string[], items: AgendaItem[]) {
  const rows: (AgendaItem | null)[][] = [];
  const sorted = items.filter((i) => i.start <= week[6] && i.end >= week[0]).sort((a, b) => Number(b.start !== b.end) - Number(a.start !== a.end) || a.start.localeCompare(b.start) || (a.time ?? "").localeCompare(b.time ?? ""));
  for (const i of sorted) {
    const cols = week.map((d, n) => (i.start <= d && i.end >= d ? n : -1)).filter((n) => n >= 0);
    let r = rows.find((row) => cols.every((c) => !row[c]));
    if (!r) { r = Array(7).fill(null); rows.push(r); }
    cols.forEach((c) => { r[c] = i; });
  }
  return rows;
}

function Month({ items, day, today, onPick }: { items: AgendaItem[]; day: string; today: string; onPick: (d: string) => void }) {
  const grid = monthGrid(day);
  const weeks = Array.from({ length: 6 }, (_, w) => grid.slice(w * 7, w * 7 + 7)).filter((w, n) => n < 4 || w[0].slice(0, 7) === day.slice(0, 7));
  return (
    <div className="page h-fit overflow-hidden px-1 pb-1">
      <div aria-hidden className="grid grid-cols-7 py-2 text-center text-[13px] text-ink-soft">{grid.slice(0, 7).map((d) => <span key={d} className={weekday(d) % 6 === 0 ? "text-coral-deep" : ""}>{weekdayLabel(d)}</span>)}</div>
      {weeks.map((week) => {
        const rows = lanes(week, items);
        return (
          <div key={week[0]} className="grid grid-cols-7 border-t border-line">
            {week.map((d, c) => {
              const count = onDay(items, d).length;
              const visible = rows.slice(0, 3);
              const more = count - visible.filter((r) => r[c]).length;
              return (
                <button key={d} type="button" onClick={() => onPick(d)} aria-pressed={d === day} aria-label={`${formatDate(d, today)}${count ? `，${count} 件事` : ""}`}
                  className={`flex min-h-[86px] min-w-0 flex-col pb-1 transition md:min-h-28 ${d === day ? "rounded-xl bg-sage-soft/70" : ""} ${d.slice(0, 7) !== day.slice(0, 7) ? "opacity-40" : ""}`}>
                  <span className={`mx-auto my-1 grid size-7 place-items-center rounded-full text-sm tabular-nums ${d === today ? "bg-sage-deep font-bold text-white" : ""}`}>{Number(d.slice(8))}</span>
                  {visible.map((r, n) => {
                    const i = r[c];
                    if (!i) return <span key={n} className="mb-0.5 h-[17px]" />;
                    const first = i.start === d || c === 0, last = i.end === d || c === 6;
                    return <span key={n} className={`mb-0.5 h-[17px] overflow-hidden whitespace-nowrap px-1 text-left text-[11px] leading-[17px] md:text-xs md:leading-[17px] ${KIND_STYLE[i.kind].bar} ${first ? "ml-0.5 rounded-l-[5px]" : ""} ${last ? "mr-0.5 rounded-r-[5px]" : ""} ${i.status === "done" ? "line-through opacity-50" : ""} ${i.projected ? "opacity-50" : ""}`}>{first ? i.title : ""}</span>;
                  })}
                  {more > 0 && <span className="px-1 text-left text-[11px] text-ink-soft">還有 {more}</span>}
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

function DayPanel({ day, today, items, onAdd }: { day: string; today: string; items: AgendaItem[]; onAdd: () => void }) {
  return (
    <section aria-live="polite">
      <div className="mb-2 flex items-center justify-between"><h2 className="text-lg">{formatDate(day, today)}<span className="ml-2 font-sans text-sm font-normal text-ink-soft">{relativeDay(day, today)}</span></h2><Button variant="soft" onClick={onAdd}><Plus size={18} />加在這天</Button></div>
      {items.length ? <AgendaList items={items} day={day} /> : <div className="page"><Empty small title="這天沒有安排" /></div>}
    </section>
  );
}

function Days({ from, count, items, today, all, onAdd }: { from: string; count: number; items: AgendaItem[]; today: string; all?: boolean; onAdd: (d: string) => void }) {
  const days = Array.from({ length: count }, (_, n) => addDays(from, n)).map((d) => ({ d, list: onDay(items, d) })).filter((x) => all || x.list.length);
  if (!days.length) return <div className="page"><Empty title="這段時間沒有安排" action={<Button onClick={() => onAdd(today)}>新增</Button>} /></div>;
  return (
    <div className="space-y-4">{days.map(({ d, list }) => (
      <section key={d} className="grid grid-cols-[52px_1fr] gap-3">
        <h2 className="pt-1 text-center font-sans"><span className={`mx-auto grid size-11 place-items-center rounded-full text-lg ${d === today ? "bg-sage-deep text-white" : ""}`}>{Number(d.slice(8))}</span><span className="block text-xs font-normal text-ink-soft">{Number(d.slice(5, 7))}月 週{weekdayLabel(d)}</span></h2>
        {list.length ? <AgendaList items={list} day={d} /> : <button type="button" onClick={() => onAdd(d)} className="min-h-14 rounded-2xl border-[1.5px] border-dashed border-line text-left text-sm text-ink-soft"><span className="px-4">加一件事</span></button>}
      </section>
    ))}</div>
  );
}
