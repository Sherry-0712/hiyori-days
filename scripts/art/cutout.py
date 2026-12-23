"""把白底水彩圖去背：外圍淡彩與煙保留半透明，主體內的白色不動。
用法：python3 scripts/art/cutout.py 來源圖 輸出.png [最長邊=900]"""
import sys
import cv2, numpy as np
src, out = sys.argv[1:3]; size = int(sys.argv[3]) if len(sys.argv) > 3 else 900
im = cv2.imread(src)[:, :, :3].astype(np.float32); h, w = im.shape[:2]
b = 24; edge = np.concatenate([im[:b].reshape(-1, 3), im[-b:].reshape(-1, 3), im[:, :b].reshape(-1, 3), im[:, -b:].reshape(-1, 3)])
bg = np.median(edge, 0); noise = np.percentile(np.abs(edge - bg).max(1), 99.5)
d = cv2.GaussianBlur(np.maximum(bg - im, 0).max(2), (0, 0), .45)
light = (d < 70).astype(np.uint8)                      # 可能是紙或淡彩
_, lab = cv2.connectedComponents(light, connectivity=4)
outer = np.isin(lab, np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) & (light > 0)
a = np.where(outer, np.clip((d - noise) / 46, 0, 1), 1.0)
_, m, st, _ = cv2.connectedComponentsWithStats((a > .12).astype(np.uint8))  # 只留主體，去掉紙紋與飄散的煙
parts = len(sys.argv) > 4                              # 第 4 個參數 parts：保留散落的小東西
keep = [i for i in range(1, len(st)) if st[i, 4] > 150] if parts else [1 + st[1:, 4].argmax()]
main = cv2.dilate(np.isin(m, keep).astype(np.uint8), np.ones((5, 5), np.uint8)); a = np.where(main > 0, a, 0)
rgb = np.clip((im - (1 - a[..., None]) * bg) / np.maximum(a[..., None], .08), 0, 255)
ys, xs = np.where(a > .05); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
r = np.dstack([rgb, a * 255])[y0:y1, x0:x1]
pm = r.copy(); pm[..., :3] *= pm[..., 3:] / 255; k = min(1, size / max(pm.shape[:2]))
pm = cv2.resize(pm, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
pm[..., :3] = pm[..., :3] * 255 / np.maximum(pm[..., 3:], 1)
cv2.imwrite(out, np.clip(pm, 0, 255).astype(np.uint8)); print(out, "裁切起點", x0, y0, "縮放", k, pm.shape, "bg", bg, "noise", noise)
