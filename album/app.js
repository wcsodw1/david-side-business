// 內建相簿（albums.js，公開）＋ 本機相簿（存在這支手機的 IndexedDB，只有自己看得到）
const $ = id => document.getElementById(id);
const view = $("view"), title = $("title"), bg = $("bg");
const setBg = url => { bg.style.backgroundImage = url ? `url(${url})` : ""; bg.className = url ? "on" : ""; };
let db, local = JSON.parse(localStorage.getItem("localAlbums") || "[]");
let cat = null, cur = null, items = [], idx = 0;

const ready = new Promise(res => {
  const r = indexedDB.open("album", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("p", { autoIncrement: true });
  r.onsuccess = () => { db = r.result; res(); };
  r.onerror = () => res();
});
const tx = (mode, f) => new Promise(res => {
  const r = f(db.transaction("p", mode).objectStore("p"));
  r.onsuccess = () => res(r.result); r.onerror = () => res();
});
const saveLocal = () => localStorage.setItem("localAlbums", JSON.stringify(local));
const blobUrl = async k => URL.createObjectURL(await tx("readonly", s => s.get(k)));

function shrink(file, max = 1600) {
  return new Promise(res => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = img.width * k; c.height = img.height * k;
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(b => { URL.revokeObjectURL(u); res(b || file); }, "image/jpeg", .85);
    };
    img.onerror = () => res(file);
    img.src = u;
  });
}

function card(cover, icon, name, sub, onclick) {
  const d = document.createElement("div"); d.className = "card";
  d.innerHTML = `<div class="cv"${cover ? ` style="background-image:url(${cover})"` : ""}>${cover ? "" : icon}</div><b></b><small></small>`;
  d.querySelector("b").textContent = name; d.querySelector("small").textContent = sub;
  d.onclick = onclick; view.append(d);
}

// 第一層：客廳玄關，每個類型是一扇門（Cooking = 廚房）
function home() {
  cat = cur = null; setBg(""); title.textContent = "歡迎回家";
  $("back").hidden = $("addBtn").hidden = $("newBtn").hidden = true;
  view.className = ""; view.innerHTML = `<div class="hero"><div class="room"></div><div class="welcome">Welcome Home<small>想吃點什麼？</small></div><div class="doors"></div></div>`;
  const doors = view.querySelector(".doors"), room = view.querySelector(".room");
  for (const c of window.CATEGORIES) {
    const n = c.albums.length + local.filter(a => a.cat === c.id).length;
    const b = document.createElement("button");
    b.innerHTML = `<span>${c.icon}</span>${c.door || c.title}<small>${c.title} · ${n} 本</small>`;
    b.onclick = () => { room.classList.add("walk"); doors.style.opacity = 0; setTimeout(() => { location.href = "walk.html"; }, 800); };  // 往前走進去，進到 3D 房間
    doors.append(b);
  }
  const w = document.createElement("a"); w.className = "walk3d"; w.innerHTML = "🖼️ 平面相簿<small>不用走路，直接看清單</small>"; w.href = "#list"; w.onclick = e => { e.preventDefault(); category(window.CATEGORIES[0]); }; doors.append(w);
  $("note").textContent = "";
}

// 第二層：類型內的相簿
async function category(c) {
  cat = c; cur = null; setBg(c.bg); title.textContent = c.title;
  $("back").hidden = false; $("newBtn").hidden = false; $("addBtn").hidden = true;
  view.className = "grid albums room-view"; view.innerHTML = "";
  if (c.menu) card("", "🍽️", "菜單 Menu", `${c.menu.reduce((n, g) => n + g.items.length, 0)} 道菜`, () => menu(c));
  for (const a of c.albums) {
    const f = a.cover || (a.photos[0] && a.photos[0].file);
    card(f ? a.folder + f : "", "🖼️", a.title, `${a.photos.length} 張${a.date ? " · " + a.date : ""}`, () => album({ ...a, kind: "site" }));
  }
  for (const a of local.filter(a => a.cat === c.id))
    card(a.keys.length ? await blobUrl(a.keys[0]) : "", "🖼️", a.title + " 📱", `${a.keys.length} 張`, () => album({ ...a, kind: "local" }));
  $("note").textContent = "📱 本機相簿只存在這支手機，清除瀏覽器資料就會消失。要公開分享請把照片放進 album/photos/ 並更新 albums.js。";
}

// 菜單：分類 → 菜色（有照片就顯示，點開可放大）
function menu(c) {
  cur = { menu: true }; setBg(c.bg); title.textContent = c.title + " 菜單";
  $("addBtn").hidden = $("newBtn").hidden = true; $("note").textContent = "";
  view.className = "menu"; view.innerHTML = ""; items = [];
  for (const g of c.menu) {
    const h = document.createElement("h2"); h.textContent = g.section; view.append(h);
    for (const d of g.items) {
      const row = document.createElement("div"); row.className = "dish";
      const src = d.img ? (c.menuFolder || "") + d.img : "";
      row.innerHTML = `<div class="dp"${src ? ` style="background-image:url(${src})"` : ""}>${src ? "" : d.emoji || "🍽️"}</div><div class="di"><b></b><small></small></div><span class="pr"></span>`;
      row.querySelector("b").textContent = d.name; row.querySelector("small").textContent = d.desc || "";
      row.querySelector(".pr").textContent = d.price || "";
      if (src) { const i = items.push({ src, cap: d.name }) - 1; row.querySelector(".dp").onclick = () => lb(i); }
      view.append(row);
    }
  }
}

// 第三層：照片
async function album(a) {
  cur = a; setBg(""); title.textContent = a.title;
  $("addBtn").hidden = a.kind !== "local"; $("newBtn").hidden = true;
  view.className = "grid"; view.innerHTML = ""; items = [];
  if (a.kind === "site") items = a.photos.map(p => ({ src: a.folder + p.file, cap: p.caption || "" }));
  else for (const k of a.keys) items.push({ src: await blobUrl(k), cap: "", key: k });
  if (!items.length) view.innerHTML = `<div class="empty">還沒有照片<br>${a.kind === "local" ? "按右上角「＋ 加照片」" : "把照片放進資料夾並更新 albums.js"}</div>`;
  items.forEach((it, i) => { const d = document.createElement("div"); d.className = "ph"; d.style.backgroundImage = `url(${it.src})`; d.onclick = () => lb(i); view.append(d); });
}

function lb(i) {
  idx = (i + items.length) % items.length; const it = items[idx];
  $("lb").hidden = false; $("big").src = it.src; $("cap").textContent = it.cap; $("del").hidden = it.key === undefined;
}

$("x").onclick = () => $("lb").hidden = true;
$("prev").onclick = () => lb(idx - 1);
$("next").onclick = () => lb(idx + 1);
document.addEventListener("keydown", e => {
  if ($("lb").hidden) return;
  if (e.key === "Escape") $("x").click(); if (e.key === "ArrowLeft") lb(idx - 1); if (e.key === "ArrowRight") lb(idx + 1);
});
let sx; $("lb").addEventListener("touchstart", e => sx = e.touches[0].clientX);
$("lb").addEventListener("touchend", e => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) lb(idx + (dx < 0 ? 1 : -1)); });
$("back").onclick = e => { e.preventDefault(); cur ? category(cat) : home(); };

$("newBtn").onclick = () => {
  const t = prompt("新相簿名稱"); if (!t) return;
  local.push({ id: "l" + Date.now(), cat: cat.id, title: t, date: new Date().toISOString().slice(0, 7), keys: [] });
  saveLocal(); category(cat);
};
$("file").onchange = async e => {
  const target = local.find(a => a.id === cur.id);
  for (const f of e.target.files) { const b = await shrink(f); target.keys.push(await tx("readwrite", s => s.add(b))); }
  e.target.value = ""; saveLocal(); album({ ...target, kind: "local" });
};
$("del").onclick = async () => {
  if (!confirm("刪除這張照片？")) return;
  const k = items[idx].key, target = local.find(a => a.id === cur.id);
  await tx("readwrite", s => s.delete(k));
  target.keys = target.keys.filter(x => x !== k); saveLocal(); $("lb").hidden = true; album({ ...target, kind: "local" });
};

ready.then(home);
