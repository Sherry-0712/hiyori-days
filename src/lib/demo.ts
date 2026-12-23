/** 第一次打開時的起始資料（只存在這台裝置）。日期基準：2026/12/23。 */
import { BUILDINGS } from "./catalog";
import { newId } from "./id";
import type { AppData, CalendarEvent, Person } from "./types";

export function emptyData(timezone: string): AppData {
  const now = new Date().toISOString();
  const house = BUILDINGS[0];
  return {
    version: 1,
    profile: { displayName: "", timezone },
    tasks: [], taskItems: [], reservations: [], events: [], people: [], notifications: [],
    stats: { level: 1, exp: 0, totalExp: 0, coins: 0 },
    inventory: {},
    buildings: [{ id: newId(), buildingTypeId: house.id, x: house.x, y: house.y, builtAt: now }],
    decorations: [], plants: [], transactions: [], letters: [], weeklyReviews: [], achievements: [],
  };
}

export function demoData(timezone: string): AppData {
  const now = new Date().toISOString();
  const person = (name: string): Person => ({ id: newId(), name, nickname: "", note: "", avatar: null, createdAt: now });
  const yao = person("堯家");
  const mom = person("媽媽");
  const event = (e: Partial<CalendarEvent> & Pick<CalendarEvent, "title" | "startDate">): CalendarEvent => ({
    id: newId(), endDate: e.startDate, startTime: null, endTime: null, allDay: !e.startTime, location: "", category: "活動", note: "",
    bringItems: "", remindMinutes: null, repeat: "none", repeatUntil: null, excludedDates: [], personIds: [], createdAt: now, updatedAt: now, ...e,
  });
  return {
    ...emptyData(timezone),
    people: [yao, mom],
    events: [
      event({ title: "老爺酒店", startDate: "2026-12-26", startTime: "19:00", category: "聚會", personIds: [yao.id] }),
      event({ title: "職涯博覽會", startDate: "2027-01-09", startTime: "10:00", location: "圓山" }),
      event({ title: "婚紗", startDate: "2027-01-10", endDate: "2027-01-11" }),
      event({ title: "台北巧克力展", startDate: "2027-01-24", personIds: [mom.id] }),
      event({ title: "路跑", startDate: "2027-03-27", category: "運動", note: "6K" }),
    ],
  };
}
