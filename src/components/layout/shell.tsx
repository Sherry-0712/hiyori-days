"use client";
import { Backpack, Bell, BookOpen, CalendarDays, CloudOff, ListChecks, type LucideIcon, Plus, RefreshCw, Settings, Sun, TreeDeciduous, TriangleAlert, UsersRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { formatDate, zonedParts } from "@/lib/date";
import { useData, useNow, useStore, useToday } from "@/lib/hooks";
import { dueReminders } from "@/lib/reminders";
import { addNotifications, markNotificationsRead } from "@/lib/store/actions";
import { store } from "@/lib/store/store";
import { EntryProvider, useEntry } from "../entry/entry-provider";
import { Login } from "../login";
import { Art } from "../ui/art";
import { Button, Empty, IconButton, Loading, Sheet } from "../ui/kit";
import { RestWatcher } from "../town/rest";
import { AchievementWatcher } from "./achievement-watcher";
import { MailboxProvider } from "./mailbox";
import { Welcome } from "./welcome";
import { FeedbackProvider, useFeedback } from "./feedback";

const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/town", label: "小鎮", icon: TreeDeciduous }, { href: "/tasks", label: "任務", icon: ListChecks }, { href: "/calendar", label: "月曆", icon: CalendarDays },
  { href: "/inventory", label: "背包", icon: Backpack }, { href: "/review", label: "回顧", icon: BookOpen },
];
/** 不需要使用者資料的頁面 */
const STANDALONE = ["/design", "/offline"];

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const standalone = STANDALONE.some((p) => path.startsWith(p));
  useEffect(() => {
    store.start();
    // 安裝事件通常在打開設定頁之前就發生，先留著
    addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); (window as { hiyoriInstall?: Event }).hiyoriInstall = e; });
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => { /* 沒有離線功能，其他照常 */ });
  }, []);
  if (standalone) return <FeedbackProvider><main className="mx-auto min-h-dvh max-w-6xl px-4 pb-16 pt-[max(16px,env(safe-area-inset-top))]">{children}</main></FeedbackProvider>;
  return <FeedbackProvider><Gate path={path}>{children}</Gate></FeedbackProvider>;
}

function Gate({ path, children }: { path: string; children: ReactNode }) {
  const s = useStore();
  if (s.status === "signed-out") return <Login />;
  if (s.status === "error") return <ErrorPanel />;
  if (s.status === "loading" || !s.data) return <Frame path={path}><Loading /></Frame>;
  return <EntryProvider><MailboxProvider><Reminders /><AchievementWatcher /><RestWatcher /><Welcome /><Frame path={path} ready>{children}</Frame></MailboxProvider></EntryProvider>;
}

function Frame({ path, ready, children }: { path: string; ready?: boolean; children: ReactNode }) {
  return (
    <div className="md:flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-card focus:px-4 focus:py-2">跳到內容</a>
      <aside className="woodgrain sticky top-0 hidden h-dvh w-52 shrink-0 flex-col gap-1 border-r border-wood/50 p-4 md:flex">
        <Brand />
        <nav aria-label="主要導覽" className="mt-5 grid gap-1">
          {[{ href: "/", label: "今日", icon: Sun }, ...NAV].map((n) => <Link key={n.href} href={n.href} aria-current={path === n.href ? "page" : undefined} className={`flex min-h-12 items-center gap-3 rounded-xl px-3.5 ${path === n.href ? "bg-card font-semibold shadow-sm" : "hover:bg-card/50"}`}><n.icon size={20} />{n.label}</Link>)}
        </nav>
        <p className="mt-auto font-story text-sm leading-relaxed text-wood-deep">把平凡的每一天，<br />過成喜歡的模樣。</p>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 bg-bg/92 px-3 pt-[env(safe-area-inset-top)] backdrop-blur md:justify-end md:px-6">
          <div className="md:hidden"><Brand home={path === "/"} /></div>
          <div className="flex items-center">{ready && <NotificationBell />}
            <Link href="/people" aria-label="人物" title="人物" aria-current={path === "/people" ? "page" : undefined} className="grid size-11 place-items-center rounded-full text-ink-soft hover:bg-sage-soft aria-[current=page]:bg-sage-soft"><UsersRound size={21} /></Link>
            <Link href="/settings" aria-label="設定" title="設定" aria-current={path === "/settings" ? "page" : undefined} className="grid size-11 place-items-center rounded-full text-ink-soft hover:bg-sage-soft aria-[current=page]:bg-sage-soft"><Settings size={21} /></Link>
          </div>
        </header>
        <SyncBanner />
        <main id="main" className="mx-auto max-w-5xl px-4 pb-[calc(156px+env(safe-area-inset-bottom))] pt-2 md:px-8 md:pb-24">{children}</main>
      </div>
      {ready && ["/", "/tasks", "/calendar"].includes(path) && <AddButton />}
      <nav aria-label="主要導覽" className="woodgrain fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-wood/60 px-1 pb-[env(safe-area-inset-bottom)] md:hidden">
        {NAV.map((n) => {
          const on = path === n.href;
          return <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined} className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs ${on ? "font-bold" : "text-[#6b5c4a]"}`}><span className={`grid h-8 w-13 place-items-center rounded-full transition ${on ? "bg-card shadow-sm" : ""}`}><n.icon size={21} /></span>{n.label}</Link>;
        })}
      </nav>
    </div>
  );
}

function Brand({ home }: { home?: boolean }) {
  return (
    <Link href="/" aria-label="日和町，回到今日" className="flex min-h-13 items-center gap-1.5">
      <Art id="house-starter" className="h-10 w-11" />
      <span className="font-story text-lg font-bold leading-tight">{home === false ? <>今日<span className="block text-[11px] font-normal text-ink-soft">回到首頁</span></> : <>日和町<span className="block text-[11px] tracking-wide text-ink-soft">Hiyori Days</span></>}</span>
    </Link>
  );
}

function AddButton() {
  const { add } = useEntry();
  return <button type="button" onClick={() => add()} className="fixed bottom-[calc(78px+env(safe-area-inset-bottom))] right-4 z-30 flex h-14 items-center gap-1.5 rounded-full bg-sage-deep pl-4 pr-5 font-semibold text-white shadow-[0_8px_20px_-8px_rgb(60_80_50/0.9)] transition active:scale-95 md:bottom-8 md:right-8"><Plus size={22} />新增</button>;
}

function SyncBanner() {
  const s = useStore();
  const [show, setShow] = useState(false);
  if (s.failed.length) return (
    <>
      <button type="button" onClick={() => setShow(true)} className="mx-4 mb-2 flex w-[calc(100%-2rem)] items-center gap-2 rounded-xl bg-coral-soft px-3 py-2 text-left text-sm text-coral-deep"><TriangleAlert size={17} className="shrink-0" />有 {s.failed.length} 筆變更雲端沒有接受，點開看原因</button>
      <Sheet open={show} onClose={() => setShow(false)} title="沒有同步成功的變更" footer={<><Button variant="danger" onClick={() => { store.dismissFailed(); setShow(false); }}>放棄這些變更</Button><Button className="flex-1" onClick={() => { store.retryFailed(); setShow(false); }}>再試一次</Button></>}>
        <ul className="divide-y divide-line">{s.failed.map((f) => <li key={f.op.id} className="py-2"><p>{f.op.label}</p><p className="break-words text-sm text-ink-soft">{f.reason}</p></li>)}</ul>
      </Sheet>
    </>
  );
  if (!s.online) return <p role="status" className="mx-4 mb-2 flex items-center gap-2 rounded-xl bg-haze-soft px-3 py-2 text-sm"><CloudOff size={17} className="shrink-0" />{s.mode === "demo" ? "目前離線。資料存在這台裝置，可以照常使用。" : s.pending ? `目前離線，${s.pending} 筆變更已存在這台裝置，連線後會自動同步。` : "目前離線，變更會先存在這台裝置。"}</p>;
  if (s.mode === "cloud" && s.pending > 0) return <p role="status" className="mx-4 mb-2 flex items-center gap-2 px-3 text-sm text-ink-soft"><RefreshCw size={14} className="motion-safe:animate-spin" />同步中，還有 {s.pending} 筆</p>;
  return null;
}

function NotificationBell() {
  const { notifications, profile } = useData();
  const { today } = useToday();
  const { editEvent, editTask } = useEntry();
  const [open, setOpen] = useState(false);
  const unread = notifications.filter((n) => !n.readAt).length;
  const list = [...notifications].sort((a, b) => b.fireAt.localeCompare(a.fireAt)).slice(0, 30);
  const close = () => { setOpen(false); if (unread) markNotificationsRead(); };
  return (
    <>
      <IconButton label={unread ? `提醒，${unread} 則未讀` : "提醒"} onClick={() => setOpen(true)}><Bell size={21} />{unread > 0 && <span aria-hidden className="absolute right-1.5 top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-coral-deep px-1 text-[11px] font-bold text-white">{unread}</span>}</IconButton>
      <Sheet open={open} onClose={close} title="提醒">
        {list.length === 0 ? <Empty art="ui-letter" small title="沒有新的信" body="在待辦或行程裡設定提醒，時間到了會送到這裡。" /> : (
          <ul className="divide-y divide-line">{list.map((n) => {
            const at = zonedParts(new Date(n.fireAt), profile.timezone);
            return <li key={n.id}><button type="button" className="flex w-full items-center gap-3 py-3 text-left" onClick={() => { close(); if (n.sourceType === "event") editEvent(n.sourceId); else editTask(n.sourceId); }}><Art id="ui-letter" className={`h-9 w-11 ${n.readAt ? "opacity-50" : ""}`} /><span className="min-w-0"><span className="block font-medium">{n.title}</span><span className="block text-sm text-ink-soft">{n.body}</span></span><span className="ml-auto shrink-0 text-[13px] text-ink-soft">{at.date === today ? at.time : formatDate(at.date, today)}</span></button></li>;
          })}</ul>
        )}
      </Sheet>
    </>
  );
}

/** App 開著時負責跳提醒；同時送系統通知（有開權限的話）。 */
function Reminders() {
  const now = useNow();
  const data = useData();
  const { toast } = useFeedback();
  useEffect(() => {
    const due = dueReminders(data, now);
    if (!due.length) return;
    try { addNotifications(due); } catch { return; }
    toast(`提醒：${due.map((n) => n.title).join("、")}`);
    if ("Notification" in window && Notification.permission === "granted")
      void navigator.serviceWorker?.getRegistration().then((reg) => due.forEach((n) => reg?.showNotification(n.title, { body: n.body, icon: "/icons/icon-192.png", tag: n.dedupeKey })));
  }, [now, data, toast]);
  return null;
}

function ErrorPanel() {
  const s = useStore();
  const { confirm } = useFeedback();
  const download = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([store.rawBackup()], { type: "application/json" })); a.download = "hiyori-backup-raw.json"; a.click(); };
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center p-6">
      <Empty title="資料沒有順利打開" body={s.error ?? ""} action={<>
        <Button onClick={() => location.reload()}>再試一次</Button>
        {s.mode === "demo" ? <><Button variant="outline" onClick={download}>下載備份</Button><Button variant="danger" onClick={async () => { if (await confirm({ title: "重新開始", body: "會清掉這台裝置上的日和町資料，沒辦法復原。建議先下載備份。", confirm: "清掉並重新開始", danger: true })) store.resetDemo(); }}>重新開始</Button></> : <Button variant="outline" onClick={() => store.setMode("demo")}>改存在這台裝置</Button>}
      </>} />
    </main>
  );
}
