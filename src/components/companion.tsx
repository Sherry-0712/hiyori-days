"use client";
import { useEffect, useRef, useState } from "react";
import { type CompanionPage, DEFAULT_NAME, POSE, companionLines } from "@/lib/companion";
import { useData, useToday } from "@/lib/hooks";
import { artSrc } from "./ui/art";

function useTalk(page: CompanionPage) {
  const data = useData();
  const { today, time } = useToday();
  const lines = companionLines(page, data, today, time);
  const [n, setN] = useState(0);
  const [hop, setHop] = useState(0);
  return { line: lines[n % lines.length], name: data.profile.companionName || DEFAULT_NAME, hop, next: (first?: boolean) => { if (!first) setN(n + 1); setHop(hop + 1); } };
}
const Figure = ({ id, hop, className, night }: { id: string; hop: number; className: string; night?: boolean }) =>
  // eslint-disable-next-line @next/next/no-img-element
  <img key={hop} src={(artSrc(id, night) ?? artSrc("character-hero"))!} alt="" draggable={false} className={`${hop ? "hop" : ""} object-contain object-bottom ${className}`} />;

/** 首頁用：對話一直顯示，點了換下一句。 */
export function CompanionGreeting() {
  const { line, name, hop, next } = useTalk("today");
  return (
    <button type="button" onClick={() => next()} aria-label={`和${name}說話`} className="flex w-full items-end gap-1 text-left">
      <Figure id={POSE.today} hop={hop} className="h-28 w-[84px] shrink-0" />
      <span aria-live="polite" className="speech speech-left mb-5 min-h-14 flex-1 sm:max-w-md"><span className="block text-xs font-semibold text-sage-deep">{name}</span>{line}</span>
    </button>
  );
}

/** 其他頁面用：站在標題旁，點了才說話，幾秒後收起來。 */
export function Companion({ page, className = "", size = "h-[76px] w-14", align = "right" }: { page: CompanionPage; className?: string; size?: string; align?: "right" | "center" }) {
  const { line, name, hop, next } = useTalk(page);
  const { time } = useToday();
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const hour = Number(time.slice(0, 2));
  const lantern = page === "town" && (hour >= 18 || hour < 6);
  return (
    <div className={className.includes("absolute") ? className : `relative ${className}`}>
      <button type="button" aria-label={`和${name}說話`} onClick={() => { next(!hop); setOpen(true); clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(false), 6000); }} className="block">
        <Figure id={lantern ? "character-hero-lantern" : POSE[page]} hop={hop} night={lantern} className={size} />
      </button>
      <span aria-live="polite">
        {open && <span className={`speech sheet-in absolute z-20 w-56 shadow-lg ${align === "right" ? "speech-right right-[calc(100%+2px)] top-1" : "speech-down bottom-[calc(100%+8px)] left-1/2 -ml-28"}`}><span className="block text-xs font-semibold text-sage-deep">{name}</span>{line}</span>}
      </span>
    </div>
  );
}
