"use client";
import { ChevronLeft } from "lucide-react";
import { type ReactNode, createContext, useContext, useState } from "react";
import { formatDate } from "@/lib/date";
import { useData, useToday } from "@/lib/hooks";
import { newId } from "@/lib/id";
import { buildLetter } from "@/lib/letter";
import { saveLetter } from "@/lib/store/actions";
import type { Letter } from "@/lib/types";
import { Art } from "../ui/art";
import { Button, Sheet } from "../ui/kit";
import { useFeedback } from "./feedback";

const Ctx = createContext<{ openToday: () => void; openList: () => void; unread: boolean } | null>(null);
export const useMailbox = () => useContext(Ctx)!;

export function MailboxProvider({ children }: { children: ReactNode }) {
  const data = useData();
  const { today, time } = useToday();
  const { attempt } = useFeedback();
  const [view, setView] = useState<Letter | "list" | null>(null);
  const todays = data.letters.find((l) => l.letterDate === today);
  const past = [...data.letters].sort((a, b) => b.letterDate.localeCompare(a.letterDate));

  function openToday() {
    if (todays) { setView(todays); return; }
    const letter: Letter = { id: newId(), letterDate: today, paragraphs: buildLetter(data, today, time), readAt: new Date().toISOString() };
    if (attempt(() => saveLetter(letter))) setView(letter);
  }
  const letter = view && view !== "list" ? view : null;
  return (
    <Ctx.Provider value={{ openToday, openList: () => setView("list"), unread: !todays }}>
      {children}
      <Sheet open={!!view} onClose={() => setView(null)} title={letter ? `${formatDate(letter.letterDate, today)}的信` : "以前的信"}
        footer={letter ? <><Button variant="outline" onClick={() => setView("list")}>以前的信</Button><Button className="flex-1" onClick={() => setView(null)}>收好</Button></> : <Button variant="outline" className="flex-1" onClick={() => (todays ? setView(todays) : openToday())}><ChevronLeft size={18} />今天的信</Button>}>
        {letter && (
          <article className="letter relative overflow-hidden rounded-[6px_10px_8px_12px] px-5 pb-6 pt-5">
            <div className="text-[16px] leading-[30px]">{letter.paragraphs.map((p, n) => <p key={n} className="indent-[2em]">{p}</p>)}</div>
            <div className="mt-2 flex items-end justify-end gap-2"><p className="pb-2 font-story font-bold">小鎮郵差</p><Art id="character-postman" alt="小鎮郵差" className="h-28" /></div>
          </article>
        )}
        {view === "list" && <ul className="divide-y divide-line">{past.map((l) => <li key={l.id}><button type="button" onClick={() => setView(l)} className="flex min-h-14 w-full items-center gap-3 text-left"><Art id="ui-letter" className="h-9 w-11" /><span className="min-w-0"><span className="block font-medium">{formatDate(l.letterDate, today)}</span><span className="block truncate text-sm text-ink-soft">{l.paragraphs[1] ?? l.paragraphs[0]}</span></span></button></li>)}</ul>}
      </Sheet>
    </Ctx.Provider>
  );
}

/** 首頁的信件入口：沒看過是一張信卡，看過後縮成一行。 */
export function LetterCard() {
  const { openToday, unread } = useMailbox();
  if (!unread) return <button type="button" onClick={openToday} className="flex min-h-11 items-center gap-2 text-sm text-sage-deep underline underline-offset-4"><Art id="ui-letter" className="h-6 w-8" />再看一次今天的信</button>;
  return (
    <button type="button" onClick={openToday} className="page flex w-full items-center gap-3 px-4 py-3 text-left transition active:scale-[0.99]">
      <Art id="character-postman" className="h-20 w-14 shrink-0" />
      <span className="min-w-0 flex-1"><span className="block font-story text-lg font-bold">今天的信到了</span><span className="block text-sm text-ink-soft">小鎮郵差幫你整理了今天的事</span></span>
      <Art id="ui-letter" className="h-12 w-16 shrink-0" />
    </button>
  );
}
