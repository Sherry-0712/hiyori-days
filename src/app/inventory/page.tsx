"use client";
import { Companion } from "@/components/companion";
import Link from "next/link";
import { useState } from "react";
import { useFeedback } from "@/components/layout/feedback";
import { ShopSheet } from "@/components/town/sheets";
import { Art } from "@/components/ui/art";
import { Button, Empty, PageTitle } from "@/components/ui/kit";
import { ITEMS, itemType } from "@/lib/catalog";
import { useData } from "@/lib/hooks";
import { takeBack } from "@/lib/store/actions";

const GROUPS = [["furniture", "家具"], ["decor", "裝飾品"], ["collectible", "收藏品"]] as const;

export default function InventoryPage() {
  const { inventory, stats, decorations } = useData();
  const { attempt, toast } = useFeedback();
  const [shop, setShop] = useState(false);
  const materials = [{ id: "coins", name: "金幣", art: "item-coin", n: stats.coins, description: "完成任務得到，用來蓋房子和買擺飾。" }, ...ITEMS.filter((i) => i.category === "material").map((i) => ({ ...i, n: inventory[i.id] ?? 0 }))];
  const owned = ITEMS.filter((i) => i.category !== "material" && (inventory[i.id] ?? 0) > 0);
  return (
    <>
      <PageTitle title="背包" companion={<Companion page="inventory" />}><Button variant="soft" onClick={() => setShop(true)}>去商店</Button></PageTitle>
      <section className="woodgrain rounded-[20px_16px_22px_17px] border border-wood/60 p-3">
        <h2 className="sr-only">資源</h2>
        <ul className="grid grid-cols-3 gap-2.5 md:grid-cols-5">{materials.map((m) => <li key={m.id} title={m.description} className="flex flex-col items-center rounded-2xl bg-card/90 p-2.5"><Art id={m.art} className="h-16 md:h-20" /><span className="mt-1 text-sm">{m.name}</span><span className="font-story text-xl font-bold tabular-nums">{m.n}</span></li>)}</ul>
      </section>
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section>
          <h2 className="mb-2 text-lg">可以擺的東西</h2>
          {owned.length === 0 ? <div className="page"><Empty small title="還沒有擺飾" body="最便宜的野花叢只要 5 金幣，做完一件普通的事就買得起。" action={<Button onClick={() => setShop(true)}>去商店看看</Button>} /></div> : (
            <div className="page divide-y divide-line">{GROUPS.map(([c, label]) => { const list = owned.filter((i) => i.category === c); return list.length > 0 && <div key={c} className="px-4 py-3"><h3 className="text-sm text-ink-soft">{label}</h3><ul>{list.map((i) => <li key={i.id} className="flex items-center gap-3 py-1.5"><Art id={i.art} className="size-14" /><span className="flex-1">{i.name}<span className="ml-1.5 text-sm tabular-nums text-ink-soft">{inventory[i.id]} 個</span></span><Link href={`/town?place=${i.id}`} className="grid min-h-11 place-items-center rounded-xl bg-sage-soft px-3 text-[15px]">擺到小鎮</Link></li>)}</ul></div>; })}</div>
          )}
        </section>
        <section>
          <h2 className="mb-2 text-lg">已經擺在小鎮的</h2>
          {decorations.length === 0 ? <p className="page px-4 py-5 text-sm text-ink-soft">擺好的東西會列在這裡，隨時可以收回來。</p> : <ul className="page divide-y divide-line">{decorations.map((d) => { const t = itemType(d.itemTypeId)!; return <li key={d.id} className="flex items-center gap-3 px-4 py-2"><Art id={t.art} className="size-12" /><span className="flex-1">{t.name}</span><Button variant="ghost" onClick={() => attempt(() => { takeBack(d.id); toast(`${t.name}收回背包了`); })}>收回</Button></li>; })}</ul>}
        </section>
      </div>
      <ShopSheet open={shop} onClose={() => setShop(false)} />
    </>
  );
}
