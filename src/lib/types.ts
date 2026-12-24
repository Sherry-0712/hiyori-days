/** 全 App 共用的資料型別。欄位名稱與資料庫 snake_case 欄位一一對應（見 store/cloud.ts）。 */

export type TaskKind = "todo" | "shopping" | "reservation";
export type TaskStatus = "open" | "done" | "cancelled";
export type Priority = "low" | "medium" | "high";
export type Difficulty = "easy" | "normal" | "complex" | "important";
export type Repeat = "none" | "daily" | "weekly" | "monthly" | "yearly";
export type ReservationStatus = "to_book" | "booked" | "cancelled" | "completed";

export interface Task {
  id: string;
  kind: TaskKind;
  /** 一般待辦＝任務名稱；採買＝清單名稱；預約＝店家名稱 */
  title: string;
  dueDate: string | null;
  dueTime: string | null;
  category: string;
  priority: Priority;
  difficulty: Difficulty;
  /** 「有獎勵設定的重要任務」：難度為重要時額外 +15 EXP */
  bonus: boolean;
  note: string;
  status: TaskStatus;
  completedAt: string | null;
  postponeCount: number;
  remindMinutes: number | null;
  repeat: Repeat;
  repeatUntil: string | null;
  /** 同一個重複任務的所有期數共用 */
  seriesId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskItem {
  id: string;
  taskId: string;
  name: string;
  quantity: string;
  note: string;
  checked: boolean;
  sortOrder: number;
}

export interface ReservationDetails {
  taskId: string;
  address: string;
  phone: string;
  partySize: number | null;
  status: ReservationStatus;
}

export interface CalendarEvent {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;
  allDay: boolean;
  location: string;
  category: string;
  note: string;
  bringItems: string;
  remindMinutes: number | null;
  repeat: Repeat;
  repeatUntil: string | null;
  excludedDates: string[];
  /** 雲端存在 event_participants（多對多），前端以 id 陣列呈現 */
  personIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Person {
  id: string;
  name: string;
  nickname: string;
  note: string;
  avatar: string | null;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  dedupeKey: string;
  title: string;
  body: string;
  sourceType: "task" | "event";
  sourceId: string;
  fireAt: string;
  readAt: string | null;
}

export interface Profile {
  displayName: string;
  /** 主角的名字，沒填就叫「日和」 */
  companionName?: string;
  timezone: string;
}

export interface PlayerStats {
  level: number;
  /** 目前等級內累積的 EXP */
  exp: number;
  totalExp: number;
  coins: number;
}

export interface TownBuilding {
  id: string;
  buildingTypeId: string;
  /** 0–100 的場景百分比座標，保留日後自由擺放、移動 */
  x: number;
  y: number;
  builtAt: string;
}

export interface TownDecoration {
  id: string;
  itemTypeId: string;
  slot: string;
  placedAt: string;
}

export interface FarmPlant {
  id: string;
  plot: number;
  cropId: string;
  plantedAt: string;
  matureAt: string;
  harvestedAt: string | null;
}

export type TransactionKind = "task" | "level" | "build" | "purchase" | "plant" | "harvest" | "favor";

export interface RewardTransaction {
  id: string;
  idempotencyKey: string;
  kind: TransactionKind;
  label: string;
  exp: number;
  coins: number;
  items: Record<string, number>;
  taskId: string | null;
  seriesId: string | null;
  rewardDay: string;
  createdAt: string;
}

/** 每日信件：打開的當下寫定內容，之後重看不會變 */
export interface Letter {
  id: string;
  letterDate: string;
  paragraphs: string[];
  readAt: string;
}

export interface WeeklyReview {
  id: string;
  /** 該週的星期一 */
  weekStart: string;
  note: string;
  createdAt: string;
}

export interface UnlockedAchievement {
  achievementId: string;
  unlockedAt: string;
}

export interface AppData {
  version: 1;
  profile: Profile;
  tasks: Task[];
  taskItems: TaskItem[];
  reservations: ReservationDetails[];
  events: CalendarEvent[];
  people: Person[];
  notifications: AppNotification[];
  stats: PlayerStats;
  inventory: Record<string, number>;
  buildings: TownBuilding[];
  decorations: TownDecoration[];
  plants: FarmPlant[];
  transactions: RewardTransaction[];
  letters: Letter[];
  weeklyReviews: WeeklyReview[];
  achievements: UnlockedAchievement[];
}
