"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Companion } from "@/components/companion";
import { Badges } from "@/components/review/badges";
import { Overview } from "@/components/review/overview";
import { Weekly } from "@/components/review/weekly";
import { Loading, PageTitle, Segmented } from "@/components/ui/kit";

const TABS = [{ value: "overview", label: "總覽" }, { value: "week", label: "每週回顧" }, { value: "badges", label: "成就" }] as const;
type Tab = (typeof TABS)[number]["value"];

export default function ReviewPage() { return <Suspense fallback={<Loading />}><Review /></Suspense>; }

function Review() {
  const router = useRouter();
  const param = useSearchParams().get("tab");
  const tab: Tab = TABS.find((t) => t.value === param)?.value ?? "overview";
  return (
    <>
      <PageTitle title="回顧" companion={<Companion page="review" />} />
      <Segmented label="回顧內容" value={tab} options={TABS} onChange={(v) => router.replace(`/review?tab=${v}`, { scroll: false })} />
      <div className="mt-4">{tab === "overview" ? <Overview /> : tab === "week" ? <Weekly /> : <Badges />}</div>
    </>
  );
}
