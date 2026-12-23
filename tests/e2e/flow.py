"""端到端測試。先 npm run build && npm start，再執行：python3 tests/e2e/flow.py [截圖資料夾]"""
import sys, json, re, pathlib
from playwright.sync_api import sync_playwright, expect
URL = "http://localhost:3000"; OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/shots"); OUT.mkdir(exist_ok=True)
def ok(m): print("ok ", m)
with sync_playwright() as p:
    b = p.chromium.launch()
    c = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True, timezone_id="Asia/Taipei", locale="zh-TW")
    w0 = b.new_context(viewport={"width": 390, "height": 844}).new_page(); w0.goto(URL); expect(w0.get_by_role("heading", name="歡迎來到日和町")).to_be_visible(); w0.wait_for_timeout(500); w0.screenshot(path=str(OUT / "00-welcome.png"))
    w0.get_by_label(re.compile("怎麼稱呼你")).fill("小日"); w0.get_by_role("button", name="走進小鎮").click(); w0.reload(); expect(w0.get_by_text(re.compile("，小日"))).to_be_visible(); assert not w0.get_by_role("heading", name="歡迎來到日和町").count(); ok("歡迎畫面只出現一次")
    c.add_init_script("localStorage.setItem('hiyori:welcomed','1')")
    pg = c.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.on("response", lambda r: errs.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    pg.clock.install(time="2026-12-23T10:00:00+08:00")
    shot = lambda n: pg.screenshot(path=str(OUT / f"{n}.png"))
    data = lambda: json.loads(pg.evaluate("localStorage.getItem('hiyori:demo:v1')"))
    def nav(name): pg.get_by_role("navigation", name="主要導覽").last.get_by_role("link", name=name).click()
    def settle(): pg.clock.run_for(8000)
    pg.goto(URL); expect(pg.get_by_role("heading", name=re.compile("12 月 23 日"))).to_be_visible()
    for t in ["老爺酒店", "職涯博覽會", "婚紗", "台北巧克力展", "路跑"]: expect(pg.get_by_text(t, exact=True)).to_be_visible()
    ok("首頁顯示五個 Demo 行程"); shot("01-today-empty")

    pg.get_by_role("button", name="新增", exact=True).click()
    pg.get_by_label("寫一句話就好").fill("1/16 下午2點 跟小美去松山文創看展"); shot("02-quick"); pg.get_by_role("button", name="下一步").click()
    expect(pg.get_by_label("開始日期")).to_have_value("2027-01-16"); expect(pg.get_by_label("開始時間")).to_have_value("14:00"); expect(pg.get_by_label("地點")).to_have_value("松山文創")
    expect(pg.get_by_role("button", name="小美（新）")).to_have_attribute("aria-pressed", "true"); shot("03-event-form")
    pg.get_by_role("button", name="新增行程").click(); ok("快速輸入解析並新增行程，自動建立人物")
    settle(); nav("月曆"); pg.get_by_role("button", name="往後").click(); expect(pg.get_by_role("button", name=re.compile(r"1.16（六），1 件事"))).to_be_visible()
    pg.get_by_role("button", name=re.compile(r"1.10（日），1 件事")).click(); expect(pg.get_by_text("第 1 天，共 2 天")).to_be_visible(); expect(pg.get_by_role("button", name=re.compile(r"1.11（一），1 件事"))).to_be_visible(); shot("04-calendar")
    ok("約定出現在月曆，跨日行程橫跨兩天")
    for v in ["週", "日", "未來 7 天", "未來 30 天"]: pg.get_by_role("button", name=v, exact=True).click()
    shot("05-next30"); ok("五種月曆檢視都能切換")

    nav("任務"); pg.get_by_role("button", name="新增", exact=True).last.click(); pg.get_by_role("button", name="待辦", exact=True).last.click()
    pg.get_by_role("button", name="新增待辦").click(); expect(pg.get_by_text("請填任務名稱")).to_be_visible(); ok("表單驗證")
    pg.get_by_label("任務名稱").fill("寄包裹"); shot("06-task-form"); pg.get_by_role("button", name="新增待辦").click(); settle()
    pg.get_by_role("checkbox", name="完成「寄包裹」").click(); expect(pg.get_by_text("+10 EXP")).to_be_visible(); shot("07-reward")
    assert data()["stats"] == {"level": 1, "exp": 10, "totalExp": 10, "coins": 5}; ok("完成任務得到 10 EXP、5 金幣")
    pg.get_by_role("button", name="復原").click(); settle(); pg.get_by_role("checkbox", name="完成「寄包裹」").click(); expect(pg.get_by_text("獎勵之前領過了")).to_be_visible()
    assert data()["stats"]["coins"] == 5; ok("復原再完成不會重複領獎"); settle()

    nav("小鎮"); shot("08-town"); pg.get_by_role("button", name="商店").click(); pg.get_by_role("button", name=re.compile("野花叢")).click(); pg.get_by_role("button", name="買下來").click()
    expect(pg.get_by_text("野花叢是你的了")).to_be_visible(); pg.get_by_role("button", name="擺到小鎮").click(); pg.get_by_role("button", name="擺在位置 5", exact=True).click(); settle(); pg.wait_for_timeout(300)
    d = data(); assert d["stats"]["coins"] == 0 and len(d["decorations"]) == 1; shot("09-town-placed"); ok("用金幣買裝飾並擺進小鎮")

    nav("任務"); pg.get_by_role("button", name="新增", exact=True).last.click(); pg.get_by_label("寫一句話就好").fill("買牛奶、雞蛋 2盒"); pg.get_by_role("button", name="下一步").click(); pg.get_by_role("button", name="新增採買").click(); settle()
    pg.get_by_role("button", name="0/2").click(); pg.get_by_label(re.compile("牛奶")).check(); pg.get_by_role("checkbox", name="完成「採買清單」").click(); expect(pg.get_by_text("還有 1 項沒勾")).to_be_visible(); pg.get_by_role("button", name="先不要").click()
    pg.get_by_label(re.compile("雞蛋")).check(); shot("10-shopping"); pg.get_by_role("button", name="全部買齊，領取獎勵").click(); expect(pg.get_by_text("+20 EXP")).to_be_visible(); ok("採買清單買齊 5 + 15 EXP"); settle()

    pg.get_by_role("button", name="新增", exact=True).last.click(); pg.get_by_label("寫一句話就好").fill("12/28 晚上7點 訂位 鼎泰豐 4人"); pg.get_by_role("button", name="下一步").click()
    expect(pg.get_by_label("人數")).to_have_value("4"); pg.get_by_label("預約狀態").select_option("已預約"); pg.get_by_label("電話").fill("02-1234-5678"); shot("11-reservation"); pg.get_by_role("button", name="新增預約").click(); settle()
    pg.get_by_role("button", name="未來七天").click(); expect(pg.get_by_text("已預約，4 人")).to_be_visible(); pg.get_by_role("button", name="延期").click(); pg.get_by_role("button", name=re.compile("明天")).click(); settle()
    r = [t for t in data()["tasks"] if t["title"] == "鼎泰豐"][0]; assert r["dueDate"] == "2026-12-24" and r["postponeCount"] == 1; ok("預約資料與延期"); shot("12-tasks-week")
    pg.get_by_role("button", name=re.compile("鼎泰豐")).last.click(); pg.get_by_role("button", name="刪除", exact=True).click(); pg.get_by_role("button", name="復原").click(); settle()
    d = data(); assert any(t["title"] == "鼎泰豐" for t in d["tasks"]) and any(x["phone"] == "02-1234-5678" for x in d["reservations"]); ok("刪除可復原，明細一起回來")

    # 重複任務 + 提醒
    pg.get_by_role("button", name="新增", exact=True).last.click(); pg.get_by_role("button", name="待辦", exact=True).last.click(); pg.get_by_label("任務名稱").fill("澆花"); pg.get_by_label("時間", exact=True).fill("10:30"); pg.locator("dialog").get_by_label("提醒").select_option("10 分鐘前"); pg.locator("dialog").get_by_label(re.compile("^重複")).select_option("每天"); pg.get_by_role("button", name="新增待辦").click()
    pg.clock.run_for(25 * 60_000); expect(pg.get_by_role("button", name=re.compile("1 則未讀"))).to_be_visible(); ok("時間到了會提醒")
    pg.get_by_role("button", name=re.compile("1 則未讀")).click(); shot("13-reminders"); pg.get_by_role("button", name="關閉").click()
    pg.get_by_role("button", name="今日", exact=True).click(); pg.get_by_role("checkbox", name="完成「澆花」").click(); settle(); w = [t for t in data()["tasks"] if t["title"] == "澆花"]; assert sorted(t["dueDate"] for t in w) == ["2026-12-23", "2026-12-24"]; ok("重複任務完成後產生下一期")

    pg.goto(URL); g0 = pg.get_by_role("button", name="和日和說話"); t0 = g0.inner_text(); g0.click(); assert g0.inner_text() != t0
    for r in ["tasks", "calendar", "town", "inventory", "review", "people", "settings"]:
        pg.goto(f"{URL}/{r}"); pg.get_by_role("button", name="和日和說話").click(); expect(pg.locator(".speech")).to_be_visible(); bx = pg.locator(".speech").bounding_box(); assert bx["x"] >= 0 and bx["x"] + bx["width"] <= 390, (r, bx)
        pg.wait_for_timeout(500); shot(f"60-{r}")
    pg.get_by_label("主角的名字").fill("小和"); pg.get_by_role("button", name="儲存").nth(1).click(); pg.goto(URL); expect(pg.get_by_role("button", name="和小和說話")).to_be_visible(); shot("60-today"); pg.goto(URL + "/settings"); pg.get_by_label("主角的名字").fill(""); pg.get_by_role("button", name="儲存").nth(1).click(); ok("主角在每一頁都能說話，也能改名")
    pg.goto(URL + "/people"); pg.get_by_role("button", name=re.compile("媽媽")).click(); expect(pg.get_by_text("台北巧克力展").last).to_be_visible(); shot("14-person"); ok("人物看得到相關行程"); pg.get_by_role("button", name="關閉").click()
    # 補資源測升級與建造
    pg.evaluate("""()=>{const k='hiyori:demo:v1',d=JSON.parse(localStorage[k]);d.stats={level:2,exp:145,totalExp:245,coins:120};d.inventory={...d.inventory,wood:40,stone:40,seed:2};localStorage[k]=JSON.stringify(d)}""")
    pg.goto(URL + "/tasks?scope=today"); pg.get_by_role("button", name="新增", exact=True).last.click(); pg.get_by_role("button", name="待辦", exact=True).last.click(); pg.get_by_label("任務名稱").fill("大掃除"); pg.locator("dialog label").filter(has_text=re.compile("^重要")).click(); pg.get_by_role("button", name="新增待辦").click(); settle()
    pg.get_by_role("checkbox", name="完成「大掃除」").click(); expect(pg.get_by_role("heading", name="小鎮升到 Lv.3")).to_be_visible(); pg.wait_for_timeout(300); shot("15-levelup"); pg.get_by_role("link", name="去小鎮看看").click(); settle()
    for n in ["雜貨店", "花園小屋"]:
        pg.get_by_role("button", name=re.compile(f"^{n}\\s*可以蓋了")).first.click(); pg.get_by_role("button", name=f"蓋{n}").click(); expect(pg.get_by_text(f"{n}蓋好了")).to_be_visible(); pg.get_by_role("button", name="關閉").click()
    pg.wait_for_timeout(400); shot("16-town-grown"); assert len(data()["buildings"]) == 3; ok("升級解鎖並蓋好兩棟建築")
    pg.get_by_role("button", name="花圃").click(); pg.get_by_role("button", name="種下").first.click(); expect(pg.get_by_text("24 小時後開花")).to_be_visible(); pg.clock.fast_forward(25 * 3600_000); pg.clock.run_for(21000); pg.get_by_role("button", name="收成").click(); shot("17-farm"); assert data()["inventory"]["flower"] == 2; ok("種花、開花、收成"); pg.get_by_role("button", name="關閉").click()
    pg.goto(URL + "/inventory"); shot("18-inventory"); pg.goto(URL + "/review"); pg.wait_for_timeout(300); pg.screenshot(path=str(OUT / "19-review.png"), full_page=True); pg.goto(URL + "/settings"); shot("20-settings")
    before = data(); pg.reload(); pg.wait_for_timeout(300); assert data() == before; ok("重新整理資料還在")

    pg.goto(URL + "/design/assets-checklist"); expect(pg.get_by_text(re.compile(r"勾選完成 \d+ / 49"))).to_be_visible(); pg.wait_for_timeout(500); shot("21-assets"); pg.get_by_label("木長椅的狀態").select_option("生成中"); pg.get_by_label("庭園桌椅已完成").check(); pg.reload(); expect(pg.get_by_text(re.compile(r"勾選完成 \d+ / 49"))).to_be_visible(); expect(pg.get_by_label("木長椅的狀態")).to_have_value("generating"); ok("素材清單狀態會保存")
    from PIL import Image, ImageDraw
    im = Image.new("RGB", (400, 400), "white"); ImageDraw.Draw(im).ellipse((100, 100, 300, 300), fill="#A8B99B"); ImageDraw.Draw(im).ellipse((170, 170, 230, 230), fill="white"); im.save("/tmp/t.png")
    pg.get_by_role("button", name="打開木材").click(); pg.locator("dialog input[type=file]").set_input_files("/tmp/t.png")
    with pg.expect_download() as dl: pg.get_by_role("link", name="下載 item-wood.png").click()
    r = Image.open(dl.value.path()); assert dl.value.suggested_filename == "item-wood.png" and r.size[0] in range(199, 204) and r.getpixel((0, 0))[3] == 0 and r.getpixel((100, 100))[3] == 255; ok("去白底工具：外圍透明、內部白色保留")

    # 離線
    pg.goto(URL); pg.evaluate("navigator.serviceWorker.ready"); pg.wait_for_function("navigator.serviceWorker.controller || true"); pg.reload(); pg.wait_for_timeout(500)
    c.set_offline(True); n0 = len(errs)
    for path, text in [("/", "今日待辦"), ("/calendar", "檢視方式"), ("/town", "小鎮成長"), ("/review", "最近七天")]:
        pg.goto(URL + path); pg.wait_for_timeout(300); assert text in pg.content(), path
    assert pg.evaluate("fetch('/assets/placeholder/town-main-day.webp').then(r=>r.ok)"); pg.goto(URL + "/tasks"); pg.get_by_role("button", name="新增", exact=True).last.click(); pg.get_by_label("寫一句話就好").fill("離線寫的事"); pg.get_by_role("button", name="下一步").click(); pg.get_by_role("button", name="新增待辦").click(); shot("22-offline")
    nav("月曆"); expect(pg.get_by_role("heading", name=re.compile("12 月"))).to_be_visible(timeout=8000); pg.goto(URL + "/nowhere"); expect(pg.get_by_text("現在沒有網路")).to_be_visible(); c.set_offline(False); del errs[n0:]
    assert any(t["title"] == "離線寫的事" for t in data()["tasks"]); ok("離線可開啟、可新增、不遺失")

    # 損壞資料
    pg.goto(URL); pg.evaluate("localStorage.setItem('hiyori:demo:v1','{壞掉')"); pg.reload(); expect(pg.get_by_text("資料沒有順利打開")).to_be_visible(); ok("資料損壞時不會直接清掉")
    c2 = b.new_context(viewport={"width": 1280, "height": 860}, timezone_id="Asia/Taipei"); c2.add_init_script("localStorage.setItem('hiyori:welcomed','1')"); d2 = c2.new_page(); d2.goto(URL); d2.wait_for_timeout(600); d2.screenshot(path=str(OUT / "30-desktop-today.png"))
    for n in ["town", "calendar"]: d2.goto(f"{URL}/{n}"); d2.wait_for_timeout(600); d2.screenshot(path=str(OUT / f"31-desktop-{n}.png"))
    for w in (320, 390):
        d2.set_viewport_size({"width": w, "height": 700})
        for r in ["", "town", "tasks", "calendar", "inventory", "review", "people", "settings", "design/assets-checklist"]:
            d2.goto(f"{URL}/{r}"); d2.wait_for_timeout(200); assert d2.evaluate("document.documentElement.scrollWidth<=innerWidth"), f"橫向溢出 {w} /{r}"
    ok("320 與 390 寬度都沒有橫向捲動")
    m = d2.evaluate("fetch('/manifest.webmanifest').then(r=>r.json())"); assert m["display"] == "standalone" and all(d2.evaluate("u=>fetch(u).then(r=>r.ok)", i["src"]) for i in m["icons"]); ok("Manifest 與圖示有效")
    print("console 錯誤：", errs or "無"); b.close()
