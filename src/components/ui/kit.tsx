"use client";
import { X } from "lucide-react";
import { type ButtonHTMLAttributes, type ReactNode, useEffect, useId, useRef } from "react";
import { Art } from "./art";

const VARIANT = {
  primary: "bg-sage text-ink shadow-[0_2px_0_#8b9d7e] active:translate-y-px active:shadow-none",
  soft: "bg-sage-soft text-ink",
  outline: "border-[1.5px] border-line bg-card text-ink",
  ghost: "text-sage-deep",
  danger: "bg-coral-soft text-coral-deep",
};
export function Button({ variant = "primary", className = "", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANT }) {
  return <button type="button" {...p} className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-[15px] font-medium transition disabled:cursor-not-allowed disabled:opacity-45 ${VARIANT[variant]} ${className}`} />;
}

export function IconButton({ label, className = "", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <button type="button" aria-label={label} title={label} {...p} className={`relative grid size-11 shrink-0 place-items-center rounded-full text-ink-soft transition hover:bg-sage-soft ${className}`} />;
}

/** 手機從底部升起、桌面置中的對話框。原生 dialog 會處理焦點與 Esc。 */
export function Sheet({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (open && d && !d.open) d.showModal();
    if (!open && d?.open) d.close();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);
  if (!open) return null;
  return (
    <dialog
      ref={ref} aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}
      className={`sheet-in fixed inset-x-0 bottom-0 top-auto m-0 mx-auto flex max-h-[92dvh] w-full max-w-none flex-col overflow-hidden rounded-t-[26px] bg-card p-0 text-ink shadow-sheet backdrop:bg-[#514b43]/40 sm:bottom-auto sm:top-[5dvh] sm:max-h-[90dvh] sm:rounded-[24px] ${wide ? "sm:max-w-3xl" : "sm:max-w-lg"}`}
    >
      <header className="flex items-center justify-between gap-2 border-b border-line py-2 pl-5 pr-2">
        <h2 id={id} className="truncate text-lg">{title}</h2>
        <IconButton label="關閉" onClick={onClose}><X size={20} /></IconButton>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
      {footer && <footer className="flex gap-2 border-t border-line px-5 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">{footer}</footer>}
    </dialog>
  );
}

export function Field({ label, hint, error, children, className = "" }: { label: string; hint?: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="mb-1 block text-sm font-medium">{label}</span>
      {children}
      {error ? <span role="alert" className="mt-1 block text-sm text-coral-deep">{error}</span> : hint && <span className="mt-1 block text-[13px] text-ink-soft">{hint}</span>}
    </label>
  );
}

export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-center justify-between gap-4">
      <span><span className="block text-[15px]">{label}</span>{hint && <span className="block text-[13px] text-ink-soft">{hint}</span>}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden className="relative h-7 w-12 shrink-0 rounded-full bg-line transition after:absolute after:left-1 after:top-1 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:bg-sage peer-checked:after:translate-x-5 peer-focus-visible:outline-3 peer-focus-visible:outline-sage-deep" />
    </label>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: readonly { value: T; label: string; count?: number }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="scroll-hide flex gap-1 overflow-x-auto rounded-2xl bg-[#ece6d6] p-1">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}
          className={`min-h-10 flex-1 whitespace-nowrap rounded-xl px-2.5 text-sm transition ${o.value === value ? "bg-card font-semibold shadow-sm" : "text-ink-soft"}`}>
          {o.label}{o.count ? <span className="ml-1 text-xs tabular-nums">{o.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Chip({ active, className = "", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return <button type="button" aria-pressed={active} {...p} className={`min-h-9 shrink-0 whitespace-nowrap rounded-full border-[1.5px] px-3.5 text-sm transition ${active ? "border-sage-deep bg-sage-soft font-medium" : "border-line bg-card text-ink-soft"} ${className}`} />;
}

export function Empty({ title, body, action, art = "ui-empty", small }: { title: string; body?: string; action?: ReactNode; art?: string; small?: boolean }) {
  return (
    <div className="flex flex-col items-center px-4 py-5 text-center">
      <Art id={art} className={small ? "h-24" : "h-40"} />
      <p className="mt-2 font-story text-lg font-bold">{title}</p>
      {body && <p className="mt-1 max-w-xs text-sm text-ink-soft">{body}</p>}
      {action && <div className="mt-3 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

/** companion：站在標題右邊的主角 */
export function PageTitle({ title, children, companion }: { title: string; children?: ReactNode; companion?: ReactNode }) {
  return <div className={`mb-3 flex min-h-11 justify-between gap-3 ${companion ? "items-end" : "items-center"}`}><h1 className="text-[26px]">{title}</h1><div className="flex items-center gap-3">{children}{companion}</div></div>;
}

export function Loading() {
  return (
    <div role="status" aria-label="讀取中" className="mx-auto max-w-5xl space-y-4 motion-safe:animate-pulse">
      <div className="h-40 rounded-[22px] bg-sage-soft" /><div className="h-6 w-40 rounded bg-line" />
      <div className="h-28 rounded-2xl bg-card" /><div className="h-28 rounded-2xl bg-card" />
    </div>
  );
}
