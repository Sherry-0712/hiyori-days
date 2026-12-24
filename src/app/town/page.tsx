"use client";
import { Companion } from "@/components/companion";
import { Flower2, Store } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useFeedback } from "@/components/layout/feedback";
import { ResidentList } from "@/components/town/residents";
import { TownScene } from "@/components/town/scene";
import { type Panel, TownSheets } from "@/components/town/sheets";
import { Art } from "@/components/ui/art";
import { Button, Loading } from "@/components/ui/kit";
import { BUILDINGS, expToNext, itemType } from "@/lib/catalog";
import { townGrowth } from "@/lib/game";
import { useData, useToday } from "@/lib/hooks";
import { reviewStats } from "@/lib/stats";
import { placeItem } from "@/lib/store/actions";

export default function TownPage() { return <Suspense fallback={<Loading />}><Town /></Suspense>; }

function Town() {
  const data = useData();
  const { today } = useToday();
  const router = useRouter();
  const { attempt, toast } = useFeedback();
  const [panel, setPanel] = useState<Panel>(null);
  const placeId = useSearchParams().get("place");
  const placing = placeId && (data.inventory[placeId] ?? 0) > 0 && itemType(placeId)?.category !== "material" ? itemType(placeId)! : null;
  const { level, exp, coins } = data.stats;
  const need = expToNext(level);
  const growth = townGrowth(data);
  const stop = () => router.replace("/town", { scroll: false });

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,560px)_1fr]">
      <h1 className="sr-only">小鎮</h1>
      <div className="-mx-4 md:mx-0">
        <div className="relative isolate overflow-hidden md:rounded-[26px_18px_28px_20px] md:shadow-page">
          <TownScene onBuilding={(id) => setPanel({ type: "building", id })} onDecoration={(id) => setPanel({ type: "decoration", id })} placing={placing?.id} onSlot={(s) => placing && attempt(() => { placeItem(placing.id, s); stop(); toast(`${placing.name}擺好了`); })} />
          <div className="absolute inset-x-3 top-3 z-[210] flex items-center gap-3 rounded-2xl bg-card/92 px-3 py-2 shadow">
            <span className="font-story text-xl font-bold">Lv.{level}</span>
            <div className="min-w-0 flex-1"><div role="progressbar" aria-label="經驗值" aria-valuenow={exp} aria-valuemax={need} className="h-2.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-sage transition-[width] duration-500" style={{ width: `${(exp / need) * 100}%` }} /></div><p className="mt-0.5 text-xs tabular-nums text-ink-soft">{exp} / {need} EXP</p></div>
            <span className="flex items-center gap-1 font-semibold tabular-nums"><Art id="item-coin" alt="金幣" className="size-7" />{coins}</span>
          </div>
          {!placing && <Companion page="town" align="center" size="h-auto w-full" className="absolute left-[46%] top-[64%] z-[205] w-[10.5%] -translate-x-1/2 -translate-y-full" />}
          {placing && <div className="absolute inset-x-3 bottom-3 z-[210] flex items-center gap-3 rounded-2xl bg-card px-3 py-2 shadow"><Art id={placing.art} className="size-11" /><p className="flex-1 text-sm">點一個位置，把{placing.name}放下來</p><Button variant="outline" onClick={stop}>取消</Button></div>}
        </div>
      </div>
      <div className="min-w-0 space-y-5">
        <div className="grid grid-cols-2 gap-3"><Button onClick={() => setPanel({ type: "shop" })}><Store size={19} />商店</Button><Button variant="soft" onClick={() => setPanel({ type: "farm" })}><Flower2 size={19} />花圃</Button></div>
        <section className="page px-4 py-3">
          <div className="flex items-baseline justify-between"><h2 className="text-lg">小鎮成長</h2><span className="font-story text-2xl font-bold tabular-nums">{growth}%</span></div>
          <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-butter transition-[width] duration-500" style={{ width: `${growth}%` }} /></div>
          <p className="mt-2 text-sm text-ink-soft">{data.buildings.length} 棟建築，{data.decorations.length} 件擺飾，今天完成了 {reviewStats(data, today).today} 件事</p>
        </section>
        <ResidentList onOpen={(id) => setPanel({ type: "resident", id })} />
        <section>
          <h2 className="mb-2 text-lg">建築</h2>
          <ul className="page divide-y divide-line overflow-hidden">{BUILDINGS.map((b) => {
            const built = data.buildings.some((x) => x.buildingTypeId === b.id), ready = level >= b.level;
            return <li key={b.id}><button type="button" onClick={() => setPanel({ type: "building", id: b.id })} className="flex w-full items-center gap-3 px-3 py-2 text-left transition hover:bg-sage-soft/40"><Art id={b.art} className={`h-12 w-14 ${built ? "" : "opacity-45 grayscale-[40%]"}`} /><span className="flex-1 font-medium">{b.name}</span><span className={`text-sm ${built ? "text-sage-deep" : ready ? "font-semibold text-coral-deep" : "text-ink-soft"}`}>{built ? "已蓋好" : ready ? "可以蓋了" : `Lv.${b.level} 解鎖`}</span></button></li>;
          })}</ul>
        </section>
      </div>
      <TownSheets panel={panel} setPanel={setPanel} />
    </div>
  );
}
