/** 把生圖工具產出的圖整理成可直接放進專案的 PNG：去掉外圍白底、裁掉空白、縮到合理大小。全程在瀏覽器內完成。 */
export async function prepareImage(file: File, transparent: boolean, tolerance: number): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const max = transparent ? 1024 : 1600;
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  let c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(bmp, 0, 0, w, h);
  if (transparent) {
    const img = g.getImageData(0, 0, w, h);
    const box = clearBackground(img.data, w, h, tolerance);
    g.putImageData(img, 0, 0);
    if (box) {
      const t = document.createElement("canvas");
      t.width = box.w; t.height = box.h;
      t.getContext("2d")!.drawImage(c, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
      c = t;
    }
  }
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("無法輸出圖片"))), "image/png"));
}

/** 從四邊往內擴散，只清掉和外圍相連的淺色，主體裡的白色會保留。 */
export function clearBackground(px: Uint8ClampedArray, w: number, h: number, tolerance: number) {
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  const whiteness = (p: number) => 255 - Math.min(px[p * 4], px[p * 4 + 1], px[p * 4 + 2]);
  const push = (p: number) => { if (!seen[p] && (px[p * 4 + 3] === 0 || whiteness(p) <= tolerance)) { seen[p] = 1; stack.push(p); } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (stack.length) {
    const p = stack.pop()!, x = p % w;
    if (x > 0) push(p - 1);
    if (x < w - 1) push(p + 1);
    if (p >= w) push(p - w);
    if (p < w * (h - 1)) push(p + w);
  }
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let p = 0; p < w * h; p++) {
    if (seen[p]) { px[p * 4 + 3] = 0; continue; }
    const x = p % w, y = (p / w) | 0;
    // 邊緣殘留的淡白色改成半透明，避免一圈白邊
    if ((x > 0 && seen[p - 1]) || (x < w - 1 && seen[p + 1]) || (y > 0 && seen[p - w]) || (y < h - 1 && seen[p + w])) px[p * 4 + 3] = Math.min(255, 90 + whiteness(p) * 2);
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
