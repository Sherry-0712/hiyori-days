"use client";
import Link from "next/link";
import { useState } from "react";
import { formatDate, zonedParts } from "@/lib/date";
import { useData, useToday } from "@/lib/hooks";
import { useMailbox } from "../layout/mailbox";
import { Art } from "../ui/art";
import { Button } from "../ui/kit";

/** 圖書館：把信件、每週回顧和完成過的事收成書架，也可以隨手翻一頁。 */
export function LibraryShelf({ onClose }: { onClose: () => void }) {
  const data = useData();
  const { today } = useToday();
  const { openList } = useMailbox();
  const [page, setPage] = useState<number | null>(null);
  const notes = data.weeklyReviews.filter((w) => w.note.trim());
  const day = (iso: string) => zonedParts(new Date(iso), data.profile.timezone).date;
  const pages = [
    ...notes.map((w) => ({ day: w.weekStart, tail: "那週，你寫下", text: w.note })),
    ...data.events.filter((e) => e.endDate < today).map((e) => ({ day: e.startDate, tail: "", text: `「${e.title}」${e.location ? `，在${e.location}` : ""}。` })),
    ...data.tasks.filter((t) => t.status === "done" && t.completedAt && day(t.completedAt) < today).map((t) => ({ day: day(t.completedAt!), tail: "", text: `那天做完了「${t.title}」。` })),
  ];
  const flip = () => setPage((p) => { if (pages.length < 2) return 0; let n; do n = Math.floor(Math.random() * pages.length); while (n === p); return n; });
  const cur = page === null ? null : pages[page];
  const book = "flex min-h-16 w-full items-center gap-3 px-3 py-2 text-left transition hover:bg-sage-soft/40";
  return (
    <div className="mt-4 space-y-3">
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border-[1.5px] border-line">
        <li><button type="button" className={book} disabled={!data.letters.length} onClick={() => { onClose(); openList(); }}><Art id="ui-letter" className="h-9 w-11" /><span className="flex-1 font-medium">收到的信</span><span className="text-sm text-ink-soft">{data.letters.length ? `${data.letters.length} 封` : "還沒有"}</span></button></li>
        <li><Link href="/review?tab=week" className={book}><Art id="character-hero-book" className="h-11 w-11" /><span className="flex-1 font-medium">每週回顧</span><span className="text-sm text-ink-soft">{notes.length ? `${notes.length} 篇` : "還沒有"}</span></Link></li>
      </ul>
      {pages.length > 0 ? <>
        {cur && <article aria-live="polite" className="letter rounded-[6px_10px_8px_12px] px-5 py-4"><p className="text-sm leading-[30px] text-ink-soft">{formatDate(cur.day, today)}{cur.tail}</p><p className="break-words leading-[30px]">{cur.text}</p></article>}
        <Button variant="soft" className="w-full" onClick={flip}>{cur ? "再翻一頁" : "隨手翻一頁過去的日子"}</Button>
      </> : <p className="text-center text-sm text-ink-soft">書頁還是空白的，過幾天再來翻翻看。</p>}
    </div>
  );
}
