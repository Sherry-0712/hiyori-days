"use client";
import { BUILDINGS, SLOTS, buildingType, itemType } from "@/lib/catalog";
import { useData, useToday } from "@/lib/hooks";
import { Art, artSrc } from "../ui/art";

/** 小鎮場景，依真實月份換季、依時間換日夜。目前位置跟著場景圖走（catalog.json）；資料裡也存了 x、y，留給之後的自由擺放。 */
export function TownScene({ onBuilding, onDecoration, placing, onSlot }: {
  onBuilding?: (typeId: string) => void; onDecoration?: (id: string) => void; placing?: string | null; onSlot?: (slot: string) => void;
}) {
  const { buildings, decorations, stats } = useData();
  const { today, time } = useToday();
  const hour = Number(time.slice(0, 2));
  const night = hour >= 18 || hour < 6;
  const month = Number(today.slice(5, 7));
  const season = ["winter", "spring", "summer", "autumn"][Math.floor((month % 12) / 3)];
  const bg = `town-main-${season}`;
  const interactive = !!onBuilding;
  const slot = (id: string) => SLOTS.find((s) => s.id === id)!;
  const at = (x: number, y: number, w: number) => ({ left: `${x}%`, top: `${y}%`, width: `${w}%`, zIndex: Math.round(y) });
  const base = "absolute -translate-x-1/2 -translate-y-full";
  const nightTone = night ? "brightness-75 saturate-75" : "";
  const Tag = interactive ? "button" : "span";
  const props = (label: string, onClick: () => void) => (interactive ? { type: "button" as const, "aria-label": label, onClick } : {});

  return (
    <div className="relative isolate aspect-4/5 w-full select-none overflow-hidden" aria-label={interactive ? "小鎮" : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={(artSrc(bg, night) ?? artSrc(night ? "town-main-night" : "town-main-day"))!} alt="" draggable={false} className="absolute inset-0 size-full object-cover" />
      {buildings.map((b) => {
        const t = buildingType(b.buildingTypeId);
        return t && <Tag key={b.id} {...props(t.name, () => onBuilding?.(t.id))} className={`${base} settle block ${interactive ? "transition-transform active:scale-95" : ""}`} style={at(t.x, t.y, t.width)}><Art id={t.art} night={night} alt={t.name} className={`w-full`} /></Tag>;
      })}
      {interactive && !placing && BUILDINGS.filter((t) => !buildings.some((b) => b.buildingTypeId === t.id)).map((t) => {
        const ready = stats.level >= t.level;
        return (
          <button key={t.id} type="button" onClick={() => onBuilding?.(t.id)} className={`${base} flex min-h-11 w-max flex-col items-center`} style={{ left: `${t.x}%`, top: `${t.y}%`, zIndex: Math.round(t.y) }}>
            <span className={`rounded-lg border-[1.5px] border-wood-deep/60 px-2 py-1 text-center text-xs leading-tight shadow ${ready ? "bg-butter font-semibold" : "bg-[#e6d3b1]/90 text-[#6b5c4a]"}`}>{t.name}<br />{ready ? "可以蓋了" : `Lv.${t.level} 解鎖`}</span>
            <span aria-hidden className="h-3 w-1.5 bg-wood-deep/80" />
          </button>
        );
      })}
      {decorations.map((d) => {
        const t = itemType(d.itemTypeId), s = slot(d.slot);
        return t && s && <Tag key={d.id} {...props(t.name, () => onDecoration?.(d.id))} className={`${base} settle block`} style={at(s.x, s.y, t.width ?? 10)}><Art id={t.art} night={night} alt={t.name} className={`w-full ${t.id === "lantern" ? "" : nightTone}`} /></Tag>;
      })}
      {placing && SLOTS.filter((s) => !decorations.some((d) => d.slot === s.id)).map((s, n) => (
        <button key={s.id} type="button" aria-label={`擺在位置 ${n + 1}`} onClick={() => onSlot?.(s.id)} className="absolute z-[200] grid size-12 -translate-x-1/2 -translate-y-[70%] place-items-center" style={{ left: `${s.x}%`, top: `${s.y}%` }}>
          <span className="grid size-9 place-items-center rounded-full border-2 border-dashed border-white bg-butter/90 text-lg font-bold shadow motion-safe:animate-pulse">+</span>
        </button>
      ))}
    </div>
  );
}
