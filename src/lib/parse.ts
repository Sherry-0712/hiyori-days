/** 快速輸入解析：不依賴 AI API，用日期、時間與文字規則推測，結果一定會讓使用者確認。 */
import { addDays, diffDays, isValidDate, makeDate, weekday } from "./date";
import type { Person, TaskKind } from "./types";

export interface ParsedEntry {
  type: TaskKind | "event";
  title: string;
  startDate: string | null;
  endDate: string | null;
  startTime: string | null;
  endTime: string | null;
  location: string;
  people: string[];
  category: string;
  items: { name: string; quantity: string }[];
  partySize: number | null;
}

const PLACES = [
  "台北車站", "松山文創", "華山文創", "台北", "臺北", "新北", "桃園", "新竹", "苗栗", "台中", "臺中", "彰化", "南投", "雲林", "嘉義",
  "台南", "臺南", "高雄", "屏東", "宜蘭", "花蓮", "台東", "臺東", "澎湖", "金門", "馬祖", "基隆", "圓山", "淡水", "北投", "陽明山", "九份",
  "信義", "西門町", "中山", "板橋", "東京", "大阪", "京都", "福岡", "沖繩", "札幌", "北海道", "首爾", "釜山", "香港", "曼谷",
];
const CN = "一二三四五六";
const PM = /下午|晚上|傍晚|夜晚|今晚|明晚/;
const NUM: Record<string, number> = { 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 十一: 11, 十二: 12 };
const toNum = (s: string) => (/^\d+$/.test(s) ? Number(s) : NUM[s] ?? NaN);
const pad = (n: number) => String(n).padStart(2, "0");

/** 沒寫年份時：今天以前的日期視為明年。 */
function resolve(month: number, day: number, today: string, year?: number): string | null {
  const y = year ?? Number(today.slice(0, 4));
  let d = makeDate(y, month, day);
  if (!isValidDate(d)) {
    d = makeDate(y + 1, month, day);
    return !year && isValidDate(d) ? d : null;
  }
  if (!year && d < today) {
    const next = makeDate(y + 1, month, day);
    return isValidDate(next) ? next : null;
  }
  return d;
}

function takeDate(text: string, today: string) {
  let rest = text;
  let start: string | null = null;
  let end: string | null = null;
  const md = /(?:(\d{4})\s*[/\-.年]\s*)?(\d{1,2})\s*[/月]\s*(\d{1,2})\s*[日號]?(?:\s*[（(][日一二三四五六][)）])?(?:\s*[-–~～至到]\s*(?:(\d{4})\s*[/\-.年]\s*)?(?:(\d{1,2})\s*[/月]\s*)?(\d{1,2})(?![\d:：點])\s*[日號]?(?:\s*[（(][日一二三四五六][)）])?)?/;
  const m = rest.match(md);
  if (m) {
    start = resolve(Number(m[2]), Number(m[3]), today, m[1] ? Number(m[1]) : undefined);
    if (start && m[6]) {
      const month = m[5] ? Number(m[5]) : Number(start.slice(5, 7));
      end = resolve(month, Number(m[6]), start, m[4] ? Number(m[4]) : undefined);
      if (end && diffDays(start, end) > 180) end = null;
    }
    if (start) return { start, end, rest: rest.replace(m[0], " ") };
  }
  const words: [RegExp, number][] = [[/大後天/, 3], [/後天/, 2], [/明天|明日|明(?=晚|早)/, 1], [/今天|今日|今(?=晚|早)/, 0]];
  for (const [re, n] of words) if (re.test(rest)) {
    rest = rest.replace(re, " ");
    return { start: addDays(today, n), end, rest };
  }
  const w = rest.match(/(下下|下|這|本)?(?:個)?(?:週|周|星期|禮拜)([日天一二三四五六])/);
  if (w) {
    const target = "日天".includes(w[2]) ? 7 : CN.indexOf(w[2]) + 1;
    const now = weekday(today) || 7;
    const monday = addDays(today, 1 - now);
    const weeks = w[1] === "下下" ? 2 : w[1] === "下" ? 1 : 0;
    start = addDays(monday, weeks * 7 + target - 1);
    if (!w[1] && start < today) start = addDays(start, 7);
    rest = rest.replace(w[0], " ");
  }
  return { start, end, rest };
}

function takeTime(text: string) {
  const one = "(?:(凌晨|早上|上午|中午|下午|傍晚|晚上|晚|早)\\s*)?(?:(\\d{1,2})\\s*[:：]\\s*(\\d{2})|(\\d{1,2}|十[一二]?|[一二兩三四五六七八九])\\s*點(?:\\s*(半|\\d{1,2})\\s*分?)?)\\s*(am|pm|AM|PM)?";
  const re = new RegExp(`${one}(?:\\s*[-–~～至到]\\s*${one})?`);
  const m = text.match(re);
  if (!m) return { start: null, end: null, rest: text };
  const conv = (g: (string | undefined)[], inherit?: string) => {
    const [period, h1, m1, h2, m2, ap] = g;
    if (h1 === undefined && h2 === undefined) return null;
    let h = h1 !== undefined ? Number(h1) : toNum(h2!);
    const mi = m1 !== undefined ? Number(m1) : m2 === "半" ? 30 : m2 ? Number(m2) : 0;
    const p = period ?? inherit;
    if ((p && (PM.test(p) || p === "晚") || ap?.toLowerCase() === "pm") && h < 12) h += 12;
    if (p === "中午" && h < 11) h += 12;
    if ((p === "凌晨" || ap?.toLowerCase() === "am") && h === 12) h = 0;
    return h < 24 && mi < 60 ? `${pad(h)}:${pad(mi)}` : null;
  };
  const start = conv(m.slice(1, 7));
  if (!start) return { start: null, end: null, rest: text };
  return { start, end: conv(m.slice(7, 13), m[1]), rest: text.replace(m[0], " ") };
}

const clean = (s: string) => s.replace(/\s+/g, " ").replace(/^[\s,，、。:：]+|[\s,，、。:：]+$/g, "").trim();

export function parseQuick(input: string, today: string, known: Person[] = []): ParsedEntry {
  const d = takeDate(input, today);
  const t = takeTime(d.rest);
  let rest = clean(t.rest);
  const out: ParsedEntry = {
    type: "todo", title: "", startDate: d.start, endDate: d.end ?? d.start, startTime: t.start, endTime: t.end,
    location: "", people: [], category: "其他", items: [], partySize: null,
  };

  const party = rest.match(/(\d{1,2}|[一二兩三四五六七八九十])\s*(?:個人|人|位)/);
  if (party) out.partySize = toNum(party[1]);

  // 採買：「買牛奶、雞蛋、衛生紙」
  const buy = rest.match(/^(?:去)?(?:採買|購買|採購|買)\s*[:：]?\s*(.+)$/);
  if (buy && /[、,，]/.test(buy[1])) {
    out.type = "shopping";
    out.title = "採買清單";
    out.category = "生活";
    out.items = buy[1].split(/[、,，]|和|跟/).map(clean).filter(Boolean).map((s) => {
      const q = s.match(/^(.*?)\s*[x×*]?\s*(\d+\s*[^\d\s]{0,2})$/);
      return q && q[1] ? { name: clean(q[1]), quantity: clean(q[2]) } : { name: s, quantity: "1" };
    });
    return out;
  }

  // 預約訂位
  if (/訂位|預約|預訂|訂餐廳/.test(rest)) {
    out.type = "reservation";
    if (party) rest = rest.replace(party[0], " ");
    out.title = clean(rest.replace(/訂位|預約|預訂|訂/g, " ")) || clean(input);
    out.category = "生活";
    return out;
  }

  // 同行者：「跟媽媽去…」「和小美、阿明吃…」
  const withRe = /(?:^|\s|[，,])?(?:跟|和|與|約)\s*([^\s，,]{1,16}?)\s*(?:一起|有約|約在|約(?!會)|去|到|吃|看|逛|在|喝|參加|(?=\s|$))/;
  const byName = [...known].flatMap((p) => [p.name, p.nickname]).filter(Boolean).sort((a, b) => b.length - a.length);
  const w = rest.match(withRe);
  if (w) {
    out.people = w[1].split(/[、和跟與]/).map(clean).filter(Boolean);
    const keep = w[0].match(/(吃|看|逛|喝|參加)$/)?.[1] ?? (/(去|到|在)$/.test(w[0]) ? "去" : "");
    rest = clean(rest.replace(w[0], ` ${keep}`));
  } else {
    out.people = byName.filter((n) => rest.includes(`跟${n}`) || rest.includes(`和${n}`));
    for (const n of out.people) rest = clean(rest.replace(new RegExp(`[跟和]${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`), " "));
  }

  // 地點：@地點、「在○○」、或文字裡出現的常見地名
  const at = rest.match(/[@＠]\s*(\S+)/) ?? rest.match(/(?:^|\s)在\s*(\S{2,12}?)(?=\s|吃|看|逛|喝|參加|$)/);
  if (at) {
    out.location = clean(at[1]);
    rest = clean(rest.replace(at[0], " "));
  } else {
    out.location = PLACES.find((p) => rest.includes(p)) ?? "";
  }

  out.title = clean(rest.replace(/^(?:去|到|參加)\s*/, "")) || (out.people.length ? `和${out.people.join("、")}有約` : out.location || clean(input));

  const category =
    /路跑|馬拉松|健身|瑜[珈伽]|爬山|登山|球|游泳/.test(rest) ? "運動"
    : /旅行|旅遊|出國|飛機|住宿|露營/.test(rest) ? "旅行"
    : /展|演唱會|音樂會|電影|市集|博覽會|表演|活動|婚/.test(rest) ? "活動"
    : /聚餐|聚會|吃飯|吃|喝|生日/.test(rest) ? "聚會"
    : /會議|開會|面試/.test(rest) ? "工作" : null;
  if (category || out.people.length || (d.end && d.end !== d.start) || t.end) {
    out.type = "event";
    out.category = category ?? "聚會";
  } else {
    out.category = /洗|掃|整理|打掃|倒垃圾/.test(rest) ? "家務" : /繳|匯款|帳單/.test(rest) ? "財務" : "生活";
  }
  return out;
}
