"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { zonedParts } from "./date";
import { deviceTimezone, store } from "./store/store";
import type { AppData } from "./types";

export const useStore = () => useSyncExternalStore(store.subscribe, store.getState, store.getServerState);

/** 只在 DataGate 之內使用，保證資料已載入。 */
export function useData(): AppData {
  const { data } = useStore();
  if (!data) throw new Error("useData 必須放在 DataGate 裡");
  return data;
}

/** 每 20 秒更新的現在時間；跨過午夜時畫面會自己換日。 */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const t = setInterval(tick, 20_000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", tick); };
  }, []);
  return now;
}

export function useToday(): { today: string; time: string } {
  const now = useNow();
  const { data } = useStore();
  const p = zonedParts(now, data?.profile.timezone ?? deviceTimezone());
  return { today: p.date, time: p.time };
}

const sub = (fn: () => void) => { addEventListener("storage", fn); addEventListener("hiyori-flag", fn); return () => { removeEventListener("storage", fn); removeEventListener("hiyori-flag", fn); }; };

/** 存在瀏覽器裡的小設定（讀不到就當作沒有）。 */
export function useLocalText(key: string): [string | null, (v: string | null) => void] {
  const read = () => { try { return localStorage.getItem(key); } catch { return null; } };
  const value = useSyncExternalStore(sub, read, () => null);
  return [value, (v) => { try { if (v === null) localStorage.removeItem(key); else localStorage.setItem(key, v); } catch { /* 只影響這次瀏覽 */ } dispatchEvent(new Event("hiyori-flag")); }];
}
export function useLocalFlag(key: string): [boolean, (v: boolean) => void] {
  const [v, set] = useLocalText(key);
  return [v === "1", (on) => set(on ? "1" : "0")];
}
