"use client";
import { CompanionGreeting } from "@/components/companion";
import Link from "next/link";
import { AgendaList, EventRow, TaskRow } from "@/components/agenda-row";
import { useEntry } from "@/components/entry/entry-provider";
import { newTask } from "@/components/entry/model";
import { BackupCard } from "@/components/layout/backup-card";
import { LetterCard } from "@/components/layout/mailbox";
import { Art } from "@/components/ui/art";
import { useFeedback } from "@/components/layout/feedback";
import { TownScene } from "@/components/town/scene";
import { Button, Chip, Empty } from "@/components/ui/kit";
import { agenda, onDay } from "@/lib/agenda";
import { expToNext } from "@/lib/catalog";
import { addDays, reviewWeek, weekday, weekdayLabel } from "@/lib/date";
import { useData, useToday } from "@/lib/hooks";
import { saveTask } from "@/lib/store/actions";
import type { Task } from "@/lib/types";

const greet = (h: number) => (h < 5 ? "夜深了" : h < 11 ? "早安" : h < 14 ? "午安" : h < 18 ? "下午好" : "晚安");
const IDEAS = ["整理房間", "洗衣服", "寄包裹", "繳費"];

export default function TodayPage() {
  const data = useData();
  const { today, time } = useToday();
  const { add } = useEntry();
  const { attempt, toast } = useFeedback();
  const day = onDay(agenda(data, today, today), today);
  const events = day.filter((i) => i.source === "event");
  const tasks = day.filter((i) => i.source === "task" && !i.projected);
  const done = tasks.filter((i) => i.status === "done").length;
  const overdue = data.tasks.filter((t) => t.status === "open" && t.dueDate && t.dueDate < today).length;
  const upcoming = agenda(data, addDays(today, 1), addDays(today, 100)).filter((i) => i.start > today && (i.source === "event" || i.kind === "reservation") && !i.projected).slice(0, 5);
  const { level, exp } = data.stats;
  const [, m, d] = today.split("-").map(Number);
  const weeklyDue = weekday(today) === 0 && time >= "17:00" && !data.weeklyReviews.some((w) => w.weekStart === reviewWeek(today) && w.note.trim());
  const quick = (title: string) => attempt(() => { saveTask({ ...newTask("todo", today).task, title, difficulty: "normal", category: title === "繳費" ? "財務" : "家務" } satisfies Task); toast(`今天要${title}`); });

  return (
    <div className="grid gap-x-8 gap-y-6 lg:grid-cols-[1fr_340px]">
      <section aria-label="今日總覽" className="lg:col-span-2">
        <div className="grid items-end gap-4 sm:grid-cols-[auto_1fr]">
          <div>
            <p className="font-story text-lg font-bold text-ink-soft">{greet(Number(time.slice(0, 2)))}{data.profile.displayName && `，${data.profile.displayName}`}</p>
            <h1 className="flex items-baseline gap-2.5 text-[44px] leading-tight">{m} 月 {d} 日<span className="text-xl text-ink-soft">星期{weekdayLabel(today)}</span></h1>
          </div>
          <ProgressGarden total={tasks.length} done={done} events={events.length} />
        </div>
        <div className="mt-2"><CompanionGreeting /></div>
        <div className="mt-3 grid gap-3 sm:max-w-md"><BackupCard /><LetterCard />{weeklyDue && <Link href="/review?tab=week" className="page flex min-h-14 items-center gap-3 px-4 py-2.5"><Art id="character-hero-book" className="h-12 w-9" /><span><span className="block font-medium">這週過得怎麼樣？</span><span className="block text-sm text-ink-soft">寫一句想記住的事</span></span></Link>}</div>
      </section>

      <div className="min-w-0 space-y-6">
        {events.length > 0 && <section><h2 className="mb-2 text-xl">今日行程</h2><AgendaList items={events} day={today} /></section>}
        <section>
          <div className="mb-2 flex items-center justify-between"><h2 className="text-xl">今日待辦</h2>{overdue > 0 && <Link href="/tasks?scope=overdue" className="min-h-9 content-center text-sm text-sage-deep underline underline-offset-4">之前還有 {overdue} 件</Link>}</div>
          {tasks.length ? <AgendaList items={tasks} day={today} /> : (
            <div className="page px-4 py-5">
              <p className="font-medium">今天還沒有待辦。</p><p className="mb-3 mt-0.5 text-sm text-ink-soft">{events.length ? "專心赴約就好，或順手加一件小事：" : "好好休息也很好，或順手加一件小事："}</p>
              <div className="flex flex-wrap gap-2">{IDEAS.map((t) => <Chip key={t} onClick={() => quick(t)}>{t}</Chip>)}<Chip onClick={() => add({ date: today })}>自己寫</Chip></div>
            </div>
          )}
          {tasks.length > 0 && done === tasks.length && <Empty art="ui-task-complete" small title="今天的事都做完了" body="剩下的時間是你的。" />}
        </section>
      </div>

      <div className="min-w-0 space-y-6">
        <section>
          <div className="mb-2 flex items-center justify-between"><h2 className="text-xl">即將到來</h2><Link href="/calendar" className="min-h-9 content-center text-sm text-sage-deep underline underline-offset-4">看月曆</Link></div>
          {upcoming.length ? <ul className="page divide-y divide-line overflow-hidden">{upcoming.map((i) => <li key={i.key}>{i.source === "event" ? <EventRow item={i} showDate /> : <AgendaRowTask id={i.id} />}</li>)}</ul>
            : <div className="page"><Empty small title="接下來沒有約" action={<Button variant="soft" onClick={() => add({ kind: "event" })}>新增行程</Button>} /></div>}
        </section>
        <Link href="/town" className="page block overflow-hidden">
          <div className="relative h-40 overflow-hidden"><div className="absolute inset-x-0 -top-[52%]"><TownScene /></div></div>
          <div className="px-4 py-3">
            <div className="flex items-baseline justify-between"><span className="font-story text-lg font-bold">我的小鎮 Lv.{level}</span><span className="text-sm tabular-nums text-ink-soft">{data.stats.coins} 金幣</span></div>
            <ExpBar level={level} exp={exp} />
          </div>
        </Link>
      </div>
    </div>
  );
}

function AgendaRowTask({ id }: { id: string }) {
  const t = useData().tasks.find((x) => x.id === id);
  return t ? <TaskRow task={t} showDate /> : null;
}

function ExpBar({ level, exp }: { level: number; exp: number }) {
  const need = expToNext(level);
  return <><div role="progressbar" aria-label="經驗值" aria-valuenow={exp} aria-valuemax={need} className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-sage transition-[width] duration-500" style={{ width: `${(exp / need) * 100}%` }} /></div><p className="mt-1 text-[13px] tabular-nums text-ink-soft">再 {need - exp} EXP 升到 Lv.{level + 1}</p></>;
}

/** 今天的每件待辦是一株苗，完成就開花。 */
function ProgressGarden({ total, done, events }: { total: number; done: number; events: number }) {
  const shown = Math.min(total, 9);
  const blooms = total <= 9 ? done : Math.round((done / total) * 9);
  const colors = ["#D99A84", "#F1D99D", "#9DB4BF", "#E8BDB0"];
  const summary = total ? `今天 ${total} 件待辦，完成 ${done} 件${events ? `，還有 ${events} 個行程` : ""}` : events ? `今天有 ${events} 個行程` : "今天沒有安排";
  return (
    <div>
      {total > 0 && (
        <svg viewBox={`0 0 ${Math.max(shown, 4) * 34 + 8} 58`} aria-hidden className="h-14 max-w-full sm:ml-auto">
          <path d={`M2 53Q${shown * 17} 47 ${shown * 34 + 6} 53`} fill="none" stroke="#A8B99B" strokeWidth="3" strokeLinecap="round" />
          {Array.from({ length: shown }, (_, i) => {
            const x = 21 + i * 34, on = i < blooms, y = on ? 18 + (i % 2) * 5 : 33;
            return <g key={i}><path d={`M${x} 51Q${x - 3} ${(51 + y) / 2} ${x} ${y}`} fill="none" stroke="#7F9674" strokeWidth="2.5" strokeLinecap="round" />
              {on ? <g className="bloom-in" style={{ transformOrigin: `${x}px ${y}px` }}>{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx={x} cy={y - 7} rx="5" ry="7.5" fill={colors[i % 4]} stroke="#6E5E4E" strokeOpacity=".3" transform={`rotate(${a} ${x} ${y})`} />)}<circle cx={x} cy={y} r="4" fill="#FFFBF0" /></g>
                : <path d={`M${x} ${y + 3}q-10 -1 -11 -9q10 0 11 9q9 -2 10 -11q-10 1 -10 11`} fill="#C6D2B4" stroke="#7F9674" strokeWidth="1.2" />}</g>;
          })}
        </svg>
      )}
      <p className="text-[15px] sm:text-right">{summary}</p>
    </div>
  );
}
