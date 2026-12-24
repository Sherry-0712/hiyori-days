"use client";
import { type Cost, itemType } from "@/lib/catalog";
import { useData } from "@/lib/hooks";
import { Art } from "../ui/art";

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
