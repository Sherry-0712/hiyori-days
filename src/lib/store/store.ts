/**
 * 單一資料來源。Demo Mode 存在 localStorage；雲端模式先更新畫面與本機快取，
 * 再把操作放進可持久化的佇列送往 Supabase，所以斷線時不會遺失資料。
 */
import { demoData } from "../demo";
import { newId } from "../id";
import type { AppData } from "../types";
import { NetworkError, type Op, cloudConfigured, fetchAll, sendOp, supabase } from "./cloud";

export type OpInput = Op extends infer O ? (O extends Op ? Omit<O, "id"> : never) : never;
export type Mode = "demo" | "cloud";
export interface State {
  status: "loading" | "ready" | "signed-out" | "error";
  mode: Mode;
  data: AppData | null;
  error: string | null;
  email: string | null;
  online: boolean;
  syncing: boolean;
  pending: number;
  failed: { op: Op; reason: string }[];
}

const DEMO_KEY = "hiyori:demo:v1";
const MODE_KEY = "hiyori:mode";
const INITIAL: State = { status: "loading", mode: "demo", data: null, error: null, email: null, online: true, syncing: false, pending: 0, failed: [] };

export const deviceTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Taipei";

export function isAppData(v: unknown): v is AppData {
  const d = v as AppData;
  return !!d && d.version === 1 && !!d.stats && !!d.profile && !!d.inventory &&
    (["tasks", "taskItems", "reservations", "events", "people", "notifications", "buildings", "decorations", "plants", "transactions"] as const)
      .every((k) => Array.isArray(d[k]));
}

/** 補上舊版資料沒有的欄位，更新 App 後原本的紀錄照常能用。 */
export const normalize = (d: AppData): AppData => ({ ...d, letters: d.letters ?? [], weeklyReviews: d.weeklyReviews ?? [], achievements: d.achievements ?? [] });

class Store {
  private state = INITIAL;
  private listeners = new Set<() => void>();
  private started = false;
  private userId: string | null = null;
  private queue: Op[] = [];
  private flushing = false;
  private retry: ReturnType<typeof setTimeout> | undefined;

  getState = () => this.state;
  getServerState = () => INITIAL;
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  private set(p: Partial<State>) { this.state = { ...this.state, ...p }; this.listeners.forEach((l) => l()); }

  start() {
    if (this.started) return;
    this.started = true;
    this.set({ online: navigator.onLine });
    addEventListener("online", () => { this.set({ online: true }); void this.flush(); });
    addEventListener("offline", () => this.set({ online: false }));
    addEventListener("storage", (e) => { if (e.key === DEMO_KEY && this.state.mode === "demo") this.loadDemo(); });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && this.state.mode === "cloud") void this.flush(true); });
    let mode: Mode = cloudConfigured ? "cloud" : "demo";
    try { if (localStorage.getItem(MODE_KEY) === "demo") mode = "demo"; } catch { /* 讀不到就用預設 */ }
    this.set({ mode });
    // 請瀏覽器不要在空間不足時自動清掉這個網站的資料
    void navigator.storage?.persist?.().catch(() => false);
    if (mode === "demo") this.loadDemo(); else this.startCloud();
  }

  // ── Demo ──
  private loadDemo() {
    let raw: string | null;
    try { raw = localStorage.getItem(DEMO_KEY); }
    catch { this.set({ status: "error", error: "瀏覽器不允許儲存資料。請關閉無痕模式，或允許這個網站使用儲存空間。" }); return; }
    if (raw === null) {
      const data = demoData(deviceTimezone());
      try { localStorage.setItem(DEMO_KEY, JSON.stringify(data)); }
      catch { this.set({ status: "error", error: "這台裝置的儲存空間不足，資料無法保存。" }); return; }
      this.set({ status: "ready", data, error: null });
      return;
    }
    try {
      const data: unknown = JSON.parse(raw);
      if (!isAppData(data)) throw new Error();
      this.set({ status: "ready", data: normalize(data), error: null });
    } catch {
      this.set({ status: "error", error: "存在這台裝置的資料讀不出來。原始資料還留著，你可以先下載備份，再重新開始。" });
    }
  }
  rawBackup = () => localStorage.getItem(DEMO_KEY) ?? "";
  resetDemo(input: AppData = demoData(deviceTimezone())) {
    const data = normalize(input);
    localStorage.setItem(DEMO_KEY, JSON.stringify(data));
    this.set({ status: "ready", data, error: null });
  }

  setMode(mode: Mode) {
    localStorage.setItem(MODE_KEY, mode);
    // 需要整頁重新載入，換掉整個資料來源
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    location.assign("/");
  }

  // ── 雲端 ──
  private cacheKey = () => `hiyori:cloud:${this.userId}`;
  private queueKey = () => `hiyori:queue:${this.userId}`;

  private startCloud() {
    supabase().auth.onAuthStateChange((_event, session) => {
      const id = session?.user.id ?? null;
      if (id === this.userId && this.state.status !== "loading") return;
      this.userId = id;
      if (!id) { this.queue = []; this.set({ status: "signed-out", data: null, email: null, pending: 0, failed: [] }); return; }
      let data: AppData | null = null;
      let failed: State["failed"] = [];
      try {
        const cached: unknown = JSON.parse(localStorage.getItem(this.cacheKey()) ?? "null");
        if (isAppData(cached)) data = normalize(cached);
        const q = JSON.parse(localStorage.getItem(this.queueKey()) ?? "{}") as { queue?: Op[]; failed?: State["failed"] };
        this.queue = q.queue ?? [];
        failed = q.failed ?? [];
      } catch { this.queue = []; }
      this.set({ status: data ? "ready" : "loading", data, email: session?.user.email ?? null, pending: this.queue.length, failed, error: null });
      // 避免在 auth callback 內直接呼叫 supabase 造成鎖死
      setTimeout(() => void this.flush(true), 0);
    });
  }

  private saveQueue(failed = this.state.failed) {
    localStorage.setItem(this.queueKey(), JSON.stringify({ queue: this.queue, failed }));
    this.set({ pending: this.queue.length, failed });
  }

  flush = async (refresh = false): Promise<void> => {
    if (this.state.mode !== "cloud" || !this.userId || this.flushing) return;
    this.flushing = true;
    clearTimeout(this.retry);
    this.set({ syncing: true });
    const uid = this.userId;
    let sent = 0;
    try {
      while (this.queue.length && uid === this.userId) {
        const op = this.queue[0];
        try { await sendOp(op, uid); }
        catch (e) {
          if (e instanceof NetworkError) throw e;
          this.queue.shift();
          this.saveQueue([...this.state.failed, { op, reason: (e as Error).message }]);
          sent++;
          continue;
        }
        if (uid !== this.userId) return;
        this.queue.shift();
        sent++;
        this.saveQueue();
      }
      if (sent || refresh || !this.state.data) {
        const fresh = await fetchAll(deviceTimezone());
        // 讀取期間又有新操作時，丟掉這次結果，避免蓋掉畫面上的新內容
        if (uid === this.userId && this.queue.length === 0) {
          try { localStorage.setItem(this.cacheKey(), JSON.stringify(fresh)); } catch { /* 快取寫不進去時雲端仍是正本 */ }
          this.set({ status: "ready", data: fresh, error: null });
        }
      }
      this.set({ online: true });
    } catch (e) {
      const reason = (e as Error).message;
      if (!this.state.data) this.set({ status: "error", error: `連不上雲端資料：${reason}` });
      else this.set({ online: navigator.onLine && !(e instanceof NetworkError) });
      this.retry = setTimeout(() => void this.flush(), 15_000);
    } finally {
      this.flushing = false;
      this.set({ syncing: false });
      if (this.queue.length && this.state.online) setTimeout(() => void this.flush(), 0);
    }
  };

  dismissFailed() { this.saveQueue([]); }
  retryFailed() {
    this.queue.push(...this.state.failed.map((f) => f.op));
    this.saveQueue([]);
    void this.flush();
  }

  // ── 寫入 ──
  /** 套用一次變更並保存。寫入失敗會丟出錯誤，畫面維持原樣。 */
  commit<T extends { data: AppData; ops?: OpInput[] }>(change: (data: AppData) => T): T {
    if (!this.state.data) throw new Error("資料還在讀取，請稍候");
    let current = this.state.data;
    if (this.state.mode === "demo") {
      // 以儲存空間的最新內容為準，兩個分頁同時操作也不會重複領獎
      const latest: unknown = JSON.parse(localStorage.getItem(DEMO_KEY) ?? "null");
      if (isAppData(latest)) current = normalize(latest);
    }
    const result = change(current);
    const json = JSON.stringify(result.data);
    try {
      if (this.state.mode === "demo") localStorage.setItem(DEMO_KEY, json);
      else {
        // 先存佇列（這才是不能掉的部分），再存快取
        const next = [...this.queue, ...(result.ops ?? []).map((o) => ({ ...o, id: newId() }) as Op)];
        localStorage.setItem(this.queueKey(), JSON.stringify({ queue: next, failed: this.state.failed }));
        this.queue = next;
        try { localStorage.setItem(this.cacheKey(), json); } catch { /* 佇列已保存 */ }
      }
    } catch {
      throw new Error("儲存空間不足，這次的變更沒有存下來。可以到設定匯出備份並清掉一些資料。");
    }
    this.set({ data: result.data, pending: this.queue.length });
    if (this.state.mode === "cloud") void this.flush();
    return result;
  }
}

export const store = new Store();
