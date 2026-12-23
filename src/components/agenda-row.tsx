"use client";
import { Check, ChevronDown, Clock3, MapPin, Phone, Repeat2, UsersRound } from "lucide-react";
import { useState } from "react";
import { type AgendaItem, timeLabel } from "@/lib/agenda";
import { addDays, formatDate, relativeDay, startOfWeek, weekday } from "@/lib/date";
import { useData, useToday } from "@/lib/hooks";
import { postponeTask, saveItem } from "@/lib/store/actions";
import type { Task } from "@/lib/types";
import { useEntry } from "./entry/entry-provider";
import { useFeedback } from "./layout/feedback";
import { Button, Field, Sheet } from "./ui/kit";

export const KIND_STYLE = {
  event: { label: "行程", bar: "bg-sage", soft: "bg-sage-soft" },
  todo: { label: "待辦", bar: "bg-butter", soft: "bg-butter-soft" },
  shopping: { label: "採買", bar: "bg-coral", soft: "bg-coral-soft" },
  reservation: { label: "預約", bar: "bg-haze", soft: "bg-haze-soft" },
} as const;
const RES = { to_book: "待預約", booked: "已預約", cancelled: "已取消", completed: "已完成" };

export function EventRow({ item, day, showDate }: { item: AgendaItem; day?: string; showDate?: boolean }) {
  const { people } = useData();
  const { today } = useToday();
  const { editEvent } = useEntry();
  const who = people.filter((p) => item.personIds.includes(p.id)).map((p) => p.nickname || p.name).join("、");
  const range = item.start === item.end ? formatDate(item.start, today) : `${formatDate(item.start, today)}到 ${formatDate(item.end, item.start)}`;
  return (
    <button type="button" onClick={() => editEvent(item.id, item.start)} className="flex w-full gap-3 px-4 py-3 text-left transition hover:bg-sage-soft/40">
      <span aria-hidden className="w-1.5 shrink-0 rounded-full bg-sage" />
      <span className="min-w-0 flex-1">
        <span className="block break-words font-medium">{item.title}</span>
        <span className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-ink-soft">
          <span>{showDate ? `${range}${item.time ? ` ${timeLabel({ ...item, end: item.start })}` : ""}` : timeLabel(item, day)}</span>
          {item.location && <span className="flex items-center gap-1"><MapPin size={14} />{item.location}</span>}
          {who && <span className="flex items-center gap-1"><UsersRound size={14} />{who}</span>}
        </span>
      </span>
      {showDate && <span className="shrink-0 text-sm text-sage-deep">{item.start <= today && item.end >= today ? "進行中" : relativeDay(item.start, today)}</span>}
    </button>
  );
}

export function TaskRow({ task, showDate }: { task: Task; showDate?: boolean }) {
  const data = useData();
  const { today } = useToday();
  const { finishTask, attempt } = useFeedback();
  const { editTask } = useEntry();
  const [open, setOpen] = useState(false);
  const [postponing, setPostponing] = useState(false);
  const done = task.status === "done";
  const items = data.taskItems.filter((i) => i.taskId === task.id).sort((a, b) => a.sortOrder - b.sortOrder);
  const checked = items.filter((i) => i.checked).length;
  const res = data.reservations.find((r) => r.taskId === task.id);
  const cancelled = task.status === "cancelled";
  return (
    <div>
      <div className="flex items-start gap-1 py-1.5 pl-2 pr-2">
        <button type="button" role="checkbox" aria-checked={done} aria-label={`完成「${task.title}」`} disabled={cancelled} onClick={() => finishTask(task.id)} className="grid size-11 shrink-0 place-items-center">
          <span className={`grid size-[26px] place-items-center rounded-full border-2 transition ${done ? "bloom-in border-sage-deep bg-sage-deep text-white" : cancelled ? "border-line" : "border-sage-deep/60 bg-white hover:bg-sage-soft"}`}>{done && <Check size={16} strokeWidth={3} />}</span>
        </button>
        <button type="button" onClick={() => editTask(task.id)} className="min-h-11 min-w-0 flex-1 self-center py-1 text-left">
          <span className={`block break-words ${done || cancelled ? "text-ink-soft line-through decoration-sage" : "font-medium"}`}>{task.title}</span>
          <span className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-sm text-ink-soft">
            {task.kind !== "todo" && <span className={`rounded px-1.5 text-xs leading-5 text-ink ${KIND_STYLE[task.kind].soft}`}>{KIND_STYLE[task.kind].label}</span>}
            {task.priority === "high" && !done && <span className="text-coral-deep">優先</span>}
            {showDate && task.dueDate && <span>{formatDate(task.dueDate, today)}</span>}
            {task.dueTime && <span className="flex items-center gap-1"><Clock3 size={13} />{task.dueTime}</span>}
            {res && <span>{RES[res.status]}{res.partySize ? `，${res.partySize} 人` : ""}</span>}
            {task.repeat !== "none" && <Repeat2 size={14} aria-label="重複" />}
            {!showDate && !task.dueTime && !res && task.kind === "todo" && <span>{task.category}</span>}
          </span>
        </button>
        {res?.phone && !done && !cancelled && <a href={`tel:${res.phone.replace(/[^\d+]/g, "")}`} aria-label={`打電話到${task.title}`} className="grid size-11 place-items-center text-sage-deep"><Phone size={18} /></a>}
        {task.kind === "shopping" && <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm tabular-nums text-sage-deep">{checked}/{items.length}<ChevronDown size={16} className={`transition ${open ? "rotate-180" : ""}`} /></button>}
        {!done && !cancelled && task.kind !== "shopping" && <button type="button" onClick={() => setPostponing(true)} className="min-h-11 rounded-lg px-2 text-sm text-sage-deep">延期</button>}
      </div>
      {open && (
        <div className="pb-3 pl-[52px] pr-3">
          {items.length === 0 && <p className="text-sm text-ink-soft">清單還是空的，點名稱加東西。</p>}
          <ul>{items.map((i) => (
            <li key={i.id}><label className="flex min-h-11 items-center gap-3 border-b border-dashed border-line">
              <input type="checkbox" className="size-5 accent-[#5f7353]" checked={i.checked} disabled={done} onChange={() => attempt(() => saveItem({ ...i, checked: !i.checked }))} />
              <span className={`min-w-0 flex-1 break-words ${i.checked ? "text-ink-soft line-through" : ""}`}>{i.name}{i.note && <span className="block text-[13px] text-ink-soft">{i.note}</span>}</span><span className="text-sm text-ink-soft">{i.quantity}</span>
            </label></li>
          ))}</ul>
          {!done && items.length > 0 && <div className="mt-2 flex gap-2"><Button variant={checked === items.length ? "primary" : "soft"} className="flex-1" onClick={() => finishTask(task.id)}>{checked === items.length ? "全部買齊，領取獎勵" : "結束這張清單"}</Button><Button variant="ghost" onClick={() => setPostponing(true)}>延期</Button></div>}
        </div>
      )}
      <PostponeSheet task={task} open={postponing} onClose={() => setPostponing(false)} />
    </div>
  );
}

function PostponeSheet({ task, open, onClose }: { task: Task; open: boolean; onClose: () => void }) {
  const { today } = useToday();
  const { toast, attempt } = useFeedback();
  const [date, setDate] = useState("");
  const saturday = weekday(today) === 6 ? addDays(today, 7) : addDays(startOfWeek(today), 6);
  const options: [string, string][] = [["明天", addDays(today, 1)], ["週六", saturday], ["下週一", addDays(startOfWeek(today), weekday(today) === 0 ? 1 : 8)]];
  const go = (d: string) => attempt(() => { const undo = postponeTask(task.id, d); onClose(); toast(`延到 ${formatDate(d, today)}`, { undo: () => attempt(undo) }); });
  return (
    <Sheet open={open} onClose={onClose} title="延到哪一天">
      <p className="mb-3 text-sm text-ink-soft">延期不會扣任何東西，照自己的步調就好。</p>
      <div className="grid gap-2">{options.map(([l, d]) => <Button key={l} variant="outline" className="!justify-between" onClick={() => go(d)}>{l}<span className="text-ink-soft">{formatDate(d, today)}</span></Button>)}</div>
      <div className="mt-4 flex items-end gap-2 pb-3"><Field label="自己選日期" className="flex-1"><input type="date" min={today} className="field" value={date} onChange={(e) => setDate(e.target.value)} /></Field><Button disabled={!date} onClick={() => go(date)}>延期</Button></div>
    </Sheet>
  );
}

/** 待辦與行程混排的清單 */
export function AgendaList({ items, day, showDate }: { items: AgendaItem[]; day?: string; showDate?: boolean }) {
  const { tasks } = useData();
  const { editTask } = useEntry();
  return (
    <ul className="page divide-y divide-line overflow-hidden">
      {items.map((i) => {
        const task = i.source === "task" ? tasks.find((t) => t.id === i.id) : undefined;
        return (
          <li key={i.key}>
            {i.source === "event" ? <EventRow item={i} day={day} showDate={showDate} />
              : i.projected ? <button type="button" onClick={() => editTask(i.id)} className="flex min-h-14 w-full items-center gap-3 px-4 text-left text-ink-soft"><Repeat2 size={18} /><span className="min-w-0 flex-1">{i.title}<span className="block text-[13px]">完成前一次後就會出現</span></span></button>
              : task && <TaskRow task={task} showDate={showDate} />}
          </li>
        );
      })}
    </ul>
  );
}
