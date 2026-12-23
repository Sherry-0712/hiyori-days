"use client";
import { useState } from "react";
import { useData, useLocalFlag } from "@/lib/hooks";
import { saveProfile } from "@/lib/store/actions";
import { artSrc } from "../ui/art";
import { Button, Field, Sheet } from "../ui/kit";
import { useFeedback } from "./feedback";

/** 第一次打開時的歡迎畫面；已經用過的人不會看到。 */
export function Welcome() {
  const { profile, transactions } = useData();
  const [seen, setSeen] = useLocalFlag("hiyori:welcomed");
  const { attempt } = useFeedback();
  const [name, setName] = useState("");
  const start = () => { if (!name.trim() || attempt(() => saveProfile({ ...profile, displayName: name.trim() }))) setSeen(true); };
  return (
    <Sheet open={!seen && !profile.displayName && transactions.length === 0} onClose={start} title="歡迎來到日和町" footer={<Button type="submit" form="welcome" className="flex-1">走進小鎮</Button>}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={(artSrc("town-initial") ?? artSrc("town-main-day"))!} alt="草地上的一間紅瓦小屋" className="h-64 w-full rounded-[22px_16px_24px_18px] object-cover object-[50%_62%]" />
      <p className="mt-3 text-center font-story text-lg font-bold">把平凡的每一天，過成喜歡的模樣。</p>
      <p className="mb-3 mt-1 text-center text-sm text-ink-soft">完成生活裡的小事，小鎮就會慢慢長大。</p>
      <form id="welcome" onSubmit={(e) => { e.preventDefault(); start(); }}><Field label="怎麼稱呼你（可不填）"><input className="field" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} /></Field></form>
    </Sheet>
  );
}
