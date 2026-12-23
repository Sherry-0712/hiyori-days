/** 小鎮郵差的每日信件：用你自己的行程和紀錄寫成，不需要 AI 或網路。 */
import { type AgendaItem, agenda, onDay } from "./agenda";
import { BUILDINGS } from "./catalog";
import { addDays, diffDays, formatDate, weekday, weekdayLabel, zonedParts } from "./date";
import { canAfford } from "./game";
import type { AppData } from "./types";

const names = (l: string[], max = 3) => l.slice(0, max).map((x) => `「${x}」`).join("、") + (l.length > max ? `等 ${l.length} 件` : "");
const SEASON = [
  ["小路上結了一層薄薄的霜，我走得比較慢。", "今天圍了厚圍巾出門，手上還是暖的。", "池塘邊很安靜，連鴨子都還在睡。"],
  ["櫻花落在信袋裡，我就一起寄給你了。", "風裡有青草的味道，一路都很好走。", "花圃旁邊的蝴蝶跟了我一小段路。"],
  ["向日葵今天也朝著太陽，天氣很好。", "早上的樹蔭剛剛好，我在長椅上坐了一下。", "聽說傍晚會比較涼，可以出來走走。"],
  ["樹葉都轉紅了，踩起來沙沙響。", "今天的天空很高，適合慢慢走。", "我在路上撿到一片很漂亮的葉子。"],
];
const CLOSING = ["今天也請照自己的步調來。", "忙的話，先做一件就好。", "記得吃飯，記得休息。", "有什麼事，明天再說也可以。", "祝你今天有一件開心的小事。"];

function describe(i: AgendaItem, data: AppData, day: string): string {
  const who = data.people.filter((p) => i.personIds.includes(p.id)).map((p) => p.nickname || p.name).join("、");
  const when = i.start === day && i.time ? ` ${i.time} ` : "";
  const place = i.location && !i.title.includes(i.location) ? `，在${i.location}` : "";
  return `${when}${who ? `和${who}的` : ""}「${i.title}」${place}`;
}

export function buildLetter(data: AppData, today: string, time: string): string[] {
  const hour = Number(time.slice(0, 2));
  const tz = data.profile.timezone;
  const pick = (list: string[], salt = 0) => list[(diffDays("2026-01-01", today) + salt + 3650) % list.length];
  const out: string[] = [];
  const month = Number(today.slice(5, 7));
  out.push(`${data.profile.displayName ? `${data.profile.displayName}，` : ""}${hour < 11 ? "早安" : hour < 18 ? "午安" : "晚上好"}。今天是 ${month} 月 ${Number(today.slice(8))} 日，星期${weekdayLabel(today)}。${pick(SEASON[Math.floor((month % 12) / 3)])}`);

  const yesterday = addDays(today, -1);
  const done = data.tasks.filter((t) => t.status === "done" && t.completedAt && zonedParts(new Date(t.completedAt), tz).date === yesterday).map((t) => t.title);
  if (done.length) out.push(`昨天你完成了${names(done)}，辛苦了。`);

  const day = onDay(agenda(data, today, today), today);
  const events = day.filter((i) => i.source === "event" || i.kind === "reservation");
  const tasks = day.filter((i) => i.source === "task" && i.kind !== "reservation" && i.status === "open" && !i.projected).map((i) => i.title);
  if (events.length) {
    const bring = data.events.filter((e) => e.bringItems && events.some((i) => i.id === e.id)).map((e) => e.bringItems);
    out.push(`今天有${events.map((i) => describe(i, data, today)).join("，還有")}。${bring.length ? `記得帶${bring.join("、")}。` : ""}`);
  }
  if (tasks.length) out.push(`待辦有${names(tasks)}。`);
  if (!events.length && !tasks.length) out.push("今天的行程是空白的，可以好好休息。");

  const next = agenda(data, addDays(today, 1), addDays(today, 3)).find((i) => i.source === "event" && i.start > today);
  if (next) {
    const n = diffDays(today, next.start);
    const e = data.events.find((x) => x.id === next.id);
    out.push(`先跟你說一聲，${n === 1 ? "明天" : n === 2 ? "後天" : `星期${weekdayLabel(next.start)}`}有${describe(next, data, next.start)}。${e?.bringItems ? `要帶${e.bringItems}，可以先準備。` : ""}`);
  }

  const news: string[] = [];
  const ready = BUILDINGS.find((b) => data.stats.level >= b.level && !data.buildings.some((x) => x.buildingTypeId === b.id) && canAfford(data, b.cost));
  if (ready) news.push(`蓋${ready.name}的材料已經齊了`);
  if (data.plants.some((p) => !p.harvestedAt && zonedParts(new Date(p.matureAt), tz).date <= today)) news.push("花圃今天會有花可以收");
  if (news.length) out.push(`小鎮的消息：${news.join("，")}。`);
  if (weekday(today) === 0) out.push("今天是星期天，晚上有空的話，可以寫下這週想記住的一件事。");
  out.push(pick(CLOSING, 2));
  return out;
}
