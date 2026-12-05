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

const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const setView = v => { document.body.dataset.v = v; scrollTo(0, 0); };
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .12 });
const reveal = () => view.querySelectorAll(".rv").forEach((el, i) => { el.style.transitionDelay = (i % 4) * 80 + "ms"; io.observe(el); });

function card(cover, icon, name, sub, onclick, parent = view) {
  const d = document.createElement("div"); d.className = "card rv";
  d.innerHTML = `<div class="cv"${cover ? ` style="background-image:url('${cover}')"` : ""}>${cover ? "" : `<span>${icon}</span>`}</div><b></b><small></small>`;
  d.querySelector("b").textContent = name; d.querySelector("small").textContent = sub;
  d.onclick = onclick; parent.append(d);
}

// 第一層：全螢幕首頁 + 類型
function home() {
  cat = cur = null; setBg(""); setView("home"); title.textContent = "Album";
  $("back").hidden = $("addBtn").hidden = $("newBtn").hidden = true;
  view.className = "home";
  view.innerHTML = `<section class="hero"><div class="heroimg" style="background-image:url('img/living.webp')"></div>
    <div class="tl">DAVID</div><div class="br">ALBUM</div>
    <div class="bl"><p>A quiet collection of meals, places and ordinary days.<br><span>料理、旅行與日常的相簿。</span></p><a class="cta" href="#cats">Explore Albums <i>→</i></a></div></section>
    <section class="cats" id="cats"><h2 class="rv">Collections<small>類型</small></h2></section>`;
  const box = view.querySelector(".cats");
  window.CATEGORIES.forEach((c, i) => {
    const n = c.albums.length + local.filter(a => a.cat === c.id).length;
    const d = document.createElement("a"); d.href = "#"; d.className = "cat rv" + (i % 2 ? " alt" : "");
    d.innerHTML = `<div class="catimg" style="${c.bg ? `background-image:url('${c.bg}')` : ""}"></div><div class="catt"><em>${String(i + 1).padStart(2, "0")}</em><b>${esc(c.title.replace(/ .*/, ""))}</b><span>${esc(c.title.replace(/^\S+\s*/, ""))} · ${n} ${n === 1 ? "album" : "albums"}</span></div>`;
    d.onclick = e => { e.preventDefault(); category(c); };
    box.append(d);
  });
  $("note").textContent = ""; reveal();
}

// 第二層：類型內的相簿
async function category(c) {
  cat = c; cur = null; setBg(""); setView("cat"); title.textContent = c.title;
  $("back").hidden = false; $("newBtn").hidden = false; $("addBtn").hidden = true;
  view.className = "list";
  view.innerHTML = `<div class="pagehead rv"><small>Collection</small><h2>${esc(c.title)}</h2></div><div class="grid albums"></div>`;
  const g = view.querySelector(".grid");
  const add = (cover, icon, name, sub, fn) => card(cover, icon, name, sub, fn, g);
  if (c.menuUrl) add("", "◇", "Menu 菜單", "All dishes 查看全部料理", () => { location.href = c.menuUrl; });
  for (const a of c.albums) {
    const f = a.cover || (a.photos[0] && a.photos[0].file);
    add(f ? a.folder + f : "", "◌", a.title, `${a.photos.length} photos${a.date ? " · " + a.date : ""}`, () => album({ ...a, kind: "site" }));
  }
  for (const a of local.filter(a => a.cat === c.id))
    add(a.keys.length ? await blobUrl(a.keys[0]) : "", "◌", a.title + " ·device", `${a.keys.length} photos`, () => album({ ...a, kind: "local" }));
  $("note").textContent = "Device albums stay on this phone only. To publish, put photos in album/photos/ and update albums.js. 本機相簿只存在這支手機。";
  reveal();
}

// 第三層：照片
async function album(a) {
  cur = a; setBg(""); setView("album"); title.textContent = a.title;
  $("addBtn").hidden = a.kind !== "local"; $("newBtn").hidden = true;
  view.className = "list"; items = [];
  if (a.kind === "site") items = a.photos.map(p => ({ src: a.folder + p.file, cap: p.caption || "" }));
  else for (const k of a.keys) items.push({ src: await blobUrl(k), cap: "", key: k });
  view.innerHTML = `<div class="pagehead rv"><small>${esc(cat ? cat.title : "")}${a.date ? " · " + esc(a.date) : ""}</small><h2>${esc(a.title)}</h2></div>`;
  if (!items.length) { view.insertAdjacentHTML("beforeend", `<div class="empty rv"><i>No photos yet</i><p>${a.kind === "local" ? "Tap “Add photos” to start this album.<br>按右上角「Add photos」加入第一張照片。" : "Put photos in this album’s folder and list them in albums.js.<br>把照片放進資料夾並更新 albums.js。"}</p></div>`); }
  else { const m = document.createElement("div"); m.className = "masonry"; view.append(m);
    items.forEach((it, i) => { const im = document.createElement("img"); im.src = it.src; im.loading = "lazy"; im.alt = it.cap; im.className = "rv"; im.onclick = () => lb(i); m.append(im); }); }
  reveal();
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
$("brand").onclick = e => { e.preventDefault(); home(); };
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
