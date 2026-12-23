"use client";
import { Companion } from "@/components/companion";
import { Download, Upload } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useFeedback } from "@/components/layout/feedback";
import { Button, Field, PageTitle, Toggle } from "@/components/ui/kit";
import { formatDate } from "@/lib/date";
import { useData, useLocalFlag, useStore, useToday } from "@/lib/hooks";
import { importData, saveProfile } from "@/lib/store/actions";
import { cloudConfigured, supabase } from "@/lib/store/cloud";
import { isAppData, store } from "@/lib/store/store";

interface InstallEvent extends Event { prompt: () => Promise<void> }

export default function SettingsPage() {
  const s = useStore();
  const { profile } = useData();
  const { today } = useToday();
  const { toast, attempt, confirm } = useFeedback();
  const [name, setName] = useState(profile.displayName);
  const [hero, setHero] = useState(profile.companionName ?? "");
  const [dev, setDev] = useLocalFlag("hiyori:dev");
  const [backup, setBackup] = useState<string | null>(() => { try { return localStorage.getItem("hiyori:last-backup"); } catch { return null; } });

  async function exportData() {
    const name = `hiyori-backup-${today}.json`;
    const file = new File([JSON.stringify(s.data, null, 2)], name, { type: "application/json" });
    // iPhone 加到主畫面後不一定能直接下載，改用分享選單存到「檔案」
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); }
      catch (e) { if ((e as Error).name !== "AbortError") toast("沒有匯出成功，請再試一次", { error: true }); return; }
    } else {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    }
    try { localStorage.setItem("hiyori:last-backup", today); } catch { /* 只影響提示文字 */ }
    setBackup(today);
  }
  async function importFile(f: File) {
    let data: unknown;
    try { data = JSON.parse(await f.text()); } catch { data = null; }
    if (!isAppData(data)) { toast("這不是日和町的備份檔", { error: true }); return; }
    const ok = await confirm(s.mode === "demo" ? { title: "還原備份", body: "會用備份檔取代這台裝置目前的全部資料。", confirm: "還原", danger: true } : { title: "匯入備份", body: "會加入任務、行程和人物。金幣與等級由伺服器計算，不會匯入。", confirm: "匯入" });
    if (ok && attempt(() => importData(data as Parameters<typeof importData>[0]))) toast("匯入完成");
  }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <PageTitle title="設定" companion={<Companion page="settings" />} />
      <section className="page p-5">
        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (attempt(() => saveProfile({ ...profile, displayName: name.trim() }))) toast("已儲存"); }}>
          <Field label="怎麼稱呼你" className="flex-1"><input className="field" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} /></Field><Button type="submit" disabled={name.trim() === profile.displayName}>儲存</Button>
        </form>
        <form className="mt-4 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (attempt(() => saveProfile({ ...profile, companionName: hero.trim() }))) toast("已儲存"); }}>
          <Field label="主角的名字" className="flex-1"><input className="field" maxLength={12} placeholder="日和" value={hero} onChange={(e) => setHero(e.target.value)} /></Field><Button type="submit" disabled={hero.trim() === (profile.companionName ?? "")}>儲存</Button>
        </form>
        <Field label="時區" className="mt-4" hint="「今天」和提醒時間都依這個時區計算">
          <select className="field" value={profile.timezone} onChange={(e) => attempt(() => saveProfile({ ...profile, timezone: e.target.value }))}>{[...new Set([profile.timezone, "Asia/Taipei", "Asia/Tokyo", "Asia/Seoul", "Asia/Hong_Kong", "Asia/Singapore", "Asia/Bangkok", "Europe/London", "Europe/Paris", "America/New_York", "America/Los_Angeles", "Australia/Sydney"])].map((z) => <option key={z}>{z}</option>)}</select>
        </Field>
      </section>
      <DeviceSection />
      <section className="page space-y-3 p-5">
        <h2 className="text-lg">資料</h2>
        <p className="text-sm leading-relaxed text-ink-soft">{s.mode === "demo" ? "所有內容都存在這台裝置，不需要帳號。清除網站資料或換手機前，請先匯出備份，再到新手機匯入。" : `已登入 ${s.email}，資料會同步到雲端。`}</p>
        <p className="text-sm">{backup ? `上次備份：${formatDate(backup, today)}` : "還沒有備份過"}</p>
        <div className="grid grid-cols-2 gap-2"><Button variant="outline" onClick={exportData}><Download size={18} />匯出備份</Button>
          <label className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-line text-[15px] font-medium has-focus-visible:outline-3"><Upload size={18} />匯入備份<input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void importFile(f); }} /></label></div>
        {s.mode === "demo" && <Button variant="danger" className="w-full" onClick={async () => { if (await confirm({ title: "全部重新開始", body: "會清掉目前所有任務、行程和小鎮進度，回到一開始的樣子，沒辦法復原。建議先匯出備份。", confirm: "清掉並重新開始", danger: true })) { store.resetDemo(); toast("已回到最初的樣子"); } }}>全部重新開始</Button>}
        {s.mode === "demo" && cloudConfigured && <Button className="w-full" onClick={() => store.setMode("cloud")}>登入雲端帳號</Button>}
        {s.mode === "cloud" && <Button variant="outline" className="w-full" onClick={async () => { if (!s.pending || await confirm({ title: "還有變更沒同步", body: `${s.pending} 筆變更會留在這台裝置，下次登入同一個帳號再同步。`, confirm: "登出" })) await supabase().auth.signOut({ scope: "local" }); }}>登出</Button>}
      </section>
      <section className="page p-5">
        <Toggle label="開發者模式" hint="顯示美術素材管理工具" checked={dev} onChange={setDev} />
        {dev && <Link href="/design/assets-checklist" className="mt-3 flex min-h-11 items-center justify-center rounded-xl bg-sage-soft font-medium">打開素材清單</Link>}
      </section>
    </div>
  );
}

function DeviceSection() {
  const { toast } = useFeedback();
  const [perm, setPerm] = useState<NotificationPermission | "unsupported" | null>(null);
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => { setPerm("Notification" in window ? Notification.permission : "unsupported"); setInstalled(matchMedia("(display-mode: standalone)").matches); setInstall((window as { hiyoriInstall?: InstallEvent }).hiyoriInstall ?? null); }, 0);
    const on = (e: Event) => { e.preventDefault(); setInstall(e as InstallEvent); };
    addEventListener("beforeinstallprompt", on);
    return () => { clearTimeout(t); removeEventListener("beforeinstallprompt", on); };
  }, []);
  return (
    <section className="page space-y-4 p-5">
      <div>
        <h2 className="text-lg">提醒通知</h2>
        <p className="mb-2 mt-1 text-sm leading-relaxed text-ink-soft">App 開著或在背景時會跳通知；完全關掉時不會，下次打開會補上錯過的。很重要的約，可以在行程裡按「加到手機行事曆」，讓手機提醒你。</p>
        {perm === "granted" ? <p className="text-sm text-sage-deep">通知已開啟</p> : perm === "denied" ? <p className="text-sm text-coral-deep">通知被封鎖了，請到瀏覽器或手機的設定裡允許。</p> : perm === "unsupported" ? <p className="text-sm text-ink-soft">這個瀏覽器不支援通知。iPhone 要先加到主畫面。</p> : <Button variant="soft" onClick={async () => { const p = await Notification.requestPermission(); setPerm(p); if (p === "granted") toast("通知已開啟"); }}>開啟通知</Button>}
      </div>
      <div className="border-t border-line pt-4">
        <h2 className="text-lg">放到手機桌面</h2>
        {installed ? <p className="mt-1 text-sm text-sage-deep">已經安裝了</p> : install ? <Button className="mt-2" onClick={() => void install.prompt()}>安裝日和町</Button> : <ul className="mt-1 space-y-1 text-sm leading-relaxed text-ink-soft"><li>iPhone：用 Safari 打開，點分享，再選「加入主畫面」。</li><li>Android：用 Chrome 打開，點右上選單，再選「安裝應用程式」。</li></ul>}
      </div>
    </section>
  );
}
