"""把定案圖批次放進專案：建築去背＋夜晚亮燈版、場景裁邊＋四季夜晚版。"""
import re, subprocess, sys, tempfile, pathlib
import cv2, numpy as np
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parents[2]; OUT = ROOT / "public/assets"
HERE = pathlib.Path(__file__).parent
# 會亮的地方（原圖 1024 座標）：x0,y0,x1,y1,牆面；f=正面往右下斜、s=側面往右上斜
LIGHTS = {
 "house-starter": [(421,592,484,662,"f"),(638,568,711,640,"s"),(370,597,389,623,"n")],
 "building-store": [(300,548,350,640,"f"),(402,560,519,672,"f"),(630,536,674,622,"s"),(770,500,809,570,"s"),(589,552,607,584,"n")],
 "building-garden": [(400,530,449,604,"f"),(638,490,684,588,"s")],
 "building-cafe": [(230,546,320,646,"f"),(352,568,407,670,"f"),(436,566,530,688,"f"),(606,558,649,678,"s"),(724,506,810,632,"s")],
 "building-library": [(272,446,305,538,"f"),(406,468,443,558,"f"),(420,672,457,772,"f"),(594,464,633,568,"s"),(734,422,769,516,"s"),(594,650,633,763,"s"),(734,600,769,703,"s"),(235,648,257,684,"n")],
 "building-plaza": [],
 "building-flower-shop": [(270,508,313,608,"f"),(356,540,408,630,"f"),(450,572,510,645,"f"),(608,542,656,628,"s"),(740,494,787,572,"s"),(666,342,699,400,"s")],
}
def building(src, bid):
    t = tempfile.mktemp(".png")
    log = subprocess.run([sys.executable, HERE / "cutout.py", src, t], capture_output=True, text=True, check=True).stdout
    x0, y0 = map(int, re.search(r"裁切起點 (\d+) (\d+)", log).groups()); k = float(re.search(r"縮放 ([\d.]+)", log)[1])
    im = Image.open(t).convert("RGBA"); im.save(OUT / f"buildings/{bid}.webp", quality=88, method=6)
    a = np.array(im).astype(np.float32); rgb = a[..., :3]; h, w = a.shape[:2]
    m = np.zeros((h, w), np.float32)
    for (l, u, r, d, side) in LIGHTS[bid]:
        s = {"f": .17, "s": -.2, "n": 0}[side] * (r - l) / 2
        cv2.fillPoly(m, [np.round((np.array([(l, u - s), (r, u + s), (r, d + s), (l, d - s)]) - [x0, y0]) * k).astype(int)], 1)
    R, G, B = rgb[..., 0], rgb[..., 1], rgb[..., 2]; lum = rgb.mean(2)
    pane = cv2.GaussianBlur((m * (~((G > R + 5) & (G > B + 5)) & (lum > 70))).astype(np.float32), (0, 0), .8)[..., None]
    n = rgb * [.62, .68, .78] + [2, 5, 12]
    n = n * (1 - pane) + np.array([255, 214, 132]) * (.3 + .74 * np.clip(lum / 205, 0, 1))[..., None] * pane
    n += cv2.GaussianBlur(m, (0, 0), 24)[..., None] * np.array([115, 75, 24])
    a[..., :3] = np.clip(n, 0, 255); Image.fromarray(a.astype(np.uint8)).save(OUT / f"buildings/{bid}-night.webp", quality=88, method=6)
def load(src):
    im = Image.open(src).convert("RGB"); w, h = im.size; c = .018
    return np.array(im.crop((int(w * c), int(h * c), int(w * (1 - c)), int(h * (1 - c)))).resize((1200, 1500), Image.LANCZOS)).astype(np.float32)
def scenes(day, night, seasons, initial):
    save = lambda x, n: Image.fromarray(np.clip(x, 0, 255).astype(np.uint8)).save(OUT / f"town/{n}.webp", quality=82, method=6)
    D, N = load(day), load(night); save(D, "town-main-day"); save(N, "town-main-night"); save(load(initial), "town-initial")
    ratio = cv2.GaussianBlur((N + 8) / (D + 8), (0, 0), 7)
    sky = np.clip((330 - np.arange(1500)) / 60, 0, 1)[:, None, None]           # 天空直接用夜景原圖
    for n, src in seasons.items():
        S = load(src); save(S, f"town-main-{n}"); save((S * np.clip(ratio, 0, 1.1)) * (1 - sky) + N * sky, f"town-main-{n}-night")
U = "/mnt/user-data/uploads/%s-image.png"
if __name__ == "__main__":
    for i, b in zip(["d5725fbf", "99367d84", "a718afa5", "90b746da", "c28239eb", "154478ea"], LIGHTS): building(U % i, b)
    scenes(U % "dcdd8941", U % "e721b0da", dict(spring=U % "77f811d4", summer=U % "16418b2e", autumn=U % "bff2f300", winter=U % "0a2370c2"), U % "910837e1")
