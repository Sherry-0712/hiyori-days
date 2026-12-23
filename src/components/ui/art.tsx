import files from "@/data/asset-files.json";

const real = files.files as Record<string, string>;
const placeholder = files.placeholders as Record<string, string>;

/** 有正式圖就用正式圖，沒有才用暫代圖；都沒有則回傳 null，絕不引用不存在的路徑。 */
export function artSrc(id: string, night = false): string | null {
  return (night && real[`${id}-night`]) || real[id] || (night && placeholder[`${id}-night`]) || placeholder[id] || null;
}
export const hasRealArt = (id: string) => id in real;

export function Art({ id, alt = "", className = "", night = false }: { id: string; alt?: string; className?: string; night?: boolean }) {
  const src = artSrc(id, night);
  if (!src) return <span className={`inline-grid place-items-center rounded-xl bg-sage-soft text-xs text-ink-soft ${className}`}>{alt}</span>;
  // 素材是固定大小的本機檔案，直接用 <img>，離線快取也比較單純
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} draggable={false} className={`object-contain ${className}`} />;
}
