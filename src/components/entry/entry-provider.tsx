"use client";
import { Sparkles } from "lucide-react";
import { type ReactNode, createContext, useContext, useState } from "react";
import { useData, useToday } from "@/lib/hooks";
import { parseQuick } from "@/lib/parse";
import type { CalendarEvent } from "@/lib/types";
import { Button, Segmented, Sheet } from "../ui/kit";
import { EventForm } from "./event-form";
import { type EntryKind, KINDS, type TaskDraft, eventFromParsed, newEvent, newTask, taskFromParsed } from "./model";
import { TaskForm } from "./task-form";

type Editing =
  | { step: "quick"; date: string | null; kind: EntryKind }
  | { step: "task"; draft: TaskDraft; isNew: boolean; parsed?: boolean }
  | { step: "event"; draft: CalendarEvent; isNew: boolean; names?: string[]; occurrence?: string; parsed?: boolean };
interface Api { add: (o?: { date?: string; kind?: EntryKind }) => void; editTask: (id: string) => void; editEvent: (id: string, occurrence?: string) => void }

const Ctx = createContext<Api | null>(null);
export const useEntry = () => useContext(Ctx)!;

export function EntryProvider({ children }: { children: ReactNode }) {
  const data = useData();
  const { today } = useToday();
  const [cur, setCur] = useState<Editing | null>(null);
  const [text, setText] = useState("");
  const close = () => { setCur(null); setText(""); };

  const api: Api = {
    add: (o) => { setText(""); setCur({ step: "quick", date: o?.date ?? null, kind: o?.kind ?? "todo" }); },
    editTask: (id) => {
      const task = data.tasks.find((t) => t.id === id);
      if (task) setCur({ step: "task", isNew: false, draft: { task, items: data.taskItems.filter((i) => i.taskId === id).sort((a, b) => a.sortOrder - b.sortOrder), reservation: data.reservations.find((r) => r.taskId === id) ?? { taskId: id, address: "", phone: "", partySize: null, status: "to_book" } } });
    },
    editEvent: (id, occurrence) => { const e = data.events.find((x) => x.id === id); if (e) setCur({ step: "event", draft: e, isNew: false, occurrence }); },
  };

  function manual(kind: EntryKind, date: string | null) {
    setCur(kind === "event" ? { step: "event", draft: newEvent(date ?? today), isNew: true } : { step: "task", draft: newTask(kind, date ?? (kind === "todo" ? today : null)), isNew: true });
  }
  function parse(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || cur?.step !== "quick") return;
    const p = parseQuick(text.trim(), today, data.people);
    if (!p.startDate && cur.date) { p.startDate = cur.date; p.endDate = cur.date; }
    setCur(p.type === "event" ? { step: "event", draft: eventFromParsed(p, today), isNew: true, names: p.people, parsed: true } : { step: "task", draft: taskFromParsed(p), isNew: true, parsed: true });
  }

  const label = cur && cur.step !== "quick" ? KINDS.find((k) => k.value === (cur.step === "event" ? "event" : cur.draft.task.kind))!.label : "";
  const formKey = cur && cur.step !== "quick" ? (cur.step === "event" ? cur.draft.id : cur.draft.task.id) : "";
  return (
    <Ctx.Provider value={api}>
      {children}
      <Sheet open={!!cur} onClose={close} title={!cur || cur.step === "quick" ? "新增" : `${cur.isNew ? "新增" : "編輯"}${label}`}
        footer={cur && cur.step !== "quick" ? <><Button variant="outline" onClick={close}>取消</Button><Button type="submit" form="entry-form" className="flex-1">{cur.isNew ? `新增${label}` : "儲存"}</Button></> : undefined}>
        {cur?.step === "quick" && (
          <div className="space-y-6 pb-4">
            <form onSubmit={parse} className="space-y-2">
              <label htmlFor="quick" className="block text-sm font-medium">寫一句話就好</label>
              <textarea id="quick" autoFocus className="field min-h-24 !text-[17px]" placeholder="1/24 跟媽媽去台北巧克力展" value={text} onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form!.requestSubmit(); } }} />
              <p className="text-[13px] text-ink-soft">會自動抓出日期、時間、人和地點，下一步可以再改。也可以寫「買牛奶、雞蛋、衛生紙」。</p>
              <Button type="submit" className="w-full" disabled={!text.trim()}><Sparkles size={18} />下一步</Button>
            </form>
            <div>
              <p className="mb-2 text-sm font-medium">或直接填表單</p>
              <div className="grid grid-cols-4 gap-2">{KINDS.map((k) => <Button key={k.value} variant="outline" className="!px-0" onClick={() => manual(k.value, cur.date)}>{k.label}</Button>)}</div>
            </div>
          </div>
        )}
        {cur && cur.step !== "quick" && (
          <>
            {cur.isNew && (
              <div className="mb-4 space-y-3">
                {cur.parsed && <p className="rounded-xl bg-butter-soft px-3 py-2 text-sm">從你寫的句子抓出這些內容，確認一下再新增。</p>}
                <Segmented label="類型" value={cur.step === "event" ? "event" : cur.draft.task.kind} options={KINDS} onChange={(k) => {
                  const p = text.trim() ? parseQuick(text.trim(), today, data.people) : null;
                  if (!p) { manual(k, cur.step === "event" ? cur.draft.startDate : cur.draft.task.dueDate); return; }
                  setCur(k === "event" ? { step: "event", draft: eventFromParsed(p, today), isNew: true, names: p.people, parsed: true } : { step: "task", draft: taskFromParsed({ ...p, type: k }), isNew: true, parsed: true });
                }} />
              </div>
            )}
            {cur.step === "event" ? <EventForm key={formKey} draft={cur.draft} isNew={cur.isNew} names={cur.names} occurrence={cur.occurrence} onDone={close} /> : <TaskForm key={formKey} draft={cur.draft} isNew={cur.isNew} onDone={close} />}
          </>
        )}
      </Sheet>
    </Ctx.Provider>
  );
}
