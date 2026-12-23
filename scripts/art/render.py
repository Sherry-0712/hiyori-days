"""把 draw.js 的暫代插畫轉成 webp。執行：python3 scripts/art/render.py（需要 playwright、pillow）"""
import io, sys, pathlib
from PIL import Image
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).resolve().parents[2]
out = root / "public/assets/placeholder"; icons = root / "public/icons"
out.mkdir(parents=True, exist_ok=True); icons.mkdir(parents=True, exist_ok=True)
only = set(sys.argv[1:])
NIGHT = ["house-starter", "building-store", "building-garden", "building-cafe", "building-library", "decor-lantern"]
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1300, "height": 1600})
    pg.set_content("<style>body{margin:0;background:transparent}svg{display:block}</style><div id=r></div>")
    pg.add_script_tag(path=str(pathlib.Path(__file__).with_name("draw.js")))
    ids = pg.evaluate("Object.keys(A)")
    for i, n in [(i, False) for i in ids] + [(i, True) for i in NIGHT]:
        if only and i not in only: continue
        w, h = pg.evaluate("([i,n])=>{r.innerHTML=render(i,n);return [A[i].w,A[i].h]}", [i, n])
        im = Image.open(io.BytesIO(pg.screenshot(clip=dict(x=0, y=0, width=w, height=h), omit_background=True)))
        if i == "app-icon":
            im = im.convert("RGB")
            for s in (192, 512): im.resize((s, s), Image.LANCZOS).save(icons / f"icon-{s}.png")
            im.resize((180, 180), Image.LANCZOS).save(icons / "apple-touch-icon.png")
            m = Image.new("RGB", (512, 512), "#F8F0DC"); m.paste(im.resize((400, 400), Image.LANCZOS), (56, 56)); m.save(icons / "icon-maskable-512.png")
            im.resize((64, 64), Image.LANCZOS).save(root / "src/app/icon.png")
        else: im.save(out / f"{i}{'-night' if n else ''}.webp", quality=84)
    b.close()
