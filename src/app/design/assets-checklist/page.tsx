"use client";
import { Check, Copy, Download, Search, WandSparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useFeedback } from "@/components/layout/feedback";
import { artSrc, hasRealArt } from "@/components/ui/art";
import { Button, Chip, Field, Sheet } from "@/components/ui/kit";
import source from "@/data/assets.json";
import { prepareImage } from "@/lib/image-tool";

const STATUS = { todo: "尚未生成", generating: "生成中", generated: "已生成", imported: "已匯入專案", integrated: "已完成整合" } as const;
type Status = keyof typeof STATUS;
type Asset = (typeof source.assets)[number];
interface Saved { status?: Status; checked?: boolean; prompt?: string }
const KEY = "hiyori:assets:v1";
const CATEGORIES = [...new Set(source.assets.map((a) => a.category))];

export default function AssetChecklist() {
  const { toast } = useFeedback();
  const [saved, setSaved] = useState<Record<string, Saved> | null>(null);
  const [cat, setCat] = useState("全部");
  const [q, setQ] = useState("");
  const [missing, setMissing] = useState(false);
  const [openId, setOpen] = useState<string | null>(null);
  const [zoom, setZoom] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => { try { setSaved(JSON.parse(localStorage.getItem(KEY) ?? "{}")); } catch { setSaved({}); } }, 0);
    return () => clearTimeout(t);
  }, []);
  const update = (id: string, p: Saved) => {
    const next = { ...saved, [id]: { ...saved?.[id], ...p } };
    try { localStorage.setItem(KEY, JSON.stringify(next)); setSaved(next); } catch { toast("儲存空間不足，沒有存下來", { error: true }); }
  };
  /** 檔案真的存在才可能是「已匯入／已整合」，不會把暫代圖算進去。 */
  const statusOf = (a: Asset): Status => {
    const s = saved?.[a.id]?.status;
    if (hasRealArt(a.id)) return s === "imported" || !a.inUse ? "imported" : "integrated";
    return s === "generating" || s === "generated" ? s : "todo";
  };
  const isDone = (a: Asset) => saved?.[a.id]?.checked ?? hasRealArt(a.id);
  const list = source.assets.filter((a) => (cat === "全部" || a.category === cat) && (!missing || !hasRealArt(a.id)) && `${a.name}${a.id}${a.usage}${a.prompt}`.toLowerCase().includes(q.trim().toLowerCase()));
  const done = source.assets.filter(isDone).length, total = source.assets.length, real = source.assets.filter((a) => hasRealArt(a.id)).length;
  const percent = Math.round((done / total) * 100);
  const cur = source.assets.find((a) => a.id === openId);
  const promptOf = (a: Asset) => saved?.[a.id]?.prompt ?? a.prompt;
  const copy = async (a: Asset) => { try { await navigator.clipboard.writeText(promptOf(a)); toast(`複製了「${a.name}」的 Prompt`); } catch { toast("瀏覽器不允許複製，請打開後手動選取", { error: true }); } };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-3xl">素材清單</h1><p className="mt-1 text-sm text-ink-soft">圖片放進 public/assets 對應路徑後重新部署，App 會自動改用正式圖。</p></div>
        <Link href="/settings" className="min-h-11 content-center text-sage-deep underline underline-offset-4">回到 App</Link>
      </div>
      <section className="page my-4 px-5 py-4">
        <div className="flex items-baseline justify-between gap-3"><p className="font-story text-lg font-bold">勾選完成 {done} / {total}</p><p className="font-story text-2xl font-bold tabular-nums">{percent}%</p></div>
        <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-sage" style={{ width: `${percent}%` }} /></div>
        <p className="mt-2 text-sm text-ink-soft">{real === total ? `${total} 張正式圖都到齊了。` : `專案裡有 ${real} 張正式圖，還缺 ${total - real} 張，缺的先用暫代圖。`}</p>
      </section>
      <div className="grid gap-3 md:grid-cols-[1fr_auto]">
        <label className="relative"><span className="sr-only">搜尋素材</span><Search size={18} className="absolute left-3 top-3.5 text-ink-soft" /><input type="search" className="field !pl-10" placeholder="搜尋名稱、用途或 Prompt" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <Chip active={missing} onClick={() => setMissing(!missing)} className="!min-h-11">只看還缺的</Chip>
      </div>
      <div className="scroll-hide -mx-4 my-3 flex gap-2 overflow-x-auto px-4">{["全部", ...CATEGORIES].map((c) => <Chip key={c} active={cat === c} onClick={() => setCat(c)}>{c}</Chip>)}</div>
      {list.length === 0 && <p className="page px-5 py-8 text-center text-ink-soft">沒有符合的素材，換個關鍵字試試。</p>}
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{list.map((a) => {
        const s = statusOf(a);
        return (
          <li key={a.id} className="page flex flex-col overflow-hidden">
            <button type="button" onClick={() => { setZoom(false); setOpen(a.id); }} aria-label={`打開${a.name}`} className="relative block"><Preview a={a} className="h-40" /></button>
            <div className="flex flex-1 flex-col p-4">
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h2 className="text-lg leading-tight">{a.name}</h2><p className="text-[13px] text-ink-soft">{a.category}，{a.usage}</p></div>
                <label className="grid size-11 shrink-0 place-items-center"><input type="checkbox" aria-label={`${a.name}已完成`} className="size-6 accent-[#5f7353]" checked={isDone(a)} onChange={(e) => update(a.id, { checked: e.target.checked })} /></label></div>
              <p className="mt-1 break-all text-[13px] text-ink-soft">{a.path}</p>
              <div className="mt-auto flex items-center gap-2 pt-3"><StatusSelect a={a} s={s} onChange={(v) => update(a.id, { status: v })} /><Button variant="soft" className="!px-3" onClick={() => copy(a)}><Copy size={16} />Prompt</Button></div>
            </div>
          </li>
        );
      })}</ul>

      <Sheet wide open={!!cur} onClose={() => setOpen(null)} title={cur?.name ?? ""} footer={cur && <Button className="flex-1" onClick={() => copy(cur)}><Copy size={18} />複製 Prompt</Button>}>
        {cur && <div className="space-y-4">
          <button type="button" className="block w-full" aria-label={zoom ? "縮小預覽" : "放大預覽"} onClick={() => setZoom(!zoom)}><Preview a={cur} className={zoom ? "h-[70dvh]" : "h-56"} /></button>
          <dl className="grid grid-cols-[5rem_1fr] gap-y-1 text-sm"><dt className="text-ink-soft">用途</dt><dd>{cur.usage}</dd><dt className="text-ink-soft">建議尺寸</dt><dd>{cur.size}</dd><dt className="text-ink-soft">檔案路徑</dt><dd className="break-all">public{cur.path}</dd><dt className="text-ink-soft">狀態</dt><dd>{STATUS[statusOf(cur)]}</dd></dl>
          <Field label="生成 Prompt" hint="修改會自動存在這台裝置"><textarea className="field min-h-72 !text-[15px] leading-relaxed" value={promptOf(cur)} onChange={(e) => update(cur.id, { prompt: e.target.value })} /></Field>
          {promptOf(cur) !== cur.prompt && <Button variant="ghost" onClick={() => update(cur.id, { prompt: undefined })}>還原成原本的 Prompt</Button>}
          <Prepare key={cur.id} a={cur} onDone={() => { if (!hasRealArt(cur.id)) update(cur.id, { status: "generated" }); }} />
        </div>}
      </Sheet>
    </>
  );
}

function Preview({ a, className }: { a: Asset; className: string }) {
  const src = artSrc(a.id) ?? (a.placeholder ? artSrc(a.placeholder) : null);
  return (
    <span className={`relative grid place-items-center overflow-hidden bg-sage-soft/50 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" className="absolute inset-0 size-full object-contain p-2" /> : <span className="grid size-[70%] place-items-center rounded-[28px_20px_30px_22px] border-2 border-dashed border-sage font-story text-ink-soft">{a.name}</span>}
      {!hasRealArt(a.id) && <span className="absolute left-2 top-2 rounded-full bg-card/95 px-2.5 py-0.5 text-xs text-ink-soft">{src && artSrc(a.id) ? "暫代圖" : "預留位置"}</span>}
    </span>
  );
}

function StatusSelect({ a, s, onChange }: { a: Asset; s: Status; onChange: (s: Status) => void }) {
  const real = hasRealArt(a.id);
  return <select aria-label={`${a.name}的狀態`} className="field !min-h-11 flex-1 !py-1 !text-[15px]" value={s} onChange={(e) => onChange(e.target.value as Status)}>{(Object.keys(STATUS) as Status[]).map((k) => <option key={k} value={k} disabled={real ? k !== "imported" && k !== "integrated" : k === "imported" || k === "integrated"}>{STATUS[k]}</option>)}</select>;
}

/** 去白底、裁切、命名，一次弄好再下載。 */
function Prepare({ a, onDone }: { a: Asset; onDone: () => void }) {
  const { toast } = useFeedback();
  const [file, setFile] = useState<File | null>(null);
  const [tol, setTol] = useState(18);
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const name = a.path.split("/").at(-1)!;
  async function run(f: File, t: number) {
    setBusy(true);
    try { const b = await prepareImage(f, a.transparent, t); setUrl((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(b); }); }
    catch { toast("這張圖片打不開，換一張試試", { error: true }); }
    setBusy(false);
  }
  return (
    <section className="rounded-2xl bg-butter-soft p-4">
      <h3 className="flex items-center gap-1.5"><WandSparkles size={18} />整理產好的圖</h3>
      <p className="mb-3 mt-1 text-sm text-ink-soft">{a.transparent ? "會去掉外圍白底、裁掉空白，並存成正確檔名。" : "會縮到適合的大小，並存成正確檔名。"}圖片只在你的裝置上處理。</p>
      <label className="inline-flex min-h-11 items-center rounded-xl bg-card px-4 font-medium shadow-sm has-focus-visible:outline-3">選擇圖片<input type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFile(f); void run(f, tol); } }} /></label>
      {busy && <p role="status" className="mt-2 text-sm">處理中…</p>}
      {url && file && <div className="mt-3 space-y-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="處理結果" className="mx-auto max-h-64 rounded-xl bg-[repeating-conic-gradient(#e4dcc9_0_25%,#fffdf8_0_50%)] bg-size-[20px_20px]" />
        {a.transparent && <label className="block text-sm">去背強度<input type="range" min={4} max={70} value={tol} className="mt-1 w-full accent-[#5f7353]" onChange={(e) => setTol(Number(e.target.value))} onPointerUp={() => void run(file, tol)} onKeyUp={() => void run(file, tol)} /></label>}
        <a href={url} download={name} onClick={onDone} className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-sage font-medium"><Download size={18} />下載 {name}</a>
        <p className="flex items-center gap-1 text-sm text-ink-soft"><Check size={15} />放到 public{a.path.slice(0, a.path.lastIndexOf("/"))} 資料夾</p>
      </div>}
    </section>
  );
}
