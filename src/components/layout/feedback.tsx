"use client";
import Link from "next/link";
import { type ReactNode, createContext, useCallback, useContext, useRef, useState } from "react";
import { BUILDINGS, itemType } from "@/lib/catalog";
import type { Reward } from "@/lib/game";
import { completeTask, reopenTask } from "@/lib/store/actions";
import { store } from "@/lib/store/store";
import { Art } from "../ui/art";
import { Button, Sheet } from "../ui/kit";

interface Toast { id: number; text: string; reward?: Reward | null; undo?: () => void; error?: boolean; link?: { href: string; label: string } }
interface ConfirmOptions { title: string; body: string; confirm: string; danger?: boolean }
interface Feedback {
  toast: (text: string, o?: Omit<Toast, "id" | "text">) => void;
  /** 執行會寫入資料的動作，失敗時把原因告訴使用者。成功回傳 true。 */
  attempt: (fn: () => void) => boolean;
  confirm: (o: ConfirmOptions) => Promise<boolean>;
  finishTask: (id: string) => Promise<void>;
}
const Ctx = createContext<Feedback | null>(null);
export const useFeedback = () => useContext(Ctx)!;

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [level, setLevel] = useState<number | null>(null);
  const [ask, setAsk] = useState<(ConfirmOptions & { done: (v: boolean) => void }) | null>(null);
  const n = useRef(0);

  const toast = useCallback<Feedback["toast"]>((text, o) => {
    const id = ++n.current;
    setToasts((t) => [...t.slice(-1), { id, text, ...o }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), o?.undo ? 7000 : 4500);
  }, []);
  const attempt = useCallback<Feedback["attempt"]>((fn) => {
    try { fn(); return true; }
    catch (e) { toast((e as Error).message, { error: true }); return false; }
  }, [toast]);
  const confirm = useCallback<Feedback["confirm"]>((o) => new Promise((res) => setAsk({ ...o, done: (v) => { setAsk(null); res(v); } })), []);

  const finishTask = useCallback<Feedback["finishTask"]>(async (id) => {
    const data = store.getState().data!;
    const task = data.tasks.find((t) => t.id === id);
    if (!task) return;
    if (task.status === "done") { if (attempt(() => reopenTask(id))) toast(`「${task.title}」改回未完成`); return; }
    const left = data.taskItems.filter((i) => i.taskId === id && !i.checked).length;
    if (task.kind === "shopping" && left && !(await confirm({ title: "清單還沒買齊", body: `還有 ${left} 項沒勾。現在結束也可以，只是不會有買齊的 +15 EXP。`, confirm: "就到這裡" }))) return;
    attempt(() => {
      const r = completeTask(id);
      toast(r.reward ? `完成「${task.title}」` : r.skipped === "series-today" ? `完成「${task.title}」，這個重複任務今天領過獎勵了` : `完成「${task.title}」，獎勵之前領過了`, { reward: r.reward, undo: () => attempt(r.undo) });
      if (r.levelUps.length) setLevel(r.levelUps.at(-1)!);
    });
  }, [attempt, confirm, toast]);

  const unlocked = BUILDINGS.filter((b) => b.level === level);
  return (
    <Ctx.Provider value={{ toast, attempt, confirm, finishTask }}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-[calc(144px+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md flex-col gap-2 md:bottom-6">
        {toasts.map((t) => (
          <div key={t.id} className={`sheet-in pointer-events-auto flex items-center gap-3 rounded-2xl px-4 py-2.5 shadow-lg ${t.error ? "bg-coral-soft text-coral-deep" : "bg-ink text-[#fffdf8]"}`}>
            <div className="min-w-0 flex-1 text-[15px]">
              {t.text}
              {t.reward && <div className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-butter"><span>+{t.reward.exp} EXP</span><span>+{t.reward.coins} 金幣</span>{Object.entries(t.reward.items).map(([k, v]) => <span key={k}>+{v} {itemType(k)?.name}</span>)}</div>}
            </div>
            {t.link && <Link href={t.link.href} className="grid min-h-10 shrink-0 place-items-center rounded-lg px-2 text-[15px] font-semibold text-butter underline underline-offset-4">{t.link.label}</Link>}
            {t.undo && <button type="button" className="min-h-10 shrink-0 rounded-lg px-2 text-[15px] font-semibold text-butter underline underline-offset-4" onClick={() => { setToasts((x) => x.filter((y) => y.id !== t.id)); t.undo!(); }}>復原</button>}
          </div>
        ))}
      </div>
      <Sheet open={!!ask} onClose={() => ask?.done(false)} title={ask?.title ?? ""} footer={<><Button variant="outline" className="flex-1" onClick={() => ask?.done(false)}>先不要</Button><Button variant={ask?.danger ? "danger" : "primary"} className="flex-1" onClick={() => ask?.done(true)}>{ask?.confirm}</Button></>}>
        <p className="leading-relaxed">{ask?.body}</p>
      </Sheet>
      <Sheet open={level !== null} onClose={() => setLevel(null)} title={`小鎮升到 Lv.${level}`} footer={<><Button variant="outline" className="flex-1" onClick={() => setLevel(null)}>繼續今天的事</Button><Link href="/town" onClick={() => setLevel(null)} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-sage font-medium">去小鎮看看</Link></>}>
        <Art id="ui-level-up" className="mx-auto h-44" />
        <p className="mt-3 text-center leading-relaxed">收到一包種子。{unlocked.length ? `${unlocked.map((b) => b.name).join("、")}可以開始蓋了。` : ""}</p>
      </Sheet>
    </Ctx.Provider>
  );
}
