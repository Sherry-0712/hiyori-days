"use client";
import { CalendarPlus, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { EVENT_CATEGORIES } from "@/lib/catalog";
import { diffDays, formatDate, addDays } from "@/lib/date";
import { useData } from "@/lib/hooks";
import { toIcs } from "@/lib/ics";
import { newId } from "@/lib/id";
import { deleteEvent, saveEvent, skipOccurrence } from "@/lib/store/actions";
import type { CalendarEvent, Person } from "@/lib/types";
import { useFeedback } from "../layout/feedback";
import { Button, Chip, Field, Toggle } from "../ui/kit";
import { ReminderRepeatFields } from "./shared-fields";

const makePerson = (name: string): Person => ({ id: newId(), name, nickname: "", note: "", avatar: null, createdAt: new Date().toISOString() });

export function EventForm({ draft, isNew, names = [], occurrence, onDone }: { draft: CalendarEvent; isNew: boolean; names?: string[]; occurrence?: string; onDone: () => void }) {
  const { people } = useData();
  const { toast, attempt } = useFeedback();
  // 解析出來的名字：認得的直接選取，不認得的先列為新人物，存檔時才建立
  const find = (n: string) => people.find((p) => p.name === n || (p.nickname && p.nickname === n));
  const [added, setAdded] = useState<Person[]>(() => names.filter((n) => !find(n)).map(makePerson));
  const [ev, setEv] = useState<CalendarEvent>(() => ({ ...draft, personIds: [...draft.personIds, ...names.flatMap((n) => find(n)?.id ?? []), ...added.map((p) => p.id)] }));
  const [name, setName] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (p: Partial<CalendarEvent>) => setEv((e) => ({ ...e, ...p }));
  const toggle = (id: string) => set({ personIds: ev.personIds.includes(id) ? ev.personIds.filter((x) => x !== id) : [...ev.personIds, id] });

  function addPerson() {
    const n = name.trim();
    if (!n) return;
    const known = find(n) ?? added.find((p) => p.name === n);
    if (known) { if (!ev.personIds.includes(known.id)) toggle(known.id); }
    else { const p = makePerson(n); setAdded((a) => [...a, p]); set({ personIds: [...ev.personIds, p.id] }); }
    setName("");
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (!ev.title.trim()) err.title = "請填活動名稱";
    if (!ev.startDate) err.start = "請選日期";
    if (ev.endDate < ev.startDate) err.end = "結束日要在開始日之後";
    if (!ev.allDay && !ev.startTime) err.startTime = "請填開始時間，或改成全天";
    if (!ev.allDay && ev.startDate === ev.endDate && ev.startTime && ev.endTime && ev.endTime < ev.startTime) err.endTime = "結束時間早於開始。跨過午夜的話，請把結束日改成隔天";
    if (ev.repeatUntil && ev.repeatUntil < ev.startDate) err.until = "要在開始日期之後";
    setErrors(err);
    if (Object.keys(err).length) return;
    const ok = attempt(() => saveEvent({ ...ev, title: ev.title.trim(), startTime: ev.allDay ? null : ev.startTime, endTime: ev.allDay ? null : ev.endTime }, added.filter((p) => ev.personIds.includes(p.id))));
    if (ok) { onDone(); toast(isNew ? `已加到月曆：${formatDate(ev.startDate)}` : "已儲存"); }
  }

  function exportIcs() {
    const names = [...people, ...added].filter((p) => ev.personIds.includes(p.id)).map((p) => p.nickname || p.name);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([toIcs(ev, names)], { type: "text/calendar;charset=utf-8" }));
    a.download = `${ev.title.replace(/[\\/:*?"<>|]/g, "") || "行程"}.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  }

  return (
    <form id="entry-form" noValidate onSubmit={submit} className="space-y-4">
      <Field label="活動名稱" error={errors.title}><input className="field" autoFocus={isNew && !ev.title} maxLength={120} placeholder="例如：和朋友吃晚餐" value={ev.title} onChange={(e) => set({ title: e.target.value })} /></Field>
      <Toggle label="全天" checked={ev.allDay} onChange={(allDay) => set({ allDay })} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="開始日期" error={errors.start}><input type="date" className="field" value={ev.startDate} onChange={(e) => { const v = e.target.value; if (!v) { set({ startDate: "" }); return; } set({ startDate: v, endDate: ev.startDate ? addDays(v, Math.max(0, diffDays(ev.startDate, ev.endDate))) : v }); }} /></Field>
        <Field label="結束日期" error={errors.end}><input type="date" className="field" min={ev.startDate} value={ev.endDate} onChange={(e) => set({ endDate: e.target.value || ev.startDate })} /></Field>
        {!ev.allDay && <>
          <Field label="開始時間" error={errors.startTime}><input type="time" className="field" value={ev.startTime ?? ""} onChange={(e) => set({ startTime: e.target.value || null })} /></Field>
          <Field label="結束時間" error={errors.endTime}><input type="time" className="field" value={ev.endTime ?? ""} onChange={(e) => set({ endTime: e.target.value || null })} /></Field>
        </>}
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">同行者</legend>
        <div className="flex flex-wrap gap-2">
          {[...people, ...added].map((p) => <Chip key={p.id} active={ev.personIds.includes(p.id)} onClick={() => toggle(p.id)}>{p.nickname || p.name}{added.includes(p) && "（新）"}</Chip>)}
        </div>
        <div className="mt-2 flex gap-2">
          <input aria-label="新增同行者" className="field" maxLength={40} placeholder="輸入名字加入" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); addPerson(); } }} />
          <Button variant="soft" onClick={addPerson} disabled={!name.trim()}><Plus size={18} />加入</Button>
        </div>
      </fieldset>
      <div className="grid grid-cols-[1fr_7rem] gap-3">
        <Field label="地點"><input className="field" maxLength={200} value={ev.location} onChange={(e) => set({ location: e.target.value })} /></Field>
        <Field label="分類"><select className="field" value={ev.category} onChange={(e) => set({ category: e.target.value })}>{[...new Set([...EVENT_CATEGORIES, ev.category])].map((c) => <option key={c}>{c}</option>)}</select></Field>
      </div>
      <Field label="要帶的東西"><input className="field" maxLength={500} placeholder="例如：票券、雨傘" value={ev.bringItems} onChange={(e) => set({ bringItems: e.target.value })} /></Field>
      <ReminderRepeatFields value={ev} onChange={set} untilError={errors.until} />
      {!isNew && (
        <div className="space-y-2 border-t border-line pt-4">
          <Button variant="outline" className="w-full" onClick={exportIcs}><CalendarPlus size={18} />加到手機行事曆</Button>
          {draft.repeat !== "none" && occurrence && <Button variant="danger" className="w-full" onClick={() => attempt(() => { const undo = skipOccurrence(ev.id, occurrence); onDone(); toast(`跳過 ${formatDate(occurrence)} 這次`, { undo: () => attempt(undo) }); })}>只刪除 {formatDate(occurrence)} 這次</Button>}
          <Button variant="danger" className="w-full" onClick={() => attempt(() => { const undo = deleteEvent(ev.id); onDone(); toast(`刪除了「${draft.title}」`, { undo: () => attempt(undo) }); })}><Trash2 size={18} />{draft.repeat !== "none" ? "刪除整個系列" : "刪除"}</Button>
          {draft.repeat !== "none" && <p className="text-center text-[13px] text-ink-soft">修改內容會套用到整個系列。</p>}
        </div>
      )}
    </form>
  );
}
