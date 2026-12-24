"use client";
import { useLocalText } from "./hooks";

/** 咖啡廳的休息計時：只記結束時間，換頁或重開 App 都還在。 */
export function useRest() {
  const [raw, setRaw] = useLocalText("hiyori:rest");
  const end = Number(raw) || null;
  return { end, start: (minutes: number) => setRaw(String(Date.now() + minutes * 60_000)), stop: () => setRaw(null) };
}
