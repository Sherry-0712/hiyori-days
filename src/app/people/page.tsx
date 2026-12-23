"use client";
import { Companion } from "@/components/companion";
import { Camera, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { EventRow } from "@/components/agenda-row";
import { useFeedback } from "@/components/layout/feedback";
import { Button, Empty, Field, PageTitle, Sheet } from "@/components/ui/kit";
import { type AgendaItem, agenda } from "@/lib/agenda";
import { addDays, formatDate } from "@/lib/date";
import { useData, useToday } from "@/lib/hooks";
import { newId } from "@/lib/id";
import { deletePerson, savePerson } from "@/lib/store/actions";
import type { Person } from "@/lib/types";

const TINT = ["bg-sage-soft", "bg-butter-soft", "bg-coral-soft", "bg-haze-soft"];

function Avatar({ p, className = "size-14 text-xl" }: { p: Person; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return p.avatar ? <img src={p.avatar} alt="" className={`shrink-0 rounded-full object-cover ${className}`} />
    : <span aria-hidden className={`grid shrink-0 place-items-center rounded-full font-story font-bold ${TINT[(p.name.codePointAt(0) ?? 0) % 4]} ${className}`}>{[...(p.nickname || p.name)][0] ?? "?"}</span>;
}

/** 頭像在裝置上縮成 160px 再存，不會上傳原圖。 */
async function shrink(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const c = document.createElement("canvas");
  c.width = c.height = 160;
  const s = Math.min(img.width, img.height);
  c.getContext("2d")!.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 160, 160);
  return c.toDataURL("image/jpeg", 0.8);
}

export default function PeoplePage() {
  const data = useData();
  const { today } = useToday();
  const { toast, attempt } = useFeedback();
  const [viewId, setView] = useState<string | null>(null);
  const [edit, setEdit] = useState<Person | null>(null);
  const [error, setError] = useState("");
  const all = agenda({ ...data, tasks: [] }, "2000-01-01", addDays(today, 730));
  const of = (id: string) => { const list = all.filter((i) => i.personIds.includes(id)); return { future: list.filter((i) => i.end >= today), past: list.filter((i) => i.end < today).reverse() }; };
  const view = data.people.find((p) => p.id === viewId);
  const isNew = edit && !data.people.some((p) => p.id === edit.id);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!edit) return;
    if (!edit.name.trim()) { setError("請填姓名"); return; }
    if (attempt(() => savePerson({ ...edit, name: edit.name.trim(), nickname: edit.nickname.trim() }))) { setEdit(null); toast(isNew ? "已新增" : "已儲存"); }
  }
  const start = (p?: Person) => { setError(""); setView(null); setEdit(p ?? { id: newId(), name: "", nickname: "", note: "", avatar: null, createdAt: new Date().toISOString() }); };

  return (
    <>
      <PageTitle title="人物" companion={<Companion page="people" />}><Button onClick={() => start()}><Plus size={18} />新增人物</Button></PageTitle>
      {data.people.length === 0 ? <div className="page"><Empty title="還沒有人物" body="記下常見面的人，就能翻到和他一起做過的事。對方不需要安裝 App。" action={<Button onClick={() => start()}>新增人物</Button>} /></div> : (
        <ul className="grid gap-3 sm:grid-cols-2">{data.people.map((p) => { const { future, past } = of(p.id); return (
          <li key={p.id}><button type="button" onClick={() => setView(p.id)} className="page flex w-full items-center gap-4 p-4 text-left"><Avatar p={p} /><span className="min-w-0"><span className="block truncate font-story text-lg font-bold">{p.nickname || p.name}</span><span className="block text-sm text-ink-soft">{future[0] ? `下次：${formatDate(future[0].start, today)} ${future[0].title}` : past.length ? `一起做過 ${past.length} 件事` : "還沒有約"}</span></span></button></li>); })}</ul>
      )}
      <Sheet open={!!view} onClose={() => setView(null)} title={view?.nickname || view?.name || ""} footer={view && <Button variant="outline" className="flex-1" onClick={() => start(view)}>編輯資料</Button>}>
        {view && <><div className="flex items-center gap-4"><Avatar p={view} className="size-20 text-3xl" /><div><p className="font-medium">{view.name}</p>{view.note && <p className="whitespace-pre-wrap text-sm text-ink-soft">{view.note}</p>}</div></div>
          <Timeline title="接下來的約" items={of(view.id).future} empty="還沒有約，下次見面記得記下來。" />
          <Timeline title="一起做過的事" items={of(view.id).past} empty="見過面之後，會慢慢累積在這裡。" /></>}
      </Sheet>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={isNew ? "新增人物" : "編輯人物"} footer={<><Button variant="outline" onClick={() => setEdit(null)}>取消</Button><Button type="submit" form="person-form" className="flex-1">儲存</Button></>}>
        {edit && <form id="person-form" noValidate onSubmit={submit} className="space-y-4">
          <div className="flex items-center gap-4"><Avatar p={edit} className="size-20 text-3xl" />
            <label className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border-[1.5px] border-line px-4 has-focus-visible:outline-3"><Camera size={18} />選照片<input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { const avatar = await shrink(f); setEdit((x) => x && { ...x, avatar }); } catch { toast("這張圖片打不開，換一張試試", { error: true }); } }} /></label>
            {edit.avatar && <Button variant="ghost" onClick={() => setEdit({ ...edit, avatar: null })}>移除</Button>}</div>
          <Field label="姓名" error={error}><input className="field" maxLength={40} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
          <Field label="稱呼（可不填）" hint="行程上會優先顯示稱呼"><input className="field" maxLength={40} value={edit.nickname} onChange={(e) => setEdit({ ...edit, nickname: e.target.value })} /></Field>
          <Field label="備註"><textarea className="field min-h-20" maxLength={1000} placeholder="例如：不吃香菜" value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} /></Field>
          {!isNew && <Button variant="danger" className="w-full" onClick={() => attempt(() => { const undo = deletePerson(edit.id); setEdit(null); toast(`刪除了「${edit.name}」，行程會保留`, { undo: () => attempt(undo) }); })}><Trash2 size={18} />刪除人物</Button>}
        </form>}
      </Sheet>
    </>
  );
}

function Timeline({ title, items, empty }: { title: string; items: AgendaItem[]; empty: string }) {
  return <section className="mt-5"><h3 className="mb-1">{title}{items.length > 0 && <span className="ml-1.5 text-sm text-ink-soft">{items.length}</span>}</h3>{items.length ? <ul className="-mx-4 divide-y divide-line">{items.slice(0, 50).map((i) => <li key={i.key}><EventRow item={i} showDate /></li>)}</ul> : <p className="text-sm text-ink-soft">{empty}</p>}</section>;
}
