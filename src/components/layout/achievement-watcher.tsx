"use client";
import { useEffect, useRef } from "react";
import { ACHIEVEMENTS, newlyUnlocked } from "@/lib/achievements";
import { useData, useNow } from "@/lib/hooks";
import { unlockAchievements } from "@/lib/store/actions";
import { useFeedback } from "./feedback";

export function AchievementWatcher() {
  const data = useData();
  const now = useNow();
  const { toast } = useFeedback();
  const failed = useRef(false);
  useEffect(() => {
    if (failed.current) return;
    const ids = newlyUnlocked(data, now);
    if (!ids.length) return;
    try { unlockAchievements(ids); } catch { failed.current = true; return; }
    const names = ACHIEVEMENTS.filter((a) => ids.includes(a.id)).map((a) => a.name);
    toast(names.length > 2 ? `得到 ${names.length} 個徽章` : `得到徽章「${names.join("」「")}」`, { link: { href: "/review?tab=badges", label: "看徽章" } });
  }, [data, now, toast]);
  return null;
}
