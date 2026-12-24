"use client";
import { useEffect, useState } from "react";
import { useRest } from "@/lib/rest";
import { useFeedback } from "../layout/feedback";
import { Button } from "../ui/kit";

const CHOICES = [[5, "喝口水"], [15, "喝杯茶"], [25, "吃塊蛋糕"]] as const;

/** 咖啡廳裡的休息區 */
export function RestCorner() {
  const { end, start, stop } = useRest();
  const [sat, setSat] = useState(!!end);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (!end) return; const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, [end]);
  const left = end ? Math.max(0, Math.ceil((end - now) / 1000)) : 0;
  if (end) return (
    <div className="mt-4 rounded-2xl bg-butter-soft px-4 py-4 text-center">
      <p className="text-sm text-ink-soft">慢慢坐，App 開著的話，時間到會叫你</p>
      <p role="timer" aria-label="剩下的休息時間" className="font-story text-5xl font-bold tabular-nums">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</p>
      <Button variant="ghost" onClick={() => { setSat(false); stop(); }}>休息夠了</Button>
    </div>
  );
  return (
    <div className="mt-4">
      {sat && <p role="status" className="mb-3 rounded-2xl bg-butter-soft px-4 py-3 text-center font-story font-bold">休息時間到了，慢慢站起來就好。</p>}
      <p className="mb-2 text-center text-sm text-ink-soft">想坐多久？</p>
      <div className="grid grid-cols-3 gap-2">{CHOICES.map(([m, label]) => <button key={m} type="button" onClick={() => { setNow(Date.now()); setSat(true); start(m); }} className="rounded-2xl border-[1.5px] border-line py-3 text-center transition hover:bg-butter-soft"><span className="block font-story text-xl font-bold tabular-nums">{m} 分鐘</span><span className="block text-sm text-ink-soft">{label}</span></button>)}</div>
    </div>
  );
}

/** 不管在哪一頁，時間到就提醒。App 關著時錯過的不補跳。 */
export function RestWatcher() {
  const { end, stop } = useRest();
  const { toast } = useFeedback();
  useEffect(() => {
    if (!end) return;
    const check = () => {
      const late = Date.now() - end;
      if (late < 0) return;
      stop();
      if (late > 120_000) return;
      toast("休息時間到了，慢慢站起來就好。");
      if ("Notification" in window && Notification.permission === "granted")
        void navigator.serviceWorker?.getRegistration().then((r) => r?.showNotification("休息時間到了", { body: "咖啡還溫溫的，慢慢站起來就好。", icon: "/icons/icon-192.png", tag: "rest" }));
    };
    check();
    const t = setInterval(check, 1000);
    return () => clearInterval(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [end]);
  return null;
}
