"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CROPS, type Cost, ITEMS, PLOTS, buildingType, itemType } from "@/lib/catalog";
import { canAfford, plotCount } from "@/lib/game";
import { useData, useNow } from "@/lib/hooks";
import { newId } from "@/lib/id";
import { buildBuilding, buyItem, harvestPlant, plantSeed, takeBack } from "@/lib/store/actions";
import { useFeedback } from "../layout/feedback";
import { useMailbox } from "../layout/mailbox";
import { Art } from "../ui/art";
import { Button, Sheet } from "../ui/kit";

export type Panel = { type: "building"; id: string } | { type: "decoration"; id: string } | { type: "shop" } | { type: "farm" } | null;

export function Price({ cost, showOwned }: { cost: Cost; showOwned?: boolean }) {
  const { stats, inventory } = useData();
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {Object.entries(cost).map(([k, n]) => {
        const have = k === "coins" ? stats.coins : inventory[k] ?? 0;
        const name = k === "coins" ? "金幣" : itemType(k)?.name;
        return <span key={k} className={`flex items-center gap-1 text-sm tabular-nums ${have < (n ?? 0) ? "text-coral-deep" : ""}`}><Art id={k === "coins" ? "item-coin" : itemType(k)!.art} alt={name} className="size-6" />{showOwned ? `${name} ${have}/${n}` : n}</span>;
      })}
    </span>
  );
}

const TALK: Record<string, string[]> = {
  house: ["屋裡留了一盞燈。", "今天也辛苦了，先坐一下。", "什麼都不做的日子，小鎮也還在。"],
  store: ["「慢慢看，不買也沒關係。」", "「新到的種子放在門口那排。」"],
  garden: ["泥土的味道剛剛好。", "有隻蝴蝶停在澆水壺上。"],
  cafe: ["窗邊的位子剛好空著。", "今天的點心是肉桂捲。"],
  library: ["只有翻書的聲音。", "有人在書裡夾了一朵乾燥花。"],
  plaza: ["噴泉旁邊有人在曬太陽。", "廣場上有小孩在追泡泡。"],
};

export function TownSheets({ panel, setPanel }: { panel: Panel; setPanel: (p: Panel) => void }) {
  const close = () => setPanel(null);
  return (
    <>
      <BuildingSheet key={panel?.type === "building" ? panel.id : ""} id={panel?.type === "building" ? panel.id : null} onClose={close} setPanel={setPanel} />
      <DecorationSheet id={panel?.type === "decoration" ? panel.id : null} onClose={close} />
      <ShopSheet open={panel?.type === "shop"} onClose={close} />
      <FarmSheet open={panel?.type === "farm"} onClose={close} setPanel={setPanel} />
    </>
  );
}

function BuildingSheet({ id, onClose, setPanel }: { id: string | null; onClose: () => void; setPanel: (p: Panel) => void }) {
  const data = useData();
  const { attempt } = useFeedback();
  const [line, setLine] = useState(0);
  const [fresh, setFresh] = useState(false);
  const t = id ? buildingType(id) : null;
  if (!t) return null;
  const built = data.buildings.some((b) => b.buildingTypeId === t.id);
  const ready = data.stats.level >= t.level;
  const talk = TALK[t.id];
  return (
    <Sheet open onClose={onClose} title={t.name} footer={
      !built ? <Button className="flex-1" disabled={!ready || !canAfford(data, t.cost)} onClick={() => attempt(() => { buildBuilding(t.id); setFresh(true); })}>{!ready ? `Lv.${t.level} 才能蓋` : canAfford(data, t.cost) ? `蓋${t.name}` : "材料還不夠"}</Button>
        : t.id === "store" ? <Button className="flex-1" onClick={() => setPanel({ type: "shop" })}>逛逛商店</Button>
        : t.id === "garden" ? <Button className="flex-1" onClick={() => setPanel({ type: "farm" })}>看看花圃</Button>
        : <Button variant="soft" className="flex-1" onClick={() => setLine(line + 1)}>再待一會兒</Button>}>
      <Art id={fresh ? "ui-town-unlock" : t.art} alt={t.name} className={`mx-auto h-48 ${built || ready ? "" : "opacity-60 grayscale-[50%]"}`} />
      {fresh && <p className="mt-2 text-center font-story text-xl font-bold">{t.name}蓋好了</p>}
      <p className="mt-2 text-center leading-relaxed text-ink-soft">{t.description}</p>
      {built ? <p className="mt-3 text-center font-story font-bold">{talk[line % talk.length]}</p> : <div className="mt-4 rounded-xl bg-butter-soft px-4 py-3"><p className="mb-1 text-sm font-medium">需要</p><Price cost={t.cost} showOwned /><p className="mt-2 text-[13px] text-ink-soft">金幣和材料都來自完成生活任務。</p></div>}
    </Sheet>
  );
}

function DecorationSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { decorations } = useData();
  const { attempt, toast } = useFeedback();
  const { openToday } = useMailbox();
  const d = decorations.find((x) => x.id === id);
  const t = d && itemType(d.itemTypeId);
  if (!d || !t) return null;
  return (
    <Sheet open onClose={onClose} title={t.name} footer={<>{t.id === "mailbox" && <Button className="flex-1" onClick={() => { onClose(); openToday(); }}>看今天的信</Button>}<Button variant="outline" className="flex-1" onClick={() => attempt(() => { takeBack(d.id); onClose(); toast(`${t.name}收回背包了`); })}>收回背包</Button></>}>
      <Art id={t.art} alt={t.name} className="mx-auto h-40" /><p className="mt-2 text-center text-ink-soft">{t.description}</p>
    </Sheet>
  );
}

export function ShopSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const data = useData();
  const router = useRouter();
  const { attempt, toast } = useFeedback();
  const [picked, setPicked] = useState<{ id: string; key: string; bought?: boolean } | null>(null);
  const hasStore = data.buildings.some((b) => b.buildingTypeId === "store");
  const goods = ITEMS.filter((i) => i.price);
  const sel = picked && itemType(picked.id);
  const close = () => { setPicked(null); onClose(); };
  const buy = () => picked && sel && attempt(() => {
    buyItem(sel.id, 1, picked.key);
    if (sel.category === "material") { toast(`買了${sel.name}，放進背包`); setPicked({ id: sel.id, key: `purchase:${newId()}` }); }
    else setPicked({ ...picked, bought: true });
  });
  return (
    <Sheet open={open} onClose={close} title={hasStore ? "雜貨店" : "旅行商人的小攤"} footer={sel && (picked.bought
      ? <><Button variant="outline" className="flex-1" onClick={() => setPicked(null)}>先放背包</Button><Button className="flex-1" onClick={() => { close(); router.push(`/town?place=${sel.id}`); }}>擺到小鎮</Button></>
      : <><Button variant="outline" onClick={() => setPicked(null)}>返回</Button><Button className="flex-1" disabled={!canAfford(data, sel.price!)} onClick={buy}>{canAfford(data, sel.price!) ? "買下來" : "還差一點"}</Button></>)}>
      {sel ? (
        <div className="text-center"><Art id={sel.art} alt={sel.name} className="mx-auto h-44" /><p className="mt-2 font-story text-xl font-bold">{picked.bought ? `${sel.name}是你的了` : sel.name}</p><p className="mt-1 text-ink-soft">{sel.description}</p>{!picked.bought && <div className="mt-3 flex justify-center"><Price cost={sel.price!} showOwned /></div>}<p className="mt-2 text-sm text-ink-soft">背包裡有 {data.inventory[sel.id] ?? 0} 個</p></div>
      ) : (
        <>
          <p className="mb-3 flex items-center gap-1.5 tabular-nums"><Art id="item-coin" className="size-7" />你有 {data.stats.coins} 金幣</p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">{goods.map((g) => (
            <li key={g.id}><button type="button" onClick={() => setPicked({ id: g.id, key: `purchase:${newId()}` })} className="flex w-full flex-col items-center rounded-2xl border-[1.5px] border-line p-3 transition hover:bg-butter-soft"><Art id={g.art} className={`h-20 w-full ${canAfford(data, g.price!) ? "" : "opacity-55"}`} /><span className="mb-1 mt-1.5 font-medium">{g.name}</span><Price cost={g.price!} /></button></li>
          ))}</ul>
        </>
      )}
    </Sheet>
  );
}

function FarmSheet({ open, onClose, setPanel }: { open: boolean; onClose: () => void; setPanel: (p: Panel) => void }) {
  const data = useData();
  const now = useNow();
  const { attempt, toast } = useFeedback();
  const plots = plotCount(data);
  const crop = CROPS[0];
  const seeds = data.inventory[crop.seedItem] ?? 0;
  const left = (iso: string) => { const m = Math.max(1, Math.ceil((Date.parse(iso) - now.getTime()) / 60_000)); return m >= 60 ? `${Math.round(m / 60)} 小時後開花` : `${m} 分鐘後開花`; };
  return (
    <Sheet open={open} onClose={onClose} title="花圃" footer={<Button variant="outline" className="flex-1" onClick={() => setPanel({ type: "shop" })}>買種子</Button>}>
      <p className="mb-3 text-sm text-ink-soft">{crop.name}種下後 {crop.growHours} 小時開花，不會枯萎，想到再來收就好。手上有 {seeds} 包種子。</p>
      <ul className="grid grid-cols-3 gap-3">{Array.from({ length: PLOTS.withGarden }, (_, n) => {
        const p = data.plants.find((x) => x.plot === n && !x.harvestedAt);
        const ripe = p && Date.parse(p.matureAt) <= now.getTime();
        const locked = n >= plots;
        return (
          <li key={n}><button type="button" disabled={locked || (p ? !ripe : seeds < 1)} onClick={() => attempt(() => { if (ripe) { harvestPlant(p.id); toast(`收成了 ${crop.yield} 朵${crop.name}`); } else { plantSeed(n, crop.id); toast(`種下${crop.name}了`); } })}
            className={`flex h-36 w-full flex-col items-center justify-end rounded-2xl border-[1.5px] border-line p-2 text-[13px] ${locked ? "bg-[#ece6d6] text-ink-soft" : ripe ? "bg-butter-soft font-semibold" : "bg-[#efe3cd]"}`}>
            {p ? <Art id={ripe ? "item-flower" : "plant-sprout"} className={ripe ? "h-20" : "h-14"} /> : <span aria-hidden className="mb-4 h-5 w-16 rounded-[50%] bg-wood-deep/40" />}
            <span className="mt-1 leading-tight">{locked ? "蓋花園小屋後開放" : ripe ? "收成" : p ? left(p.matureAt) : seeds ? "種下" : "需要種子"}</span>
          </button></li>
        );
      })}</ul>
    </Sheet>
  );
}
