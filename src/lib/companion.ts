/** 主角會說的話：先說和現在情況有關的，再輪流閒聊。語氣只陪伴、不催促。 */
import { agenda, onDay } from "./agenda";
import { BUILDINGS, expToNext } from "./catalog";
import { addDays, relativeDay } from "./date";
import { canAfford } from "./game";
import { activeFavor } from "./residents";
import { reviewStats } from "./stats";
import type { AppData } from "./types";

export type CompanionPage = "today" | "tasks" | "calendar" | "town" | "inventory" | "review" | "people" | "settings";
export const DEFAULT_NAME = "日和";

export const POSE: Record<CompanionPage, string> = {
  today: "character-hero", tasks: "character-hero-write", calendar: "character-hero-calendar", town: "character-hero-water",
  inventory: "character-hero-basket", review: "character-hero-book", people: "character-hero", settings: "character-hero",
};

const CHAT: Record<CompanionPage, string[]> = {
  today: ["喝水了嗎？我剛剛也倒了一杯。", "一次做一件就好。", "沒有安排的時間，也是你的時間。", "窗邊的光很好，抬頭看一下。"],
  tasks: ["不急的事，放「隨時可以做」就好。", "延期不會扣任何東西，放心按。", "最小的那件先做，通常會順很多。", "寫下來就不用一直記在心裡了。"],
  calendar: ["點一下日期，就可以加事情。", "跨好幾天的行程會連成一條。", "空白的日子我也很喜歡。"],
  town: ["今天的風很舒服。", "你做的每件小事，這裡都看得到。", "你不在的時候，我會幫忙顧著。", "聽說四季的小路都不一樣。"],
  inventory: ["東西放著不會壞，慢慢挑。", "金幣留著也沒關係。", "木頭有一點森林的味道。"],
  review: ["不用跟誰比，這是你自己的步調。", "休息的那幾天也算數。", "回頭看，其實走了不少路。"],
  people: ["記下對方喜歡什麼，下次見面用得上。", "好久不見的人，也可以約看看。", "一起做過的事，都會留在這裡。"],
  settings: ["偶爾備份一下，我會比較安心。", "想改我的名字也可以，在這一頁就能改。"],
};

export function companionLines(page: CompanionPage, data: AppData, today: string, time: string): string[] {
  const hour = Number(time.slice(0, 2));
  const name = data.profile.displayName;
  const now: string[] = [];
  const day = onDay(agenda(data, today, today), today);
  const open = day.filter((i) => i.source === "task" && i.status === "open" && !i.projected);
  const done = day.filter((i) => i.source === "task" && i.status === "done");
  const next = agenda(data, addDays(today, 1), addDays(today, 30)).find((i) => i.source === "event" && i.start > today);
  const event = day.find((i) => i.source === "event");
  const { level, exp, coins } = data.stats;

  if (page === "today") {
    if (hour < 5) now.push("這麼晚了，先睡吧。事情明天還在。");
    if (!data.letters.some((l) => l.letterDate === today)) now.push("郵差剛走，今天的信在下面。");
    if (event) now.push(event.time && event.time > time && event.start === today ? `今天 ${event.time} 有「${event.title}」，記得留一點時間出門。` : `今天有「${event.title}」，玩得開心。`);
    if (open.length) now.push(open.length === 1 ? `今天剩「${open[0].title}」一件，做完就輕鬆了。` : `今天有 ${open.length} 件事，先從「${open[0].title}」開始？`);
    else if (done.length) now.push(`今天的 ${done.length} 件事都做完了，辛苦了。`);
    else if (!event) now.push(`${name ? `${name}，` : ""}今天沒有安排，好好休息也很好。`);
    if (next) now.push(`${relativeDay(next.start, today)}有「${next.title}」，我有幫你記著。`);
    if (hour >= 21) now.push("今天到這裡就可以了，晚安。");
  }
  if (page === "tasks") {
    const late = data.tasks.filter((t) => t.status === "open" && t.dueDate && t.dueDate < today).length;
    if (open.length) now.push(`今天還有 ${open.length} 件，慢慢來。`);
    const list = data.tasks.find((t) => t.kind === "shopping" && t.status === "open");
    if (list) now.push(`「${list.title}」還沒買完，出門前記得看一下。`);
    if (late) now.push(`之前有 ${late} 件還沒做，想延期或刪掉都可以。`);
  }
  if (page === "calendar") now.push(next ? `下一個約是${relativeDay(next.start, today)}的「${next.title}」。` : "接下來三十天沒有約，想見誰嗎？");
  if (page === "town") {
    const ready = BUILDINGS.find((b) => level >= b.level && !data.buildings.some((x) => x.buildingTypeId === b.id));
    if (ready) now.push(canAfford(data, ready.cost) ? `${ready.name}的材料都齊了，要現在蓋嗎？` : `${ready.name}可以蓋了，還差一點材料。`);
    const favor = activeFavor(data, today);
    if (favor) now.push(`${favor.resident.name}好像有事想問你，有空再去就好。`);
    if (data.plants.some((p) => !p.harvestedAt && Date.parse(p.matureAt) <= Date.now())) now.push("花圃的花開了，去看看吧。");
    if (!data.decorations.length) now.push(coins >= 5 ? "商店的野花叢 5 金幣就有，擺一叢看看？" : "做完一件小事，就買得起第一叢野花了。");
    now.push(`再 ${expToNext(level) - exp} EXP 就升到 Lv.${level + 1}。`);
    if (hour >= 18 || hour < 6) now.push("燈都亮了，晚上的小鎮很安靜。");
  }
  if (page === "inventory") {
    if ((data.inventory.seed ?? 0) > 0) now.push(`有 ${data.inventory.seed} 包種子，可以去花圃種下。`);
    now.push(coins ? `現在有 ${coins} 金幣。` : "金幣從完成任務來，不用急。");
  }
  if (page === "review") {
    const s = reviewStats(data, today);
    now.push(s.week ? `這週完成了 ${s.week} 件事，我都有看到。` : "這週還沒有紀錄，休息也很重要。");
    const left = data.achievements.length;
    if (left) now.push(`已經收集了 ${left} 個徽章，每一個我都記得。`);
    if (s.postponed.finished) now.push(`有 ${s.postponed.finished} 件延期的事，後來都做完了。`);
  }
  if (page === "people" && data.people.length) {
    const p = data.people.find((x) => next?.personIds.includes(x.id));
    if (p && next) now.push(`${relativeDay(next.start, today)}會和${p.nickname || p.name}見面，期待嗎？`);
  }
  return [...now, ...CHAT[page]];
}
