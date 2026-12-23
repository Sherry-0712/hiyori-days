"use client";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { BONUS_EXP, DIFFICULTY, TASK_CATEGORIES } from "@/lib/catalog";
import { deleteTask, saveTask } from "@/lib/store/actions";
import type { Difficulty, Priority, ReservationStatus } from "@/lib/types";
import { useFeedback } from "../layout/feedback";
import { Button, Field, IconButton, Toggle } from "../ui/kit";
import { type TaskDraft, newItem } from "./model";
import { ReminderRepeatFields } from "./shared-fields";

const NAME = { todo: "任務名稱", shopping: "清單名稱", reservation: "店家名稱" };
const HINT = { todo: "例如：寄包裹", shopping: "例如：週末採買", reservation: "例如：巷口的壽司店" };
const RES_STATUS: [ReservationStatus, string][] = [["to_book", "待預約"], ["booked", "已預約"], ["cancelled", "已取消"], ["completed", "已完成"]];

export function TaskForm({ draft, isNew, onDone }: { draft: TaskDraft; isNew: boolean; onDone: () => void }) {
  const { toast, attempt, finishTask } = useFeedback();
  const [task, setTask] = useState(draft.task);
  const [items, setItems] = useState(draft.items.length || draft.task.kind !== "shopping" ? draft.items : [newItem(draft.task.id, 0)]);
  const [res, setRes] = useState(draft.reservation);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (p: Partial<typeof task>) => setTask((t) => ({ ...t, ...p }));
  const kind = task.kind;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (!task.title.trim()) err.title = `請填${NAME[kind]}`;
    if (task.repeat !== "none" && !task.dueDate) err.date = "重複任務需要一個開始日期";
    if (task.repeatUntil && task.dueDate && task.repeatUntil < task.dueDate) err.until = "要在任務日期之後";
    if (kind === "reservation" && res.status !== "to_book" && !task.dueDate) err.date = "請填預約日期";
    setErrors(err);
    if (Object.keys(err).length) return;
    const complete = kind === "reservation" && res.status === "completed" && task.status !== "done";
    const status = kind !== "reservation" ? task.status : res.status === "cancelled" ? "cancelled" : res.status === "completed" && !complete ? "done" : "open";
    const ok = attempt(() => saveTask(
      { ...task, title: task.title.trim(), status, completedAt: status === "done" ? task.completedAt : null, dueTime: task.dueDate ? task.dueTime : null, remindMinutes: task.dueDate ? task.remindMinutes : null },
      items.filter((i) => i.name.trim()).map((i, n) => ({ ...i, name: i.name.trim(), quantity: i.quantity.trim() || "1", sortOrder: n })),
      kind === "reservation" ? { ...res, status: complete ? "booked" : res.status } : null,
    ));
    if (!ok) return;
    onDone();
    if (complete) await finishTask(task.id); else toast(isNew ? "已新增" : "已儲存");
  }

  return (
    <form id="entry-form" noValidate onSubmit={submit} className="space-y-4">
      <Field label={NAME[kind]} error={errors.title}><input className="field" autoFocus={isNew && !task.title} maxLength={120} placeholder={HINT[kind]} value={task.title} onChange={(e) => set({ title: e.target.value })} /></Field>

      {kind === "shopping" && (
        <fieldset>
          <legend className="mb-1 text-sm font-medium">要買的東西</legend>
          <ul className="space-y-2">
            {items.map((it, n) => {
              const edit = (p: Partial<typeof it>) => setItems((l) => l.map((x) => (x.id === it.id ? { ...x, ...p } : x)));
              return (
                <li key={it.id} className="grid grid-cols-[1fr_4.5rem_2.75rem] gap-2">
                  <input aria-label={`第 ${n + 1} 項名稱`} className="field" maxLength={120} placeholder="牛奶" autoFocus={n > 0 && !it.name} value={it.name} onChange={(e) => edit({ name: e.target.value })}
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); if (it.name.trim()) setItems((l) => [...l, newItem(task.id, l.length)]); } }} />
                  <input aria-label={`第 ${n + 1} 項數量`} className="field text-center" maxLength={20} value={it.quantity} onChange={(e) => edit({ quantity: e.target.value })} />
                  <IconButton label={`刪除第 ${n + 1} 項`} onClick={() => setItems((l) => l.filter((x) => x.id !== it.id))}><Trash2 size={18} /></IconButton>
                  <input aria-label={`第 ${n + 1} 項備註`} className="field col-span-2 min-h-9 py-1 !text-sm" maxLength={500} placeholder="備註（可不填）" value={it.note} onChange={(e) => edit({ note: e.target.value })} />
                </li>
              );
            })}
          </ul>
          <Button variant="ghost" className="mt-1 px-1" onClick={() => setItems((l) => [...l, newItem(task.id, l.length)])}><Plus size={18} />再加一項</Button>
        </fieldset>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label={kind === "reservation" ? "預約日期" : "日期"} error={errors.date} hint={task.dueDate ? undefined : "不選就是隨時"}><input type="date" className="field" value={task.dueDate ?? ""} onChange={(e) => set({ dueDate: e.target.value || null })} /></Field>
        <Field label={kind === "reservation" ? "預約時間" : "時間"}><input type="time" className="field" disabled={!task.dueDate} value={task.dueTime ?? ""} onChange={(e) => set({ dueTime: e.target.value || null })} /></Field>
      </div>

      {kind === "reservation" && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Field label="預約狀態"><select className="field" value={res.status} onChange={(e) => setRes({ ...res, status: e.target.value as ReservationStatus })}>{RES_STATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
            <Field label="人數"><input type="number" inputMode="numeric" min={1} max={999} className="field" value={res.partySize ?? ""} onChange={(e) => setRes({ ...res, partySize: e.target.value ? Math.min(999, Math.max(1, Math.round(Number(e.target.value)))) : null })} /></Field>
          </div>
          <Field label="電話"><input type="tel" className="field" maxLength={40} value={res.phone} onChange={(e) => setRes({ ...res, phone: e.target.value })} /></Field>
          <Field label="地址"><input className="field" maxLength={200} value={res.address} onChange={(e) => setRes({ ...res, address: e.target.value })} /></Field>
        </>
      )}

      <fieldset>
        <legend className="mb-1 text-sm font-medium">難度</legend>
        <div className="grid grid-cols-4 gap-2">
          {(Object.keys(DIFFICULTY) as Difficulty[]).map((d) => (
            <label key={d} className={`flex min-h-14 flex-col items-center justify-center rounded-xl border-[1.5px] text-sm has-focus-visible:outline-3 has-focus-visible:outline-sage-deep ${task.difficulty === d ? "border-sage-deep bg-sage-soft font-semibold" : "border-line"}`}>
              <input type="radio" name="difficulty" className="sr-only" checked={task.difficulty === d} onChange={() => set({ difficulty: d })} />{DIFFICULTY[d].label}<span className="text-xs font-normal text-ink-soft">+{DIFFICULTY[d].exp} EXP</span>
            </label>
          ))}
        </div>
      </fieldset>
      {task.difficulty === "important" && <Toggle label="完成時多給一份獎勵" hint={`再加 ${BONUS_EXP} EXP，留給真的很重要的事`} checked={task.bonus} onChange={(bonus) => set({ bonus })} />}

      <div className="grid grid-cols-2 gap-3">
        <Field label="分類"><select className="field" value={task.category} onChange={(e) => set({ category: e.target.value })}>{[...new Set([...TASK_CATEGORIES, task.category])].map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="優先級"><select className="field" value={task.priority} onChange={(e) => set({ priority: e.target.value as Priority })}><option value="high">高</option><option value="medium">中</option><option value="low">低</option></select></Field>
      </div>
      <ReminderRepeatFields value={task} onChange={set} disabled={!task.dueDate} untilError={errors.until} />
      {!isNew && <Button variant="danger" className="w-full" onClick={() => attempt(() => { const undo = deleteTask(task.id); onDone(); toast(`刪除了「${draft.task.title}」`, { undo: () => attempt(undo) }); })}><Trash2 size={18} />刪除</Button>}
    </form>
  );
}
