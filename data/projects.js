/* ============================================================
   David's Side Business — 資料檔
   以後只要改這個檔案就能新增 / 更新進度，網站會自動更新。

   ▸ 新增一個 Side Business：複製下面任一區塊，貼在陣列裡即可
   ▸ 新增一筆進度：在該專案的 updates 最上面加一行
        { date: "2026-11-12", title: "標題", text: "內容" },
   ▸ status 可用： "backlog"(Backlog，先放著) | "idea"(發想中) | "building"(進行中) | "live"(已上線) | "paused"(暫停)
   ▸ progress：0 ~ 100
   ============================================================ */

window.SITE = {
  name: "David's Side Business",
  tagline: "A place where dreams come true",
  taglineZh: '把夢想變成 "Real"',
  // 二樓房間的海報照片：把圖片放進 img/posters/，再把檔名依序寫在這裡（例如 ["p1.jpg", "p2.jpg"]）。
  // 留空 = 用程式畫的舞台風格海報。⚠ 這個 repo 是公開的，請只放你有權使用的圖片。
  // 藝廊背景音樂：貼上 YouTube 影片或播放清單網址（走進藝廊才會播，右下角會出現小播放器）。留空 = 使用內建合成的波薩諾瓦。
  galleryMusicYouTube: "",
  // 家（房子裡）的歌單（走進家裡自動依序播放、播完循環；右下角出現小播放器；失敗就退回內建音樂）：
  // 聖誕節（David 2026-12-02）：Michael Bublé〈It's Beginning to Look a Lot Like Christmas〉—— 官方 MV，播不了就換官方音訊版（同一首），播完循環。藝廊維持內建的 Bossa Nova。
  // 之前的歌單（要換回來就貼回去）：["SX_ViT4Ra7k", "rUvwUc2_66s", "TrHaapOTf-Q", "TEjKi77Kwj8"] = 米津玄師〈Lemon〉＋ The Hope〈在祢沒有難成的事〉〈我唯一渴望〉〈跟隨祢心意〉
  homeMusicYouTube: ["0bhsXykXxfg", "QJ5DOWPGxwg"],
  posterPhotos: ["chanyeol-1.jpg", "chanyeol-2.jpg", "chanyeol-3.jpg", "chanyeol-4.jpg", "chanyeol-5.jpg", "chanyeol-6.jpg", "chanyeol-7.jpg"],   // 照片來源與授權見 README 與二樓海報旁的標註（CC BY 4.0）
  // 手機 App 一進去看到的「目前專案進度」（David 2026-11-28 提供的表）。要更新就改這裡：
  //   rank = 順位（只有 On-Process 用）、status = 狀態文字、desc = 一句話、pct = 百分比文字（"60-70%" / "10%" / "—"）
  // 進度頁雲端同步（Supabase）。url / anon 填好才會啟用（anon key 是設計成可公開的網站金鑰；真正的「同步金鑰」只存在 App 裡）。設定步驟見 supabase/progress-sync.sql
  sync: { url: "", anon: "" },
  progressBoard: {
    updated: "2026-11-28",
    sections: [
      { key: "top", title: "🔝 Main Job (TOP)", items: [
        { name: "🏢 TPI", status: "Main Job", desc: "", pct: "—" },
      ] },
      { key: "on", title: "🔥 On-Process", items: [
        { rank: "1. Hot Hand", name: "🎬 Luka film", status: "On-Process", desc: "POC 完成，待談合作", pct: "60-70%" },
        { rank: "1. Hot Hand", name: "🏠 Joseph Enlight Design", status: "On-Process", desc: "POC 第一階段進行中", pct: "20-30%" },
        { rank: "1. Hot Hand", name: "🏘 House Renting", status: "On-Process", desc: "Keep Watch，2027-2月後再看", pct: "100%" },
        { rank: "2. Ongoing", name: "💾 Digital Products", status: "On-Process", desc: "Ongoing，build product", pct: "10-20%" },
      ] },
      { key: "todo", title: "📝 TODO", items: [
        { name: "🤖 AI Startup (Timothy)", status: "TODO", desc: "", pct: "—" },
        { name: "🧾 LINE ERP System", status: "TODO", desc: "待儀阿姨確認是否進行", pct: "10%" },
        { name: "☕ Coffee Shop", status: "TODO", desc: "器具與手沖嘗試；12 月泡給小組與朋友；買可愛小咖啡杯", pct: "5-10%" },
        { name: "💊 ZINZINO", status: "TODO", desc: "預計 2027-1 月", pct: "0-5%" },
      ] },
      { key: "block", title: "🧱 Block", items: [
        { name: "🦗 Bugs & Bar 2.0", status: "Block", desc: "", pct: "—" },
        { name: "🏓 PICK 匹克球事業", status: "Block", desc: "", pct: "—" },
      ] },
    ],
  },
};

window.STATUS = {
  backlog:  { label: "Backlog", color: "#7fb4ff" },
  idea:     { label: "發想中", color: "#b9a6ff" },
  building: { label: "進行中", color: "#ffb86b" },
  live:     { label: "已上線", color: "#6be3a4" },
  paused:   { label: "暫停",   color: "#9aa3b2" },
};

window.PROJECTS = [
  {
    id: "luka-film",
    name: "Luka Film",
    zh: "影像創作",
    category: "Creative",
    status: "building",
    progress: 30,
    wbDefault: { status: "ON PROCESS", note: "三份字幕（日文、雙語、繁中）都已產出並修正，每份 503 段，時間軸一致。", noteAt: "2026-11-14", next: "校對繁中翻譯，並對著影片檢查時間軸，再重新匯入 Filmora。" },   // 白板預設值（來自 Luka Film session 的最新進度）
    summary: "以影像說故事的創作品牌。",
    tasks: [
      {name:"繁中翻譯校對",pri:"P0",owner:"David",status:"Doing",progress:60,start:"2026-11-14",end:"2026-11-18",note:"三份字幕 503 段逐段校對"},
      {name:"對照影片檢查時間軸",pri:"P0",owner:"David",status:"To Do",progress:0,start:"2026-11-18",end:"2026-11-21",note:""},
      {name:"重新匯入 Filmora",pri:"P1",owner:"David",status:"To Do",progress:0,start:"2026-11-21",end:"2026-11-23",note:""},
      {name:"剪輯與調色",pri:"P1",owner:"David",status:"To Do",progress:0,start:"2026-11-23",end:"2026-12-04",note:""},
      {name:"輸出成片與封面",pri:"P2",owner:"David",status:"To Do",progress:0,start:"2026-12-04",end:"2026-12-11",note:""},
    ],   // 預設時程（草案，可在白板「時程」分頁改）
    links: [{ label: "快剪 QuickCut（AI 自動剪短影音）", url: "quick-cut/" }],
    updates: [
      { date: "2026-12-05", title: "快剪 QuickCut 上線", text: "網頁版 AI 自動剪輯：自動刪停頓、挑重點剪成 15–60 秒短影音、轉 9:16 直式、標題＋字幕＋浮水印、內建免版權配樂，手機 Safari 也能用，影片不會上傳。" },
      { date: "2026-11-12", title: "專案頁建立", text: "加入 David's Side Business 平台，之後在這裡記錄進度。" },
    ],
  },
  {
    id: "line-erp",
    name: "LINE ERP System",
    zh: "LINE 進銷存系統",
    category: "Software",
    status: "building",
    progress: 40,
    summary: "以 LINE 為入口的輕量 ERP，處理訂單、庫存與客戶。",
    tasks: [
      {name:"需求與資料表設計",pri:"P0",owner:"David",status:"Done",progress:100,start:"2026-11-09",end:"2026-11-13",note:"訂單、庫存、客戶"},
      {name:"LINE Bot 訊息流程",pri:"P0",owner:"David",status:"Doing",progress:50,start:"2026-11-16",end:"2026-11-27",note:""},
      {name:"庫存進出貨功能",pri:"P1",owner:"David",status:"To Do",progress:0,start:"2026-11-30",end:"2026-12-11",note:""},
      {name:"訂單與客戶查詢",pri:"P1",owner:"David",status:"To Do",progress:0,start:"2026-12-14",end:"2026-12-23",note:""},
      {name:"內部測試與上線",pri:"P2",owner:"David",status:"To Do",progress:0,start:"2026-12-28",end:"2027-01-08",note:""},
    ],   // 預設時程（草案，可在白板「時程」分頁改）
    links: [],
    updates: [
      { date: "2026-11-12", title: "專案頁建立", text: "加入平台，待補充目前開發進度。" },
    ],
  },
  {
    id: "house-renting",
    name: "House Renting",
    zh: "房屋出租",
    category: "Real Estate",
    status: "live",
    progress: 80,
    summary: "房屋出租管理與租客資訊整理。",
    tasks: [
      {name:"租客資料整理",pri:"P1",owner:"David",status:"Done",progress:100,start:"2026-11-09",end:"2026-11-13",note:""},
      {name:"租金收款記錄",pri:"P1",owner:"David",status:"Doing",progress:60,start:"2026-11-16",end:"2026-11-20",note:""},
      {name:"合約到期提醒",pri:"P2",owner:"David",status:"To Do",progress:0,start:"2026-11-23",end:"2026-11-27",note:""},
      {name:"房屋修繕追蹤",pri:"P2",owner:"David",status:"To Do",progress:0,start:"2026-11-30",end:"2026-12-04",note:""},
    ],   // 預設時程（草案，可在白板「時程」分頁改）
    links: [],
    updates: [
      { date: "2026-11-12", title: "專案頁建立", text: "加入平台，待補充出租狀況。" },
    ],
  },
  {
    id: "bb",
    name: "BB",
    zh: "Bugs & Bar",
    category: "F&B",
    status: "building",
    progress: 50,
    summary: "Bugs & Bar 訂單與營運整理。",
    tasks: [
      {name:"訂單整理流程（Google Sheet）",pri:"P0",owner:"David",status:"Doing",progress:70,start:"2026-11-09",end:"2026-11-20",note:"多行訂單合併成固定格式"},
      {name:"菜單與成本表",pri:"P1",owner:"David",status:"To Do",progress:0,start:"2026-11-23",end:"2026-12-04",note:""},
      {name:"營運數據週報",pri:"P1",owner:"David",status:"To Do",progress:0,start:"2026-12-07",end:"2026-12-11",note:""},
      {name:"活動與推廣企劃",pri:"P2",owner:"David",status:"To Do",progress:0,start:"2026-12-14",end:"2026-12-25",note:""},
    ],   // 預設時程（草案，可在白板「時程」分頁改）
    links: [],
    updates: [
      { date: "2026-11-12", title: "專案頁建立", text: "加入平台，待補充營運進度。" },
    ],
  },
  {
    id: "zinzino",
    name: "ZINZINO",
    zh: "健康產品事業",
    category: "Network / Health",
    status: "building",
    progress: 35,
    summary: "ZINZINO 事業經營與客戶追蹤。",
    tasks: [
      {name:"客戶名單與追蹤表",pri:"P0",owner:"David",status:"Doing",progress:60,start:"2026-11-09",end:"2026-11-20",note:""},
      {name:"健康檢測推廣流程",pri:"P1",owner:"David",status:"To Do",progress:0,start:"2026-11-23",end:"2026-12-04",note:""},
      {name:"每週跟進與回訪",pri:"P1",owner:"David",status:"To Do",progress:0,start:"2026-12-07",end:"2026-12-18",note:""},
      {name:"內容與社群經營",pri:"P2",owner:"David",status:"To Do",progress:0,start:"2026-12-07",end:"2026-12-25",note:""},
    ],   // 預設時程（草案，可在白板「時程」分頁改）
    links: [],
    updates: [
      { date: "2026-11-12", title: "專案頁建立", text: "加入平台，待補充經營進度。" },
    ],
  },
  {
    id: "gumroad",
    name: "Gumroad Digital Products",
    zh: "數位商品",
    category: "Digital",
    status: "building",
    progress: 45,
    summary: "在 Gumroad 販售的數位商品與模板。",
    tasks: [
      {name:"商品清單與定價",pri:"P0",owner:"David",status:"Done",progress:100,start:"2026-11-09",end:"2026-11-13",note:""},
      {name:"模板設計與製作",pri:"P0",owner:"David",status:"Doing",progress:50,start:"2026-11-16",end:"2026-11-27",note:""},
      {name:"Gumroad 上架與文案",pri:"P1",owner:"David",status:"To Do",progress:0,start:"2026-11-30",end:"2026-12-08",note:""},
      {name:"宣傳與首批銷售",pri:"P2",owner:"David",status:"To Do",progress:0,start:"2026-12-09",end:"2026-12-23",note:""},
    ],   // 預設時程（草案，可在白板「時程」分頁改）
    links: [],
    updates: [
      { date: "2026-11-12", title: "專案頁建立", text: "加入平台，待補充商品上架進度。" },
    ],
  },
  {
    id: "cafe",
    name: "Coffee Shop",
    zh: "咖啡廳",
    category: "F&B",
    status: "idea",
    progress: 5,
    wbDefault: { status: "TODO", note: "咖啡豆報價已拿到：兩份，一份曼特寧 / 曼巴等經典豆（半磅 $220–450），一份衣索比亞 / 中南美精品豆 12 款（一磅 $800–1,200）。", noteAt: "2026-11-14", next: "各挑 2–3 款主打（經典 + 精品），算成本與售價，先用半磅開始。" },
    summary: "咖啡廳籌備：豆子選品、成本與菜單。",
    tasks: [
      {name:"咖啡豆報價比較",pri:"P0",owner:"David",status:"Doing",progress:60,start:"2026-11-14",end:"2026-11-18",note:"兩份報價：經典豆 / 精品豆"},
      {name:"挑選主打 2–3 款",pri:"P0",owner:"David",status:"To Do",progress:0,start:"2026-11-18",end:"2026-11-20",note:""},
      {name:"成本與售價試算",pri:"P1",owner:"David",status:"To Do",progress:0,start:"2026-11-20",end:"2026-11-25",note:"先用半磅開始"},
      {name:"菜單與品牌雛形",pri:"P2",owner:"David",status:"To Do",progress:0,start:"2026-11-26",end:"2026-12-09",note:""},
      {name:"場地與設備評估",pri:"P2",owner:"David",status:"To Do",progress:0,start:"2026-12-10",end:"2026-12-30",note:""},
    ],   // 預設時程（草案，可在白板「時程」分頁改）
    links: [],
    updates: [
      { date: "2026-11-14", title: "專案頁建立", text: "加入平台，開始整理咖啡豆報價與品項。" },
    ],
  },
  {
    id: "tpi",
    name: "TPI",
    zh: "TPI 辦公室",
    category: "Work",
    status: "building",
    progress: 50,
    summary: "TPI 辦公室：內容已加密，到辦公室輸入 TPI 密碼與金鑰後顯示。",
    tasks: [],   // 實際內容在 data/tpi.enc.js（AES-GCM 加密）
    links: [],
    updates: [],
  },
  {
    id: "interior-design-app",
    name: "Interior Design App",
    zh: "室內設計 App",
    category: "Software",
    status: "building",
    progress: 25,
    wbDefault: { status: "ON PROCESS", note: "第一階段 POC 完成：依原 App 截圖還原全部畫面與跳轉、可安裝到主畫面（離線可開）、ENLIGHT SPACE DESIGN Logo、五款 UI 風格與各自 Logo。三階段規劃已排好。", noteAt: "2026-11-30", next: "11/28 會議：Enlight Space 準備製作 App 所需資訊；D'S APP 整理 DB 與固定軟體成本、規劃架構優化。之後選定方案（建議 Supabase）並啟動第二階段 MVP。" },
    summary: "ENLIGHT SPACE DESIGN 室內設計 App：設計師與屋主共用的施工進度、請款與重點確認 App（手機版 POC，可安裝到主畫面，之後整合進 Gallery）。",
    tasks: [
      {name:"POC：依截圖還原 UI 與跳轉流程",pri:"P0",owner:"David",status:"Done",progress:100,start:"2026-11-24",end:"2026-11-24",note:"10 張截圖、專案列表／首頁／進度／請款／重點確認"},
      {name:"POC：安裝到主畫面（PWA、離線）",pri:"P0",owner:"David",status:"Done",progress:100,start:"2026-11-24",end:"2026-11-25",note:"安裝說明頁＋QR Code"},
      {name:"品牌 Logo：ENLIGHT SPACE DESIGN",pri:"P1",owner:"David",status:"Done",progress:100,start:"2026-11-25",end:"2026-11-25",note:"App 圖示、開啟畫面"},
      {name:"五款 UI 風格＋客製化 Logo",pri:"P1",owner:"David",status:"Done",progress:100,start:"2026-11-26",end:"2026-11-28",note:"工業風／歐風／美式 Tropical／日系無印良品／日系京都"},
      {name:"三階段規劃",pri:"P1",owner:"David",status:"Done",progress:100,start:"2026-11-30",end:"2026-11-30",note:"UI 優化／資料庫串接／權限管理／Py-run 測試／陪跑服務"},
      {name:"Enlight Space：準備製作 App 所需資訊",pri:"P0",owner:"Enlight Space",status:"To Do",progress:0,start:"2026-11-30",end:"2026-12-12",note:"品牌、人員角色、真實案場與照片、工程流程、請款規則（清單：interior-design-app/docs/meeting-2026-11-28.md）"},
      {name:"D'S APP：整理 DB 與固定軟體成本",pri:"P0",owner:"David",status:"Doing",progress:40,start:"2026-11-30",end:"2026-12-05",note:"資料表草案與兩種方案月費已整理（Supabase 約 NT$800–1,000／月）"},
      {name:"D'S APP：規劃架構優化",pri:"P0",owner:"David",status:"Doing",progress:30,start:"2026-11-30",end:"2026-12-05",note:"資料上雲、照片儲存、程式模組化、風格設定檔化、獨立 repo；含確認人力／SaaS／LINE 登入"},
      {name:"第二階段：資料表設計＋後端 API",pri:"P0",owner:"David",status:"To Do",progress:0,start:"2026-12-07",end:"2026-12-25",note:"FastAPI＋PostgreSQL（或 Supabase）"},
      {name:"第二階段：照片上傳、登入、補齊編輯畫面",pri:"P0",owner:"David",status:"To Do",progress:0,start:"2026-12-28",end:"2027-01-15",note:"資料上雲端、多台手機同步"},
      {name:"第二階段：Py-run 測試＋自動化",pri:"P1",owner:"David",status:"To Do",progress:0,start:"2026-12-07",end:"2027-01-15",note:"pytest＋Playwright（Python）、GitHub Actions"},
      {name:"第三階段：權限管理＋屋主簽核＋真實案場試用",pri:"P0",owner:"David",status:"To Do",progress:0,start:"2027-01-18",end:"2027-02-26",note:"管理者／設計師／工班／屋主／會計"},
      {name:"第四階段：壓力測試、正式上線、陪跑",pri:"P1",owner:"David",status:"To Do",progress:0,start:"2027-03-01",end:"2027-03-26",note:"Locust、資安掃描、月報與支援"},
    ],
    links: [{ label: "手機 App Demo（POC）", url: "interior-design-app/" }, { label: "安裝到主畫面說明", url: "interior-design-app/install.html" }, { label: "五款風格", url: "interior-design-app/themes/" }],
    updates: [
      { date: "2026-11-30", title: "第一階段 POC 完成、三階段規劃", text: "POC 完成（UI 還原、可安裝、Logo、五款風格）。接下來：第二階段 MVP（UI 優化＋資料庫串接）、第三階段 Beta（權限管理＋真實案場）、第四階段正式上線（壓力測試＋陪跑），Py-run 測試貫穿每一階段。" },
      { date: "2026-11-28", title: "會議結論", text: "Enlight Space：準備製作 App 所需資訊。D'S APP：整理 DB 與基本 App 固定軟體成本、規劃架構優化。紀錄與清單在 interior-design-app/docs/meeting-2026-11-28.md。" },
      { date: "2026-11-28", title: "五款風格客製化 Logo", text: "每款都有對應名字的 Logo：京都五重塔、工業風愛迪生籠燈與工字鋼、歐風拱窗與水晶吊燈、Tropical 棕櫚樹與夕陽、無印和紙燈籠；開啟畫面、App 圖示與總覽頁都已換上。" },
      { date: "2026-11-27", title: "五款不同 UI 風格", text: "五款不只換色：各自有不同的字體、圓角、邊框、陰影與裝飾（工業風模版字與警示斜紋、歐風襯線與拱窗、Tropical 粗描邊錯位陰影、無印細字髮絲線、京都明朝體與朱印章），功能與流程一致。" },
      { date: "2026-11-26", title: "五款風格 App", text: "工業風、歐風、美式 Tropical、日系無印良品、日系京都：版面與功能一致，只換背景色與文字顏色，每款都能各自安裝到主畫面。" },
      { date: "2026-11-25", title: "品牌 Logo：ENLIGHT SPACE DESIGN", text: "細線條室內透視風格的 Logo（吊燈 + 光線呼應 ENLIGHT），App 圖示、開啟畫面與安裝說明頁都已換上。" },
      { date: "2026-11-24", title: "手機版 POC 上線", text: "依現有 UI 截圖完整還原的手機版 Demo：專案列表、專案首頁、工程進度與詳情、請款進度、重點工程確認、備忘錄與採購清單，按鈕跳轉關係與原 App 一致。" },
      { date: "2026-11-24", title: "專案頁建立", text: "加入平台，開始構想室內設計 App。" },
    ],
  },
  {
    id: "pickleball",
    name: "PickleBall",
    zh: "匹克球",
    category: "Sports",
    status: "backlog",
    progress: 15,
    summary: "匹克球相關活動與商機。",
    tasks: [
      {name:"市場與場地調查",pri:"P1",owner:"David",status:"To Do",progress:0,start:"2026-11-23",end:"2026-12-04",note:""},
      {name:"活動型態構想（教學 / 賽事）",pri:"P2",owner:"David",status:"To Do",progress:0,start:"2026-12-07",end:"2026-12-18",note:""},
      {name:"成本與合作對象",pri:"P2",owner:"David",status:"To Do",progress:0,start:"2026-12-21",end:"2027-01-08",note:""},
    ],   // 預設時程（草案，可在白板「時程」分頁改）
    links: [],
    updates: [
      { date: "2026-11-12", title: "專案頁建立", text: "加入平台，待補充想法與進度。" },
    ],
  },
];
