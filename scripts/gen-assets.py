"""建立 src/data/assets.json。之後直接改 JSON 也可以；重跑會以這裡為準。"""
import json, pathlib
STYLE = "日系繪本手繪水彩風，柔和低飽和色彩，以奶油色與鼠尾草綠為主，搭配少量奶油黃與珊瑚粉；細鉛筆線條、看得到水彩紙紋理與自然暈染，光線從左上方照下來，溫暖安靜、可愛但不幼稚"
SP = "單一物件置中、完整不裁切、四周留白，純白色背景（方便去背），不要地面陰影以外的其他東西"
VIEW = "從斜上方看的四分之三視角，山牆正面朝左、長邊往右後方退，"
def prompt(use, kw, size, style, label="畫面關鍵字描述"): return f"根據以下描述生成一張{use}圖片\n\n風格：{style}\n\n{label}：{kw}\n\n尺寸：{size}\n\n圖片不要有任何文字"
SC = "4:5 直式（1200×1500 以上更好）"; SQ = "1:1 正方形（1024×1024 以上）"; UI = "3:2 橫式（1200×800 以上更好）"
LAY = "從高處往下看的鄉村草地，上方四分之一是天空與遠山，中間一條奶油色泥土小路從下往上延伸，左右各分出兩條岔路，岔路盡頭都是空著的草地（之後會放上房子），兩側有圓圓的樹、路邊小花、一小段白色木圍欄、右下方有小池塘，畫面中不要有任何房子和人物"
rows = []
def a(id, name, cat, use, kind, kw, size, folder, transparent=True, ph=None, used=True, person=False):
    full = kw + ("，" + SP if transparent else "")
    style = STYLE + ("" if id == "house-starter" else "；畫風、線條粗細與上色方式請和附上的參考圖一致")
    rows.append(dict(id=id, name=name, category=cat, usage=use, prompt=prompt(kind, full, size, style, "人物關鍵字描述" if person else "畫面關鍵字描述"), size=size, path=f"/assets/{folder}/{id}.png", transparent=transparent, placeholder=ph if ph is not None else id, inUse=used))
T = "場景"
a("town-initial", "小鎮初始全景", T, "第一次打開時的歡迎畫面", "網站封面插圖", "清晨的鄉村草地上只有一間紅瓦小木屋、一片有矮圍欄的小花園、一條彎彎的小路、幾棵樹和一些野花，四周是大片還沒開發的空草地", SC, "town", False, "town-main-day")
a("town-main-day", "小鎮主場景（白天）", T, "白天的基準圖，四季都從它變化", "遊戲場景背景", LAY + "，早晨柔和的陽光，天空淡藍帶奶油色", SC, "town", False)
a("town-main-night", "小鎮主場景（夜晚）", T, "晚上的基準圖，四季夜景都從它變化", "遊戲場景背景", LAY + "，構圖和附上的白天場景圖完全相同，換成夜晚：深藍灰色調、圓月、幾顆星星，草地還看得清楚", SC, "town", False)
a("town-main-spring", "小鎮主場景（春季）", T, "3–5 月白天的背景", "遊戲場景背景", LAY + "，構圖和附上的白天場景圖完全相同，換成春天：幾棵樹開滿淡粉色櫻花，草地上有落花", SC, "town", False)
for sid, sn, mon, kw in [("summer", "夏季", "6–8", "幾處長著向日葵，草地更翠綠"), ("autumn", "秋季", "9–11", "樹葉轉成橘紅與金黃，草地上有落葉"), ("winter", "冬季", "12–2", "草地與樹上覆著薄薄的雪，池塘帶一點冰藍")]:
    a(f"town-main-{sid}", f"小鎮主場景（{sn}）", T, f"{mon} 月白天的背景", "遊戲場景背景", LAY + "，構圖和附上的白天場景圖完全相同，換成" + sn + "：" + kw, SC, "town", False, "town-main-day")
a("town-garden", "小鎮花園", T, "花圃頁的橫幅", "遊戲場景插圖", "小花園近景，翻好土的木框花圃排成一列，旁邊有澆水壺和小鏟子，矮圍欄外是草地和遠山", UI, "town", False, "town-main-day", False)
a("town-path", "小鎮道路", T, "預留：之後的地圖擴充", "遊戲場景插圖", "一段彎彎的奶油色泥土小路，兩旁是青草和野花，遠處有樹林", UI, "town", False, "town-main-day", False)
a("town-plaza", "小鎮廣場", T, "預留：之後的居民互動場景", "遊戲場景插圖", "石板鋪成的小廣場，中間有圓形噴泉，周圍有長椅、花盆和掛著的小旗子，沒有人物", UI, "town", False, "town-main-day", False)
B = "建築"
for id, n, use, kw in [
 ("house-starter", "初始小屋", "Lv.1 建築", "珊瑚紅瓦屋頂的奶油色小木屋，鼠尾草綠木門，兩扇窗戶掛著花台，石頭煙囪冒著淡淡的煙，門邊有小花盆和矮灌木"),
 ("building-store", "雜貨店", "Lv.2 建築", "苔綠色屋頂的奶油色雜貨店，紅白條紋遮陽棚，櫥窗，門口擺著裝蔬果的木箱，招牌空白沒有字"),
 ("building-garden", "花園小屋", "Lv.3 建築", "奶油黃屋頂的小木造工具屋，旁邊有三塊開著小花的花圃，靠牆放著澆水壺"),
 ("building-cafe", "咖啡廳", "Lv.5 建築", "淺棕色屋頂、淡粉米色牆的咖啡廳，綠白條紋遮陽棚，大窗戶，戶外有兩張小圓桌和木椅，門口有盆栽"),
 ("building-library", "圖書館", "Lv.7 建築", "灰藍色屋頂的兩層高圖書館，奶油色牆面，三扇細長的窗戶，山牆上有圓形時鐘（鐘面沒有數字），周圍有矮灌木"),
 ("building-plaza", "廣場噴泉", "Lv.10 建築", "圓形石板小廣場，中央是兩層石造噴泉，兩旁有花盆"),
 ("building-flower-shop", "花店", "預留：Phase 3 建築", "淡粉色屋頂的小花店，門口擺滿一桶一桶的鮮花，木頭層架，招牌空白沒有字")]:
    a(id, n, B, use, "遊戲建築素材", VIEW + (kw if id in ("house-starter", "building-plaza") else "奶油色牆面配淺棕色木構架、石砌牆腳，" + kw + "，腳下有一圈淡淡暈開的草地"), SQ, "buildings", True, id if id != "building-flower-shop" else "", id != "building-flower-shop")
D = "道具"
for id, n, use, kw in [
 ("item-wood", "木材", "背包、獎勵、建造材料", "三根疊在一起的短原木，切面看得到年輪，上面有一片小綠葉"),
 ("item-stone", "石頭", "背包、獎勵、建造材料", "三顆大小不同的圓潤灰石頭，旁邊長出一點小草"),
 ("item-seed", "種子", "背包、商店、花圃", "牛皮紙種子袋，封口是珊瑚粉色，袋子正面有一個小嫩芽圖案，旁邊散落幾顆種子"),
 ("item-flower", "花朵", "背包、花拱門材料", "三朵粉色、白色、黃色的花束，用奶油色紙和珊瑚粉緞帶包起來"),
 ("item-coin", "金幣", "所有顯示金幣的地方", "一枚圓形金幣，正面浮雕是一間小房子，柔和的奶油金色，稍微側放"),
 ("furniture-bench", "木長椅", "商店、小鎮擺放", "鄉村風木頭長椅，三條椅背木板"),
 ("furniture-garden-table", "庭園桌椅", "商店、小鎮擺放", "白色小圓桌配兩張有粉色坐墊的椅子，桌上有藍色茶壺和小蛋糕"),
 ("decor-flower-patch", "野花叢", "商店、小鎮擺放", "一小叢低矮野花，白、黃、珊瑚粉、灰藍色小花和綠葉"),
 ("decor-mailbox", "紅頂信箱", "商店、小鎮擺放", "珊瑚紅色圓頂信箱立在木樁上，小黃旗豎起來，底部有幾朵小花"),
 ("decor-lantern", "暖光路燈", "商店、小鎮擺放", "復古小路燈，木頭燈柱、鼠尾草綠燈罩，暖黃色燈光"),
 ("decor-well", "小水井", "商店、小鎮擺放", "圓形石砌小水井，珊瑚紅色斜屋頂，吊著木桶"),
 ("decor-flower-arch", "花拱門", "商店、小鎮擺放", "木頭拱門爬滿綠葉與粉、白、黃色小花"),
 ("plant-sprout", "花圃嫩芽", "花圃生長中", "小土堆上長出兩片嫩葉的幼苗")]:
    a(id, n, D, use, "遊戲道具素材", "從斜上方看的四分之三視角，" + kw, SQ, "items")
R = "角色"
for id, n, use, kw, u in [
 ("character-cat", "三花貓", "商店收藏品、完成插畫", "圓滾滾坐著的三花貓，白底帶珊瑚橘與咖啡色斑塊，瞇著眼睛微笑，臉頰粉粉的", True),
 ("character-rabbit", "兔子", "預留：Phase 3 的小鎮居民", "站著的奶茶色小兔子，圍著鼠尾草綠圍巾，溫和的表情", False),
 ("character-postman", "小鎮郵差", "每日信件", "二頭身比例的 Q 版年輕郵差，短棕髮，深棕色圓眼睛，臉頰淡淡粉紅，戴鼠尾草綠郵差帽，鼠尾草綠制服，珊瑚粉色領巾，斜背棕色皮革郵差包，手上拿著一封奶油色的信，溫柔微笑，正面站立，全身入鏡", True),
 ("character-villager", "小鎮居民", "預留：Phase 3 居民互動", "親切的雜貨店老闆娘，灰棕色低髮髻，奶油色圍裙搭珊瑚粉上衣，提著一籃花，全身立繪", False),
 ("character-animals", "小動物", "預留：Phase 3 季節裝飾", "一隻圓胖的小鳥和一隻抱著橡果的松鼠並排站著", False)]:
    a(id, n, R, use, "遊戲角色立繪" if id == "character-postman" else "遊戲角色素材", kw, "9:16 直式（768×1376 可以，1080×1920 以上更好）" if id == "character-postman" else SQ, "characters", True, id if u else "", u, person=id == "character-postman")
U = "UI 插畫"
for id, n, use, kw in [
 ("ui-task-complete", "任務完成", "今日事項全部完成時", "主角站在開滿小花的草地上開心舉起雙手，三花貓坐在腳邊，周圍飄著幾朵花"),
 ("ui-level-up", "升級", "升級視窗", "主角站在紅瓦小屋前面揮手慶祝，上方掛著彩色三角旗串，周圍開滿花"),
 ("ui-reward", "獲得獎勵", "回顧頁小鎮紀錄", "草地上放著木材、一枚金幣和一袋種子"),
 ("ui-empty", "空狀態", "沒有資料的頁面", "主角坐在安靜的草地上，手裡捧著一杯熱茶，旁邊有一棵樹和一叢花"),
 ("ui-letter", "每日信件", "首頁信件、提醒清單", "一封奶油色信封，用珊瑚粉色花朵封蠟封口"),
 ("ui-town-unlock", "小鎮解鎖", "建築蓋好時", "爬滿花的拱門，主角站在拱門下張開雙手歡迎")]:
    a(id, n, U, use, "網站插圖", kw + "，插圖邊緣自然暈開到純白背景", UI if id != "ui-letter" else SQ, "ui")
a("app-icon", "App 圖示", U, "手機主畫面圖示（換圖後需重新產生 public/icons）", "App 圖示", "紅瓦奶油色小屋坐落在鼠尾草綠的小山坡上，淡藍綠天空與奶油黃的太陽，主體置中、邊緣留空間，滿版不要圓角", SQ, "ui", False, "", False)
HERO = "二頭身比例的 Q 版少女，栗色及肩微捲短髮，深棕色圓眼睛，臉頰淡淡粉紅，戴著別了一朵小雛菊的草編帽，奶油色圓領上衣，鼠尾草綠吊帶裙，珊瑚粉色領巾，深棕色短靴"
HS = "9:16 直式（768×1376 可以，1080×1920 以上更好）"
for id, n, use, act in [
 ("character-hero", "主角：打招呼（定案圖）", "今日、人物、設定頁", "正面站立，微笑舉起一隻手打招呼"),
 ("character-hero-write", "主角：寫筆記", "任務頁", "站著，一手抱小筆記本、一手拿鉛筆，專心又愉快"),
 ("character-hero-calendar", "主角：抱月曆", "月曆頁", "站著，雙手抱著一本翻開的月曆，月曆上只有小圓點和一朵花的圖案"),
 ("character-hero-water", "主角：澆花", "小鎮白天", "站著，拿著灰綠色澆水壺澆花"),
 ("character-hero-basket", "主角：提籃子", "背包頁", "站著，雙手抱著裝滿花和木頭的藤編籃子"),
 ("character-hero-book", "主角：看書", "回顧頁", "站著，雙手捧著打開的書，抬頭微笑"),
 ("character-hero-lantern", "主角：提燈", "小鎮夜晚", "站著，提著一盞發出暖黃光的小提燈，肩上披著奶油色披肩")]:
    a(id, n, "角色", use, "遊戲角色立繪", HERO + "，" + act + "，全身入鏡", HS, "characters", person=True)
pathlib.Path("src/data/assets.json").write_text(json.dumps(dict(version=1, style=STYLE, assets=rows), ensure_ascii=False, indent=2))
print(len(rows))
