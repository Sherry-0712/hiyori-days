"""把白底水彩圖去背：外圍淡彩與煙保留半透明，主體內的白色不動。
用法：python3 scripts/art/cutout.py 來源圖 輸出.png [最長邊=900]"""
import sys
import cv2, numpy as np
src, out = sys.argv[1:3]; size = int(sys.argv[3]) if len(sys.argv) > 3 else 900
im = cv2.imread(src)[:, :, :3].astype(np.float32); h, w = im.shape[:2]
b = 24; edge = np.concatenate([im[:b].reshape(-1, 3), im[-b:].reshape(-1, 3), im[:, :b].reshape(-1, 3), im[:, -b:].reshape(-1, 3)])
bg = np.median(edge, 0); noise = np.percentile(np.abs(edge - bg).max(1), 99.5)
d = cv2.GaussianBlur(np.maximum(bg - im, 0).max(2), (0, 0), .45)
opt = dict(x.split("=") for x in sys.argv if "=" in x)       # light=70 淡彩上限；holes=平均值,最低位置
light = (d < float(opt.get("light", 70))).astype(np.uint8)   # 可能是紙或淡彩
# keep=x:y:r,…（原圖座標）圈起來的白花不挖
keepout = np.zeros((h, w), np.uint8)
for c in filter(None, opt.get("keep", "").split(",")):
    x, y, r = map(int, c.split(":")); cv2.circle(keepout, (x, y), r, 1, -1)
def flood(m):
    _, lab = cv2.connectedComponents(m, connectivity=4)
    return np.isin(lab, np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) & (m > 0)
outer = flood(light)
narrow = flood(cv2.erode(light, np.ones((7, 7), np.uint8), borderValue=1))   # 真正的外圍，圈內也照挖
narrow = cv2.dilate(narrow.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
outer &= ~((keepout > 0) & ~narrow)
a = np.where(outer, np.clip((d - noise) / 46, 0, 1), 1.0)
if "holes" in opt:                                 # 椅背、欄杆這類被框住的空隙也挖空
    hmax, ymax = map(float, opt["holes"].split(","))
    near = cv2.GaussianBlur((bg - im).max(2), (0, 0), 2.0)
    _, hl, hs, _ = cv2.connectedComponentsWithStats(((near < float(opt.get("near", 9))) & ~outer).astype(np.uint8), connectivity=4)
    for i in range(1, len(hs)):
        r = hl == i
        if hs[i, 4] > float(opt.get("area", 120)):
            mean = float((bg - im)[r].mean()); hs[i, 4] > 120 and print("hole", hs[i][:5], round(mean, 1))
            if mean < hmax and hs[i, 1] < ymax and not (keepout[r] > 0).any():
                n = int(opt.get("grow", 5)); g = cv2.dilate(r.astype(np.uint8), np.ones((n, n), np.uint8)) > 0
                a = np.where(g, np.minimum(a, np.clip((d - noise) / 46, 0, 1)), a)
_, m, st, _ = cv2.connectedComponentsWithStats((a > .12).astype(np.uint8))  # 只留主體，去掉紙紋與飄散的煙
parts = "parts" in sys.argv                              # 第 4 個參數 parts：保留散落的小東西
keep = [i for i in range(1, len(st)) if st[i, 4] > 150] if parts else [1 + st[1:, 4].argmax()]
main = cv2.dilate(np.isin(m, keep).astype(np.uint8), np.ones((5, 5), np.uint8)); a = np.where(main > 0, a, 0)
rgb = np.clip((im - (1 - a[..., None]) * bg) / np.maximum(a[..., None], .08), 0, 255)
ys, xs = np.where(a > .05); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
r = np.dstack([rgb, a * 255])[y0:y1, x0:x1]
pm = r.copy(); pm[..., :3] *= pm[..., 3:] / 255; k = min(1, size / max(pm.shape[:2]))
pm = cv2.resize(pm, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
pm[..., :3] = pm[..., :3] * 255 / np.maximum(pm[..., 3:], 1)
cv2.imwrite(out, np.clip(pm, 0, 255).astype(np.uint8)); print(out, "裁切起點", x0, y0, "縮放", k, pm.shape, "bg", bg, "noise", noise)
