import type { Metadata } from "next";
import Link from "next/link";
import { Empty } from "@/components/ui/kit";

export const metadata: Metadata = { title: "目前離線" };
export default function OfflinePage() {
  return <div className="grid min-h-[80dvh] place-items-center"><Empty title="現在沒有網路" body="這一頁還沒存到手機裡。你的資料都還在，回到今日就能繼續使用。" action={<Link href="/" className="grid min-h-11 place-items-center rounded-xl bg-sage px-5 font-medium">回到今日</Link>} /></div>;
}
