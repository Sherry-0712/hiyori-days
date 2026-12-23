/** 掃描 public/assets，記下真正存在的圖片；App 只會引用這份清單裡的檔案。dev 與 build 前自動執行。 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
const { assets } = JSON.parse(readFileSync("src/data/assets.json", "utf8"));
const files = {};
const placeholders = {};
for (const a of assets) {
  const base = a.path.replace(/\.\w+$/, "");
  const hit = ["png", "webp", "jpg", "jpeg"].map((e) => `${base}.${e}`).find((p) => existsSync(`public${p}`));
  if (hit) files[a.id] = hit;
  const night = ["png", "webp"].map((e) => `${base}-night.${e}`).find((p) => existsSync(`public${p}`));
  if (night) files[`${a.id}-night`] = night;
  for (const id of new Set([a.placeholder, a.placeholder && `${a.placeholder}-night`]))
    if (id && existsSync(`public/assets/placeholder/${id}.webp`)) placeholders[id] = `/assets/placeholder/${id}.webp`;
}
mkdirSync("src/data", { recursive: true });
writeFileSync("src/data/asset-files.json", JSON.stringify({ files, placeholders }, null, 2) + "\n");
console.log(`圖片素材：正式 ${Object.keys(files).length} 張，暫代圖 ${Object.keys(placeholders).length} 張`);
