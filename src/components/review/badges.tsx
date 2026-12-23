"use client";
import { useState } from "react";
import { ACHIEVEMENTS, achievementCounts } from "@/lib/achievements";
import { formatDate, zonedParts } from "@/lib/date";
import { useData, useNow, useToday } from "@/lib/hooks";
import { Art } from "../ui/art";
import { Sheet } from "../ui/kit";

/** 壓花書籤一樣的圓形徽章，圖案直接用你的素材，換上正式圖會一起更新。 */
function Badge({ art, on, className }: { art: string; on: boolean; className: string }) {
  return <span className={`grid place-items-center rounded-full border-2 ${on ? "border-wood bg-butter-soft shadow-[inset_0_0_0_4px_#fffdf8,0_3px_8px_-4px_rgb(110_90_60/0.6)]" : "border-dashed border-line bg-[#f1ecdf]"} ${className}`}><Art id={art} className={`h-[62%] w-[62%] ${on ? "" : "opacity-35 grayscale"}`} /></span>;
}

export function Badges() {
  const data = useData();
  const now = useNow();
  const { today } = useToday();
  const [open, setOpen] = useState<string | null>(null);
  const counts = achievementCounts(data, now);
  const got = new Map(data.achievements.map((a) => [a.achievementId, zonedParts(new Date(a.unlockedAt), data.profile.timezone).date]));
  const cur = ACHIEVEMENTS.find((a) => a.id === open);
  const progress = (id: string, target: number) => Math.min(target, Math.max(0, counts[id] ?? 0));
  return (
    <>
      <p className="mb-4 text-[15px] text-ink-soft">收集了 {got.size} / {ACHIEVEMENTS.length} 個徽章。沒有期限，也不會因為休息而歸零。</p>
      <ul className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 lg:grid-cols-5">{ACHIEVEMENTS.map((a) => (
        <li key={a.id}><button type="button" onClick={() => setOpen(a.id)} className="flex w-full flex-col items-center gap-1.5 text-center">
          <Badge art={a.art} on={got.has(a.id)} className="aspect-square w-full max-w-[104px]" />
          <span className={`text-sm leading-tight ${got.has(a.id) ? "font-semibold" : "text-ink-soft"}`}>{a.name}</span>
          {!got.has(a.id) && a.target > 1 && <span className="text-xs tabular-nums text-ink-soft">{progress(a.id, a.target)} / {a.target}</span>}
        </button></li>
      ))}</ul>
      <Sheet open={!!cur} onClose={() => setOpen(null)} title={cur?.name ?? ""}>
        {cur && <div className="flex flex-col items-center pb-4 text-center"><Badge art={cur.art} on={got.has(cur.id)} className="size-44" /><p className="mt-4 text-lg">{cur.description}</p><p className="mt-1 text-sm text-ink-soft">{got.has(cur.id) ? `${formatDate(got.get(cur.id)!, today)}得到` : cur.target > 1 ? `目前 ${progress(cur.id, cur.target)} / ${cur.target}` : "還沒得到，想到再說。"}</p></div>}
      </Sheet>
    </>
  );
}
