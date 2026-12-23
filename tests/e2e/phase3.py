"""每日信件、每週回顧、成就。執行方式同 flow.py"""
import sys, json, re, pathlib
from playwright.sync_api import sync_playwright, expect
URL = "http://localhost:3000"; OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/shots"); OUT.mkdir(exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, timezone_id="Asia/Taipei"); c.add_init_script("localStorage.setItem('hiyori:welcomed','1')")
    g = c.new_page(); errs = []; g.on("pageerror", lambda e: errs.append(str(e))); g.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    g.clock.install(time="2026-12-26T09:00:00+08:00"); g.goto(URL)
    data = lambda: json.loads(g.evaluate("localStorage.getItem('hiyori:demo:v1')")); shot = lambda n, full=False: g.screenshot(path=str(OUT / f"{n}.png"), full_page=full)
    # 模擬更新前的舊資料
    expect(g.get_by_text("今天的信到了")).to_be_visible()
    g.evaluate("()=>{const k='hiyori:demo:v1',d=JSON.parse(localStorage[k]);delete d.letters;delete d.weeklyReviews;delete d.achievements;localStorage[k]=JSON.stringify(d)}"); g.reload(); expect(g.get_by_text("今天的信到了")).to_be_visible(); g.wait_for_timeout(300); shot("70-home"); print("ok  舊資料升級後照常使用")
    g.get_by_role("button", name=re.compile("今天的信到了")).click(); expect(g.get_by_text(re.compile("今天有 19:00 和堯家的「老爺酒店」"))).to_be_visible(); g.wait_for_timeout(400); shot("71-letter"); g.get_by_role("button", name="收好").click()
    expect(g.get_by_text("再看一次今天的信")).to_be_visible(); g.reload(); g.get_by_text("再看一次今天的信").click(); g.get_by_role("button", name="以前的信").click(); expect(g.get_by_role("listitem").filter(has_text="12/26")).to_be_visible(); g.get_by_role("button", name="關閉").click(); assert len(data()["letters"]) == 1; print("ok  每日信件：打開、保存、重看")
    g.get_by_role("button", name="寄包裹").click(); g.get_by_role("checkbox", name="完成「寄包裹」").click(); expect(g.get_by_text("得到徽章「第一件小事」")).to_be_visible(); shot("72-badge-toast"); g.get_by_role("link", name="看徽章").click()
    expect(g.get_by_text("收集了 1 / 20 個徽章")).to_be_visible(); g.wait_for_timeout(400); shot("73-badges"); g.get_by_role("button", name=re.compile("慢慢上手")).click(); expect(g.get_by_text("目前 1 / 10")).to_be_visible(); g.get_by_role("button", name="關閉").click(); print("ok  成就解鎖與進度")
    assert not g.get_by_text("這週過得怎麼樣").count()
    g.clock.set_system_time("2026-12-27T18:00:00+08:00"); g.goto(URL); expect(g.get_by_text("今天的信到了")).to_be_visible(); g.get_by_text("這週過得怎麼樣？").click(); expect(g.get_by_text("這週你完成了 1 件事，也和堯家見了面。")).to_be_visible(); g.get_by_label(re.compile("這週想記住的事")).fill("飯店的早餐很好吃"); g.get_by_role("button", name="記下來").click(); expect(g.get_by_text(re.compile("寫下來的一週|得到 2 個徽章"))).to_be_visible(); shot("74-weekly", True)
    g.reload(); expect(g.get_by_label(re.compile("這週想記住的事"))).to_have_value("飯店的早餐很好吃"); g.get_by_role("button", name="前一週").click(); expect(g.get_by_text("休息也是生活的一部分")).to_be_visible(); g.get_by_role("button", name=re.compile("飯店的早餐很好吃")).click(); expect(g.get_by_label(re.compile("這週想記住的事"))).to_have_value("飯店的早餐很好吃"); g.goto(URL); expect(g.get_by_text("今日待辦")).to_be_visible(); assert not g.get_by_text("這週過得怎麼樣？").count(); print("ok  每週回顧：週日傍晚提醒、保存、翻看以前")
    g.evaluate("()=>{const k='hiyori:demo:v1',d=JSON.parse(localStorage[k]);d.decorations=[{id:'m',itemTypeId:'mailbox',slot:'s1',placedAt:''}];localStorage[k]=JSON.stringify(d)}"); g.goto(URL + "/town"); g.get_by_role("button", name="紅頂信箱").click(); g.get_by_role("button", name="看今天的信").click(); expect(g.get_by_text(re.compile("晚上好"))).to_be_visible(); print("ok  點小鎮的信箱可以看信")
    for w in (320, 390):
        g.set_viewport_size({"width": w, "height": 700})
        for r in ("", "review?tab=week", "review?tab=badges"): g.goto(f"{URL}/{r}"); g.wait_for_timeout(200); assert g.evaluate("document.documentElement.scrollWidth<=innerWidth"), (w, r)
    print("console 錯誤：", errs or "無"); b.close()
