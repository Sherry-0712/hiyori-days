"use client";
import { Download } from "lucide-react";
import { DEFAULT_NAME } from "@/lib/companion";
import { useBackup } from "@/lib/backup";
import { useData, useStore, useToday } from "@/lib/hooks";
import { Art } from "../ui/art";
import { Button } from "../ui/kit";
import { useFeedback } from "./feedback";

/** 資料只在這支手機時，太久沒備份就由主角提一下。 */
export function BackupCard() {
  const data = useData();
  const { mode } = useStore();
  const { today } = useToday();
  const { toast } = useFeedback();
  const { last, due, snooze, save } = useBackup(data, today);
  if (mode !== "demo" || due === null) return null;
  return (
    <section aria-label="備份提醒" className="page flex items-center gap-3 px-4 py-3">
      <Art id="character-hero-write" className="h-24 w-16 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-story font-bold">{last ? `上次備份是 ${due} 天前了` : "還沒有幫小鎮備份過"}</p>
        <p className="mb-2 text-sm text-ink-soft">{data.profile.companionName || DEFAULT_NAME}想把這些日子收好。資料只在這支手機裡，存一份比較安心。</p>
        <div className="flex flex-wrap gap-2"><Button onClick={async () => { try { if (await save()) toast("備份好了，記得收好那個檔案"); } catch (e) { toast((e as Error).message, { error: true }); } }}><Download size={18} />存一份</Button><Button variant="ghost" className="px-2!" onClick={snooze}>過幾天再說</Button></div>
      </div>
    </section>
  );
}
