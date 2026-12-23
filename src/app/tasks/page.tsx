"use client";
import { Companion } from "@/components/companion";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AgendaList, TaskRow } from "@/components/agenda-row";
import { useEntry } from "@/components/entry/entry-provider";
import type { EntryKind } from "@/components/entry/model";
import { Button, Chip, Empty, Loading, PageTitle, Segmented } from "@/components/ui/kit";
import { type AgendaItem, agenda } from "@/lib/agenda";
import { addDays, formatDate, relativeDay } from "@/lib/date";
import { useData, useToday } from "@/lib/hooks";

type Scope = "today" | "week" | "all" | "overdue";
const FILTERS: { value: EntryKind | "any"; label: string }[] = [{ value: "any", label: "全部類型" }, { value: "todo", label: "待辦" }, { value: "shopping", label: "採買" }, { value: "reservation", label: "預約" }, { value: "event", label: "行程" }];
const EMPTY: Record<Scope, [string, string]> = {
  today: ["今天沒有安排", "想到什麼再加就好。"], week: ["這七天很空", "留白也是一種安排。"], all: ["還沒有任何事項", "從一件小事開始。"], overdue: ["沒有過期的事", "都跟上了。"],
};

export default function TasksPage() { return <Suspense fallback={<Loading />}><Tasks /></Suspense>; }

function Tasks() {
  const data = useData();
  const { today } = useToday();
  const { add } = useEntry();
  const router = useRouter();
  const param = useSearchParams().get("scope") as Scope | null;
  const scope: Scope = param && param in EMPTY ? param : "today";
  const [kind, setKind] = useState<EntryKind | "any">("any");
  const [limit, setLimit] = useState(20);
  const match = (k: EntryKind) => kind === "any" || kind === k;

  const open = data.tasks.filter((t) => t.status === "open");
  const overdue = open.filter((t) => t.dueDate && t.dueDate < today);
  const end = scope === "today" ? today : scope === "week" ? addDays(today, 6) : addDays(today, 730);
  const seen = new Set<string>();
  const items = scope === "overdue" ? [] : agenda(data, today, end).filter((i) => {
    if (!match(i.kind) || (i.source === "task" && ((i.status !== "open" && scope !== "today") || (scope === "all" && i.projected)))) return false;
    // 「全部」裡重複行程只列最近一次
    if (scope === "all" && seen.has(i.id)) return false;
    seen.add(i.id);
    return true;
  });
  const groups = new Map<string, AgendaItem[]>();
  for (const i of items) { const d = i.start < today ? today : i.start; groups.set(d, [...(groups.get(d) ?? []), i]); }
  const undated = scope === "overdue" || scope === "week" ? [] : open.filter((t) => !t.dueDate && match(t.kind));
  const late = scope === "overdue" || scope === "all" ? overdue.filter((t) => match(t.kind)).sort((a, b) => a.dueDate!.localeCompare(b.dueDate!)) : [];
  const closed = data.tasks.filter((t) => t.status !== "open" && match(t.kind) && !items.some((i) => i.id === t.id)).sort((a, b) => (b.completedAt ?? b.updatedAt).localeCompare(a.completedAt ?? a.updatedAt));
  const empty = !groups.size && !undated.length && !late.length;

  return (
    <>
      <PageTitle title="任務" companion={<Companion page="tasks" />} />
      <Segmented label="範圍" value={scope} onChange={(v) => router.replace(`/tasks?scope=${v}`, { scroll: false })} options={[{ value: "today", label: "今日" }, { value: "week", label: "未來七天" }, { value: "all", label: "全部" }, { value: "overdue", label: "逾期", count: overdue.length }]} />
      <div className="scroll-hide -mx-4 my-3 flex gap-2 overflow-x-auto px-4">{FILTERS.map((f) => <Chip key={f.value} active={kind === f.value} onClick={() => setKind(f.value)}>{f.label}</Chip>)}</div>
      <div className="space-y-6">
        {late.length > 0 && <section><h2 className="mb-2 text-lg">之前還沒做的</h2><p className="mb-2 text-sm text-ink-soft">放著也沒關係，延期或刪掉都可以。</p><ul className="page divide-y divide-line overflow-hidden">{late.map((t) => <li key={t.id}><TaskRow task={t} showDate /></li>)}</ul></section>}
        {[...groups].map(([d, list]) => <section key={d}><h2 className="mb-2 flex items-baseline gap-2 text-lg">{formatDate(d, today)}<span className="font-sans text-sm font-normal text-ink-soft">{relativeDay(d, today)}</span></h2><AgendaList items={list} day={d} /></section>)}
        {undated.length > 0 && <section><h2 className="mb-2 text-lg">隨時可以做</h2><ul className="page divide-y divide-line overflow-hidden">{undated.map((t) => <li key={t.id}><TaskRow task={t} /></li>)}</ul></section>}
        {empty && <div className="page"><Empty title={EMPTY[scope][0]} body={EMPTY[scope][1]} action={scope !== "overdue" && <Button onClick={() => add({ kind: kind === "any" ? "todo" : kind })}>新增</Button>} /></div>}
        {closed.length > 0 && (
          <details className="group"><summary className="flex min-h-11 items-center text-sage-deep">已完成與已取消（{closed.length}）</summary>
            <ul className="page mt-1 divide-y divide-line overflow-hidden">{closed.slice(0, limit).map((t) => <li key={t.id}><TaskRow task={t} showDate /></li>)}</ul>
            {closed.length > limit && <Button variant="ghost" onClick={() => setLimit(limit + 20)}>再看 20 筆</Button>}
          </details>
        )}
      </div>
    </>
  );
}
