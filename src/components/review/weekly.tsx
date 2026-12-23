"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { addDays, formatDate, reviewWeek, weekdayLabel, zonedParts } from "@/lib/date";
import { useData, useToday } from "@/lib/hooks";
import { saveWeeklyNote } from "@/lib/store/actions";
import { weekLine, weekSummary } from "@/lib/weekly";
import { EventRow } from "../agenda-row";
import { useFeedback } from "../layout/feedback";
import { Art } from "../ui/art";
import { Button, Field, IconButton } from "../ui/kit";

export function Weekly() {
  const data = useData();
  const { today } = useToday();
  const current = reviewWeek(today);
  const [start, setStart] = useState(current);
  const s = weekSummary(data, start, today);
  const day = (iso: string) => zonedParts(new Date(iso), data.profile.timezone).date;
  const older = data.weeklyReviews.filter((w) => w.note.trim() && w.weekStart !== start).sort((a, b) => b.weekStart.localeCompare(a.weekStart));
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between">
        <IconButton label="前一週" onClick={() => setStart(addDays(start, -7))}><ChevronLeft /></IconButton>
        <h2 className="text-center text-xl">{start === current ? "這週" : start === addDays(current, -7) ? "上週" : ""} <span className="text-base text-ink-soft">{formatDate(start, today)}到 {formatDate(s.end, start)}</span></h2>
        <IconButton label="後一週" disabled={start >= current} className="disabled:opacity-30" onClick={() => setStart(addDays(start, 7))}><ChevronRight /></IconButton>
      </div>
      <section className="page px-5 py-5">
        <div className="flex items-center gap-4"><Art id="character-hero-book" className="h-28 w-[84px] shrink-0" /><p className="font-story text-xl font-bold leading-relaxed">{weekLine(s)}</p></div>
        {(s.exp > 0 || s.town.length > 0) && <p className="mt-3 border-t border-line pt-3 text-[15px]">小鎮這邊{s.exp > 0 && `得到 ${s.exp} EXP`}{s.exp > 0 && s.town.length > 0 && "，"}{s.town.length > 0 && `還${[...new Set(s.town)].slice(0, 5).join("、")}`}。</p>}
      </section>
      <NoteForm key={start} start={start} note={s.note} />
      {s.done.length > 0 && <section><h3 className="mb-2 text-lg">完成的事</h3><ul className="page px-5 py-2">{s.done.map((t) => <li key={t.id} className="flex justify-between gap-3 border-b border-dashed border-line py-2 last:border-0"><span className="min-w-0 break-words">{t.title}</span><span className="shrink-0 text-sm text-ink-soft">週{weekdayLabel(day(t.completedAt!))}</span></li>)}</ul></section>}
      {s.events.length > 0 && <section><h3 className="mb-2 text-lg">去過的地方、見過的人</h3><ul className="page divide-y divide-line overflow-hidden">{s.events.map((e) => <li key={e.key}><EventRow item={e} showDate /></li>)}</ul></section>}
      {older.length > 0 && <section><h3 className="mb-2 text-lg">以前寫下的</h3><ul className="page divide-y divide-line overflow-hidden">{older.slice(0, 30).map((w) => <li key={w.id}><button type="button" onClick={() => { setStart(w.weekStart); scrollTo({ top: 0 }); }} className="w-full px-5 py-3 text-left"><span className="block text-sm text-ink-soft">{formatDate(w.weekStart, today)}那週</span><span className="block break-words">{w.note}</span></button></li>)}</ul></section>}
    </div>
  );
}

function NoteForm({ start, note }: { start: string; note: string }) {
  const { attempt, toast } = useFeedback();
  const [text, setText] = useState(note);
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (attempt(() => saveWeeklyNote(start, text.trim()))) toast("寫進回顧了"); }}>
      <Field label="這週想記住的事" hint="一句話就好，不寫也沒關係。"><textarea className="field min-h-24 leading-relaxed" maxLength={1000} placeholder="例如：和媽媽一起吃到很好吃的巧克力" value={text} onChange={(e) => setText(e.target.value)} /></Field>
      <Button type="submit" className="mt-2 w-full" disabled={text.trim() === note}>{note ? "儲存修改" : "記下來"}</Button>
    </form>
  );
}
