"use client";
import { useState } from "react";
import { itemType } from "@/lib/catalog";
import { canAfford } from "@/lib/game";
import { useData, useStore, useToday } from "@/lib/hooks";
import { RESIDENTS, activeFavor, isHere } from "@/lib/residents";
import { helpResident } from "@/lib/store/actions";
import { useFeedback } from "../layout/feedback";
import { Art } from "../ui/art";
import { Button } from "../ui/kit";
import { Price } from "./price";

/** 小請求的獎勵只在本機計算；雲端模式的獎勵要由伺服器發，所以那邊先不開放。 */
export function useFavor() {
  const data = useData();
  const { mode } = useStore();
  const { today } = useToday();
  return mode === "demo" ? activeFavor(data, today) : null;
}

/** 小鎮頁的居民名單 */
export function ResidentList({ onOpen }: { onOpen: (id: string) => void }) {
  const data = useData();
  const favor = useFavor();
  return (
    <section>
      <h2 className="mb-2 text-lg">居民</h2>
      <ul className="page scroll-hide flex gap-1 overflow-x-auto px-2 py-3">{RESIDENTS.filter((r) => isHere(data, r)).map((r) => (
        <li key={r.id} className="shrink-0"><button type="button" aria-label={`找${r.name}說話`} onClick={() => onOpen(r.id)} className="relative flex w-24 flex-col items-center rounded-2xl p-2 transition active:scale-95">
          <Art id={r.art} className="h-20 w-full" /><span className="mt-1 text-[13px]">{r.name}</span>
          {favor?.resident.id === r.id && <span className="absolute right-0 top-0 rounded-full bg-butter px-2 py-0.5 text-xs font-semibold shadow-sm">有事想問</span>}
        </button></li>
      ))}</ul>
    </section>
  );
}

/** 居民的對話與小請求，放在居民視窗裡 */
export function ResidentTalk({ id }: { id: string }) {
  const data = useData();
  const favor = useFavor();
  const { attempt } = useFeedback();
  const [n, setN] = useState(0);
  const [thanked, setThanked] = useState(0);
  const r = RESIDENTS.find((x) => x.id === id)!;
  const mine = favor?.resident.id === id ? favor : null;
  const help = () => mine && attempt(() => { helpResident(mine.key); setThanked(mine.coins); });
  return (
    <div>
      <button type="button" aria-label={`聽${r.name}再說一句`} onClick={() => { setN(n + 1); setThanked(0); }} className="flex w-full items-end gap-2 text-left">
        <span key={n} className={`shrink-0 ${n ? "hop" : ""}`}><Art id={r.art} alt={r.name} className="h-36 w-28" /></span>
        <span aria-live="polite" className="speech speech-left mb-8 min-h-14 flex-1 leading-relaxed">{thanked ? r.thanks : r.lines[n % r.lines.length]}</span>
      </button>
      {thanked > 0 && <div role="status" className="mt-3 grid min-h-52 place-content-center justify-items-center rounded-2xl bg-butter-soft px-4 py-3 text-center"><Art id="item-coin" className="size-16" /><p className="mt-1 font-story text-lg font-bold">收到 {thanked} 金幣</p><p className="text-sm text-ink-soft">過一天，也許又有誰會來找你。</p></div>}
      {mine && (
        <div className="mt-3 rounded-2xl bg-butter-soft px-4 py-3">
          <p className="font-medium leading-relaxed">{mine.ask}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm"><Price cost={mine.cost} showOwned /><span className="flex items-center gap-1">謝禮<Art id="item-coin" alt="金幣" className="size-6" />{mine.coins}</span></div>
          <Button className="mt-3 w-full" disabled={!canAfford(data, mine.cost)} onClick={help}>{canAfford(data, mine.cost) ? `分一點給${id === "cat" ? "牠" : "對方"}` : `${Object.keys(mine.cost).map((k) => itemType(k)?.name).join("、")}還不夠，之後再說也行`}</Button>
          <p className="mt-2 text-[13px] text-ink-soft">沒有期限，什麼時候幫都可以。</p>
        </div>
      )}
    </div>
  );
}
