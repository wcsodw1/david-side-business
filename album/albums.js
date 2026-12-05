// 相簿設定：類型（categories）→ 相簿（albums）→ 照片（photos）
// 新增類型：在 CATEGORIES 加一個物件。
// 新增相簿：把照片放進 album/photos/<類型>/<相簿>/，在該類型的 albums 加一筆。
window.CATEGORIES = [
  {
    id: "cooking",
    title: "Cooking 廚藝",
    icon: "🍳",
    bg: "img/kitchen.webp",   // 進到這個類型後的房間背景
    door: "走進廚房",   // 首頁客廳照片上的按鈕文字
    // 菜單：每道菜 img 填檔名（放進 photos/cooking/menu/）就會顯示照片；沒填就顯示 emoji。
    menuFolder: "photos/cooking/menu/",
    menu: [
      { section: "主食", items: [
        { name: "紅燒牛肉麵", desc: "慢燉牛腱，濃郁湯頭", price: "NT$180", emoji: "🍜", img: "" },
        { name: "蛋炒飯", desc: "粒粒分明，蔥香十足", price: "NT$90", emoji: "🍚", img: "" },
      ] },
      { section: "小菜", items: [
        { name: "涼拌小黃瓜", desc: "蒜味清爽開胃", price: "NT$60", emoji: "🥒", img: "" },
        { name: "滷蛋", desc: "入味半熟蛋", price: "NT$20", emoji: "🥚", img: "" },
      ] },
      { section: "甜點", items: [
        { name: "豆花", desc: "手工豆花配糖水", price: "NT$50", emoji: "🍮", img: "" },
      ] },
    ],
    albums: [
      {
        id: "first",
        title: "我的第一本料理相簿",
        date: "2026-12",
        folder: "photos/cooking/first/",
        photos: [
          // { file: "001.jpg", caption: "紅燒牛肉麵" },
        ],
      },
    ],
  },
  // { id: "travel", title: "Travel 旅行", icon: "✈️", door: "走進書房", albums: [] },
];
