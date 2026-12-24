"""備份提醒、居民、咖啡廳、圖書館。執行方式同 flow.py"""
import sys, json, re, pathlib
from playwright.sync_api import sync_playwright, expect
URL = "http://localhost:3000"; OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/shots"); OUT.mkdir(exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, timezone_id="Asia/Taipei", accept_downloads=True); c.add_init_script("localStorage.setItem('hiyori:welcomed','1')")
    g = c.new_page(); errs = []; g.on("pageerror", lambda e: errs.append(str(e))); g.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    g.clock.install(time="2026-12-24T09:00:00+08:00"); g.goto(URL); shot = lambda n: (g.clock.run_for(600), g.evaluate("document.getAnimations().forEach(a=>{try{a.finish()}catch{}})"), g.screenshot(path=str(OUT / f"{n}.png")))
    data = lambda: json.loads(g.evaluate("localStorage.getItem('hiyori:demo:v1')"))
    card = g.get_by_role("region", name="備份提醒"); expect(g.get_by_text("今天的信到了")).to_be_visible(); assert not card.count()
    g.evaluate("""()=>{const k='hiyori:demo:v1',d=JSON.parse(localStorage[k]);d.stats.level=8;d.inventory={wood:9,stone:9,flower:9,seed:2};
      d.buildings.push(...['store','cafe','library'].map(x=>({id:x,buildingTypeId:x,x:0,y:0,builtAt:'2026-12-23T04:00:00Z'})));d.decorations=[{id:'r',itemTypeId:'rabbit',slot:'s5',placedAt:''}];
      d.letters=[{id:'l',letterDate:'2026-12-23',paragraphs:['早安','昨天的信'],readAt:''}];d.weeklyReviews=[{id:'w',weekStart:'2026-12-14',note:'第一次煮出好喝的湯',createdAt:''}];localStorage[k]=JSON.stringify(d)}""")
    # 居民
    g.goto(URL + "/town"); g.get_by_role("button", name="找小鎮郵差說話").scroll_into_view_if_needed(); shot("80-residents"); expect(g.get_by_text("有事想問")).to_have_count(1)
    g.get_by_role("button", name="找小鎮郵差說話").click(); shot("81-favor"); before = data()["stats"]["coins"]; g.get_by_role("button", name="分一點給對方").dblclick(); expect(g.get_by_text("收到 6 金幣")).to_be_visible(); shot("82-thanks")
    d = data(); assert d["stats"]["coins"] == before + 6 and d["inventory"]["wood"] == 7 and sum(t["kind"] == "favor" for t in d["transactions"]) == 1
    g.get_by_role("button", name="聽小鎮郵差再說一句").click(); expect(g.get_by_text("收到 6 金幣")).to_have_count(0); g.get_by_role("button", name="關閉").click(); expect(g.get_by_text("有事想問")).to_have_count(0)
    g.get_by_role("button", name="圍巾兔子", exact=True).click(); expect(g.get_by_role("button", name="收回背包")).to_be_visible(); shot("83-rabbit"); g.get_by_role("button", name="關閉").click(); print("ok  居民說話、小請求只能領一次")
    # 咖啡廳
    cafe = g.locator("ul.page button", has_text="咖啡廳"); cafe.click(); shot("84-cafe"); g.get_by_role("button", name=re.compile("^5 分鐘")).click(); g.clock.run_for(61_000); expect(g.get_by_role("timer")).to_contain_text(re.compile("3:5|4:0")); shot("85-timer")
    g.goto(URL + "/tasks"); g.clock.run_for(200_000); g.goto(URL + "/town"); cafe.click(); g.clock.run_for(60_000); expect(g.get_by_role("status").filter(has_text="休息時間到了")).to_be_visible(); g.get_by_role("button", name=re.compile("^5 分鐘")).click(); g.get_by_role("button", name="休息夠了").click(); expect(g.get_by_role("timer")).to_have_count(0); expect(g.get_by_role("status").filter(has_text="休息時間到了")).to_have_count(0); g.get_by_role("button", name=re.compile("^25 分鐘")).click(); g.goto(URL + "/tasks"); g.clock.run_for(1_501_000); expect(g.get_by_text("休息時間到了，慢慢站起來就好。")).to_be_visible(); print("ok  休息計時：換頁還在、時間到提醒、可以提早結束")
    # 圖書館
    g.goto(URL + "/town"); lib = g.locator("ul.page button", has_text="圖書館"); lib.click(); g.get_by_role("button", name="隨手翻一頁過去的日子").click(); expect(g.get_by_text("第一次煮出好喝的湯")).to_be_visible(); shot("86-library"); g.get_by_role("button", name=re.compile("收到的信")).click(); expect(g.get_by_role("heading", name="以前的信")).to_be_visible(); g.get_by_role("button", name="關閉").click()
    lib.click(); g.get_by_role("link", name=re.compile("每週回顧")).click(); expect(g.get_by_label(re.compile("這週想記住的事"))).to_be_visible(); print("ok  圖書館翻信件、回顧與過去的日子")
    # 備份
    g.clock.set_system_time("2026-12-31T09:00:00+08:00"); g.goto(URL); expect(card).to_contain_text("還沒有幫小鎮備份過"); shot("87-backup"); card.get_by_role("button", name="過幾天再說").click(); expect(card).to_have_count(0)
    g.clock.set_system_time("2027-01-06T09:00:00+08:00"); g.goto(URL); expect(card).to_be_visible()
    with g.expect_download() as dl: card.get_by_role("button", name="存一份").click()
    saved = json.loads(pathlib.Path(dl.value.path()).read_text()); assert saved["inventory"]["wood"] == 7; expect(card).to_have_count(0)
    g.goto(URL + "/settings"); expect(g.get_by_text(re.compile("上次備份：今天|上次備份：1/6"))).to_be_visible()
    g.locator("input[type=file]").set_input_files(dl.value.path()); g.get_by_role("button", name="還原").click(); expect(g.get_by_text("匯入完成")).to_be_visible(); assert data()["transactions"] == saved["transactions"]; print("ok  備份提醒、延後、匯出再還原")
    for w in (320, 390):
        g.set_viewport_size({"width": w, "height": 700})
        for r in ("", "town"): g.goto(f"{URL}/{r}"); g.wait_for_timeout(200); assert g.evaluate("document.documentElement.scrollWidth<=innerWidth"), (w, r)
    print("console 錯誤：", errs or "無"); b.close()
