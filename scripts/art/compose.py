"""用定案素材拼出介面插畫的暫代版（正式圖放進 public/assets/ui 後會自動取代）。"""
import pathlib
from PIL import Image, ImageDraw, ImageFilter
A = pathlib.Path(__file__).resolve().parents[2] / "public/assets"
def art(n, h):
    im = Image.open(next(p for d in ("characters", "buildings", "items", "ui") for p in (A / d).glob(f"{n}.webp"))).convert("RGBA")
    return im.resize((round(im.width * h / im.height), h), Image.LANCZOS)
def scene(name, tint, parts, flags=False):
    W, H = 1200, 840; c = Image.new("RGBA", (W, H))
    w = Image.new("RGBA", (W, H), tint + (0,)); d = ImageDraw.Draw(w)
    d.ellipse((130, 110, 1070, 700), fill=tint + (150,)); d.ellipse((190, 90, 640, 460), fill=(241, 217, 157, 110)); d.ellipse((100, 640, 1100, 800), fill=(191, 204, 163, 235))
    r, g, b, al = w.split()                                     # 顏色與透明度分開暈染，邊緣才不會發黑
    base = Image.new("RGB", (W, H), tint); base.paste(w.convert("RGB"), (0, 0), al.point(lambda v: 255 if v else 0))
    soft = base.filter(ImageFilter.GaussianBlur(34)).convert("RGBA"); soft.putalpha(al.filter(ImageFilter.GaussianBlur(34))); c.alpha_composite(soft)
    if flags:
        d = ImageDraw.Draw(c); P = lambda t: ((1 - t) * 110 + t * 1090, 70 + 4 * t * (1 - t) * 110)
        d.line([P(i / 40) for i in range(41)], fill=(110, 94, 78, 200), width=4)
        for i in range(13):
            x, y = P((i + .5) / 13); d.polygon([(x - 25, y), (x + 25, y), (x, y + 50)], fill=[(217, 154, 132), (241, 217, 157), (168, 185, 155), (157, 180, 191)][i % 4] + (235,))
    for n, x, y, h in parts:
        im = art(n, h); c.alpha_composite(im, (round(x - im.width / 2), y - h))
    c.resize((900, 630), Image.LANCZOS).save(A / f"placeholder/{name}.webp", quality=86, method=6)
S, B, K = (198, 210, 180), (241, 217, 157), (232, 189, 176)
scene("ui-empty", S, [("furniture-bench", 780, 765, 260), ("character-hero-book", 450, 780, 600), ("decor-flower-patch", 960, 790, 130)])
scene("ui-task-complete", B, [("decor-flower-patch", 300, 780, 230), ("decor-flower-patch", 900, 780, 250), ("character-hero", 600, 795, 640)])
scene("ui-level-up", B, [("house-starter", 720, 780, 560), ("character-hero", 330, 795, 480)], True)
scene("ui-town-unlock", K, [("decor-lantern", 230, 780, 560), ("decor-mailbox", 960, 780, 400), ("character-hero", 600, 795, 620)])
scene("ui-reward", S, [("item-wood", 330, 770, 300), ("item-seed", 880, 780, 360), ("item-coin", 600, 780, 330)])
