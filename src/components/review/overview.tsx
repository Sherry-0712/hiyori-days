"use client";
import { Banner } from "@/components/town/sheets";
import { TaskRow } from "@/components/agenda-row";
import { Art } from "@/components/ui/art";
import { Empty } from "@/components/ui/kit";
import { formatDate, weekdayLabel } from "@/lib/date";
import { useData, useToday } from "@/lib/hooks";
import { reviewStats } from "@/lib/stats";

export function Overview() {
  const data = useData();
  const { today } = useToday();
  const s = reviewStats(data, today);
  const max = Math.max(1, ...s.last7.map((d) => d.count));
  const catMax = Math.max(1, ...s.categories.map((c) => c[1]));
  return (
      <div className="grid gap-5 md:grid-cols-2">
        <section className="page overflow-hidden md:col-span-2">
          <Banner id="town-path" className="aspect-[3/1]! rounded-none! object-[50%_62%]" />
          <div className="px-5 py-4">
          <h2 className="sr-only">完成數量</h2>
          <dl className="grid grid-cols-3 divide-x divide-line text-center">{([["今天", s.today], ["這週", s.week], ["這個月", s.month]] as const).map(([l, n]) => <div key={l}><dt className="text-sm text-ink-soft">{l}完成</dt><dd className="font-story text-4xl font-bold tabular-nums">{n}<span className="ml-1 text-base">件</span></dd></div>)}</dl>
          </div>
        </section>
        <section className="page px-5 py-4">
          <h2 className="mb-3 text-lg">最近七天</h2>
          <ul className="grid h-36 grid-cols-7 items-end gap-2">{s.last7.map((d) => <li key={d.day} aria-label={`${formatDate(d.day, today)}完成 ${d.count} 件`} className="flex h-full flex-col items-center justify-end text-sm tabular-nums"><span>{d.count || ""}</span><span className="w-full max-w-8 rounded-t-md bg-sage" style={{ height: `${Math.max(2, (d.count / max) * 88)}px` }} /><span className={`mt-1 ${d.day === today ? "font-bold" : "text-ink-soft"}`}>{weekdayLabel(d.day)}</span></li>)}</ul>
        </section>
        <section className="page px-5 py-4">
          <h2 className="mb-3 text-lg">這個月做了什麼</h2>
          {s.categories.length === 0 ? <p className="text-sm text-ink-soft">完成任務後，這裡會照分類統計。</p> : <>
            <ul className="space-y-2">{s.categories.map(([c, n]) => <li key={c} className="grid grid-cols-[3rem_1fr_2rem] items-center gap-2 text-sm"><span>{c}</span><span className="h-3 rounded-r-md bg-butter" style={{ width: `${(n / catMax) * 100}%` }} /><span className="text-right tabular-nums">{n}</span></li>)}</ul>
            <p className="mt-3 text-sm text-ink-soft">待辦 {s.kinds.todo}、採買 {s.kinds.shopping}、預約 {s.kinds.reservation}</p>
          </>}
        </section>
        <section className="page overflow-hidden">
          <div className="px-5 pt-4"><h2 className="text-lg">延期過的事</h2><p className="mb-2 mt-1 text-sm text-ink-soft">{s.postponed.tasks ? `${s.postponed.tasks} 件事延過期，共 ${s.postponed.times} 次，其中 ${s.postponed.finished} 件後來完成了。` : "目前沒有延期的紀錄。"}</p></div>
          {s.postponed.open.length > 0 && <ul className="divide-y divide-line border-t border-line">{s.postponed.open.slice(0, 5).map((t) => <li key={t.id}><TaskRow task={t} showDate /></li>)}</ul>}
        </section>
        <section className="page px-5 py-4">
          <h2 className="mb-2 text-lg">升級紀錄</h2>
          {s.levels.length === 0 ? <p className="text-sm text-ink-soft">現在是 Lv.{data.stats.level}，累積 {data.stats.totalExp} EXP。升級後會記在這裡。</p> : <ul className="divide-y divide-line">{s.levels.map((t) => <li key={t.id} className="flex justify-between py-2"><span className="font-story font-bold">{t.label}</span><span className="text-sm text-ink-soft">{formatDate(s.dayOf(t.createdAt), today)}</span></li>)}</ul>}
        </section>
        <section className="page px-5 py-4 md:col-span-2">
          <h2 className="mb-2 text-lg">小鎮成長紀錄</h2>
          {s.growth.length === 0 ? <Empty small art="ui-reward" title="小鎮剛開始" body="蓋房子、買擺飾、種花，都會留在這裡。" /> : <ul className="divide-y divide-line">{s.growth.slice(0, 30).map((t) => <li key={t.id} className="flex items-center gap-3 py-2"><span className="flex-1">{t.label}</span>{t.coins < 0 && <span className="flex items-center gap-1 text-sm tabular-nums text-ink-soft"><Art id="item-coin" alt="金幣" className="size-5" />{t.coins}</span>}<span className="text-sm text-ink-soft">{formatDate(s.dayOf(t.createdAt), today)}</span></li>)}</ul>}
        </section>
      </div>
  );
}
