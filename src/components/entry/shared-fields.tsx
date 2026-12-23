"use client";
import { REMINDERS, REPEATS } from "@/lib/catalog";
import type { Repeat } from "@/lib/types";
import { Field } from "../ui/kit";

interface Common { remindMinutes: number | null; repeat: Repeat; repeatUntil: string | null; note: string }

export function ReminderRepeatFields<T extends Common>({ value, onChange, disabled, untilError }: { value: T; onChange: (p: Partial<Common>) => void; disabled?: boolean; untilError?: string }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Field label="提醒" hint={disabled ? "先選日期" : undefined}>
          <select className="field" disabled={disabled} value={value.remindMinutes ?? ""} onChange={(e) => onChange({ remindMinutes: e.target.value === "" ? null : Number(e.target.value) })}>
            {REMINDERS.map((r) => <option key={r.label} value={r.value ?? ""}>{r.label}</option>)}
          </select>
        </Field>
        <Field label="重複">
          <select className="field" disabled={disabled} value={value.repeat} onChange={(e) => onChange({ repeat: e.target.value as Repeat, ...(e.target.value === "none" ? { repeatUntil: null } : {}) })}>
            {REPEATS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </Field>
      </div>
      {value.repeat !== "none" && <Field label="重複到（可不填）" error={untilError}><input type="date" className="field" value={value.repeatUntil ?? ""} onChange={(e) => onChange({ repeatUntil: e.target.value || null })} /></Field>}
      <Field label="備註"><textarea className="field min-h-20" maxLength={2000} value={value.note} onChange={(e) => onChange({ note: e.target.value })} /></Field>
    </>
  );
}
