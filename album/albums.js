// 相簿設定：類型（categories）→ 相簿（albums）→ 照片（photos）
// 新增類型：在 CATEGORIES 加一個物件。
// 新增相簿：把照片放進 album/photos/<類型>/<相簿>/，在該類型的 albums 加一筆。
window.CATEGORIES = [
  {
    id: "cooking",
    title: "Cooking 廚藝",
    icon: "🍳",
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
  // { id: "travel", title: "Travel 旅行", icon: "✈️", albums: [] },
];
