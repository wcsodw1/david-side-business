(() => {
  "use strict";

  /* ============================================================
     密碼：只存 SHA-256 雜湊，不存明碼。
     要換密碼：在終端機執行  printf '新密碼' | shasum -a 256
     再把結果貼到下面 PASS_HASH。
     ⚠ 這是「前端擋門」：網站是靜態的，雜湊會公開在原始碼裡，
       足以擋一般訪客，但擋不住有心人。請勿放真正機密的資料。
     ============================================================ */
  const PASS_HASH = "e35cb0b39a3c9730ea7744c873ba8708f63d7f663acf56223045ab88f3167a1c";
  const HOUSE_ONLY = !!window.HOUSE_ONLY;   // house.html：只給訪客用的獨立登入頁（沒有 Admin 選項，Admin / Aeris / Gallery 密碼不通過）
  const KEY = HOUSE_ONLY ? "dsb-house-unlocked" : "dsb-unlocked";   // 獨立登入狀態，不跟 David 自己的登入互相影響
  const OFFICE_KEY = "dsb-office", OFFICE_HASH = "e6207542afa9e43cb59bf41af439c06ebb9a5b1c0652e3dcdb14b0b81931873a";   // 辦公室另設密碼（只存 SHA-256，不存明碼）
  let updTab = "gallery";   // 最新動態：藝廊 / TPI
  let officeTab = "tpi";   // 辦公室上方兩個類型：gallery（Side Business 儀表板）/ tpi（TPI 工作區）
  let wbPage = 0;   // 辦公室看板目前在第幾頁
  const officeOpen = () => { if (window.PERSONA === "david") return true;   // David 不用辦公室密碼（2026-11-29）
    try { return sessionStorage.getItem(OFFICE_KEY) === OFFICE_HASH; } catch (_) { return false; } };
  // 手機（觸控＋窄螢幕，含加到主畫面的 App）：一層登入 —— 人臉或網站密碼通過就直接進辦公室，不再問辦公室密碼；一進去先看「目前專案進度」（David 2026-11-28）
  const PHONE = (() => { try { return matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) <= 600; } catch (_) { return false; } })();
  window.IS_PHONE = PHONE; if (PHONE) document.documentElement.classList.add("phone");
  const openOffice = () => { try { sessionStorage.setItem(OFFICE_KEY, OFFICE_HASH); } catch (_) {} };
  // 辦公室權限閘：機器人 / AI 總管也要先輸入辦公室密碼（這個分頁輸入過一次就不再問）
  window.OfficeGate = {
    isOpen: () => officeOpen(),
    require(cb) {
      if (officeOpen()) return cb();
      if (document.getElementById("ogOv")) return;
      const ov = document.createElement("div"); ov.id = "ogOv";
      ov.innerHTML = `<form class="og-card" autocomplete="off"><h3>🔒 辦公室權限</h3><p>機器人 / AI 總管在辦公室裡，請輸入辦公室密碼。</p><button type="button" data-face class="og-facebtn" hidden>👤 人臉進入</button><input type="password" placeholder="辦公室密碼" aria-label="辦公室密碼"><div class="og-err"></div><div class="og-b"><button type="button" data-no>取消</button><button type="submit">進入</button></div></form>`;
      document.body.appendChild(ov);
      const f = ov.querySelector("form"), inp = ov.querySelector("input"), err = ov.querySelector(".og-err"), done = () => { ov.parentNode && ov.parentNode.removeChild(ov); };
      ["keydown", "keyup", "keypress"].forEach((t) => ov.addEventListener(t, (e) => { e.stopPropagation(); if (t === "keydown" && e.key === "Escape") done(); }));
      ov.querySelector("[data-no]").addEventListener("click", done);
      f.addEventListener("submit", async (e) => { e.preventDefault(); const v = inp.value.trim(); if (!v) return; if (await sha256(v) === OFFICE_HASH) { try { sessionStorage.setItem(OFFICE_KEY, OFFICE_HASH); } catch (_) {} done(); cb(); } else { err.textContent = "密碼不正確"; f.classList.remove("shake"); void f.offsetWidth; f.classList.add("shake"); inp.select(); } });
      const F = window.FaceLogin;
      if (F && F.enrolled()) {   // 人臉優先：先跳出鏡頭，不行再輸入密碼
        const p = ov.querySelector("p"); if (p) p.textContent = "按「人臉進入」用鏡頭；不行的話，請輸入辦公室密碼。";
        const fb = ov.querySelector("[data-face]"); fb.hidden = false;
        const go = async () => { const c = await F.scan(); if (!c || !ov.isConnected) return; try { sessionStorage.setItem(OFFICE_KEY, OFFICE_HASH); } catch (_) {} if (c.tp && window.TpiVault) await window.TpiVault.unlock(c.tp, c.tk); done(); cb(); };
        fb.addEventListener("click", go); setTimeout(go, 200);
      } else { const p = ov.querySelector("p"); if (p) p.textContent = "請輸入辦公室密碼。（登入後到「其他 → 人臉登錄」設定這台裝置，之後按辦公室就直接刷臉）"; setTimeout(() => inp.focus(), 30); }
    },
  };
  const AERIS_HASH = "d0f5fe6b15cee2b54a6a8acb222a35cea48bb69171af2ff42d4049bd067fc1f8";                     // Aeris 玩家密碼（不分大小寫，只存雜湊）
  const AERIS_ALT = ["d66a93cd9ae701f79c00514fff5ac6846623e5b61c3113b0a1482369b4861a6c"];                    // 常見的另一種拼法                     // 朋友用的密碼（Aeris 玩家模式），只存雜湊
  const GUEST_HASH = "1a8733e759e0b93e4d9325f10c036b29c5eefa4842d9d75b397fe5b845bf4bad";   // 訪客「林晏如」的密碼 guest-LYJ（不分大小寫，只存雜湊）：原本 guest 與 LYJ 兩組合併成這一組；只能在二樓房間走動，看不到屋外，不能進辦公室 / 白板 / NEWS
  const LYJ_HASH = GUEST_HASH;   // 同一組（guest-LYJ）：登入後歡迎詞顯示「林晏如」
  const GALLERY_HASH = "549fdf0c2549bbdefb86167a8a822ec88fc03bd4caedb060b62a2050bf71636a";   // 訪客「guest-gallery」密碼（不分大小寫，只存雜湊）：可逛 3D 藝廊，但沒有機器人 / AI 總管 / 專案進度 / 辦公室 / NEWS
  const ALBERT_HASH = "894b099cdfd6e15b4693e9595e7e7ce2331850efca914c90cdbf65b8eea8f6f3";   // 訪客「AlbertYao」的密碼 guest-Albert（不分大小寫，只存雜湊）：來看房的男生訪客，只能在二樓房間走動；外型是男生（黑色立領襯衫）
  const LYH_HASH = "296ae7f3aeb58aabff093df1ca33c1cad410ae4774ae54adf7f169da96a6ca7e";   // 訪客「林彥宏」的密碼 guest-林彥宏（不分大小寫，只存雜湊）：權限同 guest-Albert，只能在二樓房間走動；外型 lyh（黑色飛行外套＋白襯衫）
  const HAMMOND_HASH = "107f21f83d02d4f89209f9cb6e8fd09fcd316c7eaa38fd97e145c71b82583a2d";   // 訪客「Hammond」的密碼 guest-Hammond（不分大小寫，只存雜湊）：和女友一起來看房 —— 登入的人是 Hammond，女友在 3D 裡跟著他走（js/companion.js）；權限同其他房間訪客
  const GUEST_ALT = [ALBERT_HASH, LYH_HASH, HAMMOND_HASH];
  const setGuestWho = (h) => {   // 訪客的名字、外型、同行者（登入與重新開網頁都用這一個）
    window.GUEST_NAME = h === LYJ_HASH ? "林晏如" : h === ALBERT_HASH ? "AlbertYao" : h === LYH_HASH ? "林彥宏" : h === HAMMOND_HASH ? "Hammond" : "訪客";
    window.GUEST_AVATAR = h === ALBERT_HASH ? "albert" : h === LYH_HASH ? "lyh" : h === HAMMOND_HASH ? "hammond" : "guest";
    window.GUEST_COMPANION = h === HAMMOND_HASH ? "hgf" : ""; window.GUEST_WITH = h === HAMMOND_HASH ? "女友" : "";
    // 中英雙語（外國房客）：英文為主、中文為輔（小字）—— 歡迎詞、房仲介紹、按鈕與提示（gallery3d.js / presence.js 看 window.GUEST_BI）
    window.GUEST_BI = h === HAMMOND_HASH; window.GUEST_WITH_EN = h === HAMMOND_HASH ? "girlfriend" : "";
    for (const [id, en] of [["switchBtn", "Switch"], ["lockBtn", "Lock"]]) { const b = document.getElementById(id); if (!b) continue; if (!b.dataset.orig) b.dataset.orig = b.textContent; if (window.GUEST_BI) b.innerHTML = `${en} <small class="bi-sub-i">${b.dataset.orig}</small>`; else b.textContent = b.dataset.orig; }
  };
  const AGENT_HASH = "3cce5ca57826b4509c7d1ffea69aaa803428a73c7838065a249c9c44f3d0e89e";   // 房仲 David 的密碼 guest-agent（只存雜湊）：跟訪客同一個二樓空間；沒人登入時，房仲 David 站在門口講解
  const VIEWER_HASH = "";   // （唯讀客人模式已停用：david-guest 改為一般訪客，專案進度 / AI / 機器人只有 admin 能用）   // 客人（唯讀）密碼 david-guest（不分大小寫，只存雜湊）：只能看辦公室儀表板 / 專案進度表 / 進度總覽 / 專案頁，不能改任何資料、沒有 AI 總管 / NEWS / 3D 藝廊
  window.PERSONA = "david"; window.GUESTLIKE = false; window.VIEWER = false; window.GALLERYGUEST = false;
  const setGallery = () => { window.PERSONA = "gallery"; window.GALLERYGUEST = true; window.GUESTLIKE = false; window.GUEST_NAME = "訪客"; };
  const setViewer = () => { window.PERSONA = "viewer"; window.VIEWER = true; window.GUESTLIKE = false; document.body.classList.add("viewer"); };

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- SHA-256（crypto.subtle 不可用時的備援） ---------- */
  function sha256Fallback(bytes) {
    const K = [], H = [];
    for (let p = 2, n = 0; n < 64; p++) {
      let prime = true;
      for (let i = 2; i * i <= p; i++) if (p % i === 0) { prime = false; break; }
      if (!prime) continue;
      if (n < 8) H[n] = (Math.pow(p, 1 / 2) % 1 * 4294967296) | 0;
      K[n++] = (Math.pow(p, 1 / 3) % 1 * 4294967296) | 0;
    }
    const l = bytes.length, total = ((l + 9 + 63) >> 6) << 6;
    const buf = new Uint8Array(total); buf.set(bytes); buf[l] = 0x80;
    const dv = new DataView(buf.buffer);
    dv.setUint32(total - 4, (l * 8) >>> 0);
    dv.setUint32(total - 8, Math.floor(l * 8 / 4294967296));
    let h = H.slice(); const w = new Int32Array(64);
    for (let o = 0; o < total; o += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getInt32(o + i * 4);
      for (let i = 16; i < 64; i++) {
        const a = w[i - 15], b = w[i - 2];
        const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
        const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      let [a, b, c, d, e, f, g, hh] = h;
      for (let i = 0; i < 64; i++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const t1 = (hh + S1 + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const t2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      h = [h[0] + a | 0, h[1] + b | 0, h[2] + c | 0, h[3] + d | 0, h[4] + e | 0, h[5] + f | 0, h[6] + g | 0, h[7] + hh | 0];
    }
    return h.map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
  }
  async function sha256(text) {
    const bytes = new TextEncoder().encode(text);
    if (window.crypto && crypto.subtle) {
      const d = await crypto.subtle.digest("SHA-256", bytes);
      return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    return sha256Fallback(bytes);
  }

  /* ---------- 資料 ---------- */
  /* TPI「最近新增」：新的在上，滑過去展開，可往下捲看更早的；時間到分鐘 */
  const pad2 = (n) => String(n).padStart(2, "0");
  const stamp = (ms, dateOnly) => { const d = new Date(ms); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}` + (dateOnly ? "" : ` ${pad2(d.getHours())}:${pad2(d.getMinutes())}`); };
  const feedHtml = (p) => {
    const it = [];
    ((window.Store && window.Store.acts && window.Store.acts(p.id)) || []).forEach((a) => it.push({ at: a.at, text: a.text }));
    (p.updates || []).forEach((u) => { if (/專案頁建立|辦公室建立/.test(u.title || "")) return; const at = u.at || new Date((u.date || "1970-01-01") + "T00:00:00").getTime(); if (!u.local || !u.at) it.push({ at, day: !u.at, text: (u.title || "") + (u.text && u.text !== u.title ? "：" + u.text : "") }); });
    (p.tasks || []).forEach((t) => (t.log || []).forEach((l) => { if (!l.at) it.push({ at: new Date((l.d || "1970-01-01") + "T00:00:00").getTime(), day: true, text: `${t.name}：${l.k || "狀態"} ${l.text}` }); }));
    it.sort((a, b) => b.at - a.at);
    const last = it[0];
    return `<div class="tz-feed" tabindex="0"><div class="tf-bar"><b>最近新增</b><span class="tf-last">${last ? esc(stamp(last.at, last.day)) + " · " + esc(last.text) : "還沒有新增事件"}</span><i>${it.length} 筆 ▾</i></div>${it.length ? `<ul class="tf-list">${it.map((x) => `<li><time>${esc(stamp(x.at, x.day))}</time><span>${esc(x.text)}</span></li>`).join("")}</ul>` : ""}</div>`;
  };

  const P = window.PROJECTS || [];
  const S = window.STATUS || {};
  const SITE = window.SITE || {};
  const HUES = [338, 24, 262, 198, 150, 12, 290, 44, 220, 170];
  const hue = (i) => HUES[i % HUES.length];
  const grad = (i) => {
    const h = hue(i);
    return `radial-gradient(120% 90% at 85% 10%, hsl(${h} 90% 72%) 0, transparent 55%),` +
           `linear-gradient(160deg, hsl(${(h + 30) % 360} 70% 45%), hsl(${(h + 250) % 360} 55% 22%))`;
  };
  const accent = (i) => `hsl(${hue(i)} 90% 72%)`;
  const initial = (p) => esc((p.name.match(/[A-Za-z0-9一-龥]/) || ["•"])[0].toUpperCase());
  const st = (p) => S[p.status] || { label: p.status, color: "#aaa" };
  const latest = (p) => (p.updates && p.updates[0]) || null;
  const fmt = (d) => String(d || "").replace(/-/g, ".");

  /* ---------- Mega menu ---------- */
  function buildMega() {
    const PS = P.filter((p) => p.category !== "Work"), tpi = P.find((p) => p.id === "tpi");
    const item = (p) => `
      <a class="mega-item" role="menuitem" href="#/p/${esc(p.id)}" style="--c:${accent(P.indexOf(p))}">
        <span class="mega-name">${esc(p.name)}</span>
        <span class="mega-meta"><i class="pill-dot" style="background:${st(p).color}"></i>${esc(st(p).label)}</span>
        <span class="mega-pg" title="完成度 ${p.progress ?? 0}%"><i style="width:${p.progress ?? 0}%"></i><b>${p.progress ?? 0}%</b></span>
      </a>`;
    const grids = {
      gallery: PS.map(item).join(""),
      tpi: tpi ? `<a class="mega-item mega-wide" role="menuitem" href="#/office" data-mego="tpi" style="--c:${accent(P.indexOf(tpi))}"><span class="mega-name">TPI 工作區</span><span class="mega-meta">專案進度 + 專屬 AI</span><span class="mega-pg"><b>進入 →</b></span></a>` + (tpi.next ? `<p class="mega-note"><b>NEXT</b>${esc(tpi.next)}</p>` : "") : "",
    };
    const heads = { gallery: `${PS.length} 個正在長大的夢`, tpi: "TPI · 本業工作" };
    const grid = $("#megaGrid"), h3 = $(".mega-intro h3");
    const show = (k) => { grid.innerHTML = grids[k] || grids.gallery; if (h3) h3.textContent = heads[k] || heads.gallery; $$("[data-mo]", $("#mega")).forEach((b) => b.classList.toggle("on", b.dataset.mo === k)); };
    const go = (k) => { officeTab = k; if (location.hash === "#/office") render(); else location.hash = "#/office"; };
    $$("[data-mo]", $("#mega")).forEach((b) => { if (b.__mo) return; b.__mo = true; b.addEventListener("mouseenter", () => show(b.dataset.mo)); b.addEventListener("focus", () => show(b.dataset.mo)); b.addEventListener("click", () => go(b.dataset.mo)); });
    if (!grid.__mg) { grid.__mg = true; grid.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest("[data-mego]"); if (a) { e.preventDefault(); go(a.dataset.mego); } }); }
    show(tpi ? "tpi" : "gallery");
    if (window.Schedule && window.Schedule.attachTip) window.Schedule.attachTip($("#megaGrid"), ".mega-item[href^='#/p/']", (el) => { const id = decodeURIComponent((el.getAttribute("href") || "").replace("#/p/", "")); return P.find((x) => x.id === id); }, (p) => accent(P.indexOf(p)));   // 選單裡滑過專案 → 浮出它自己的進度表
  }

  const nav = $("#nav"), mega = $("#mega"), scrim = $("#megaScrim"), trig = $("#megaTrigger"), megaLink = $("#megaLink");
  let megaTimer;
  const openMega = () => {
    if (window.innerWidth <= 960) return;
    clearTimeout(megaTimer);
    mega.classList.add("open"); scrim.classList.add("on"); nav.classList.add("mega-open"); trig.classList.add("hot");
    megaLink.setAttribute("aria-expanded", "true");
  };
  const closeMega = (delay = 160) => {
    clearTimeout(megaTimer);
    megaTimer = setTimeout(() => {
      mega.classList.remove("open"); scrim.classList.remove("on"); nav.classList.remove("mega-open"); trig.classList.remove("hot");
      megaLink.setAttribute("aria-expanded", "false");
    }, delay);
  };
  [trig, mega].forEach((el) => { el.addEventListener("mouseenter", openMega); el.addEventListener("mouseleave", () => closeMega()); });
  trig.addEventListener("focusin", openMega);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (window.News && window.News.isOpen()) { window.News.close(); return; }
    if (window.Gallery3D && window.Gallery3D.closeOverlay()) return;   // 先關白板
    if (window.Director && window.Director.dismiss()) return;           // 再關館長對話
    if (window.Aeris && window.Aeris.dismiss()) return;              // 再關 Aeris 聊天
    if (window.Gallery3D && window.Gallery3D.active && window.Gallery3D.exitRoom()) return; // 在房間裡 → 走出門
    closeMega(0);
    if (!document.body.classList.contains("locked") && location.hash.replace(/^#\/?/, "")) location.hash = "#/";
  });
  mega.addEventListener("click", (e) => { if (e.target.closest("a")) closeMega(0); });

  // 雙擊「← / A」＝退出一層（所有地方通用）。藝廊內的白板 / 房間由 gallery3d 自己處理。
  let lastDownApp = 0;
  document.addEventListener("keydown", (e) => {
    if (e.repeat || (e.code !== "ArrowLeft" && e.code !== "KeyA") || e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.body.classList.contains("locked")) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
    const n = performance.now(), second = n - lastDownApp < 350; lastDownApp = n;
    if (!second) return;
    let acted = false;
    if (window.News && window.News.isOpen()) { window.News.close(); acted = true; }
    else if (location.hash.replace(/^#\/?/, "")) { location.hash = "#/"; acted = true; }   // 專案頁 / 辦公室 / 總覽 / 動態 → 回藝廊
    if (acted) { lastDownApp = 0; e.preventDefault(); e.__dsbHandled = true; }
  });

  $("#burger").addEventListener("click", () => {
    const on = nav.classList.toggle("menu-open");
    $("#burger").setAttribute("aria-expanded", String(on));
  });
  $(".nav-links").addEventListener("click", (e) => { if (e.target.closest("a")) { nav.classList.remove("menu-open"); $("#burger").setAttribute("aria-expanded", "false"); } });

  /* ---------- 畫作視差 ---------- */
  const layers = $$("#painting .layer");
  window.addEventListener("pointermove", (e) => {
    if (document.body.classList.contains("dim") || (window.Gallery && window.Gallery.active) || (window.Gallery3D && window.Gallery3D.active)) return;
    const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
    layers.forEach((l) => {
      const d = +l.dataset.depth || 0;
      l.style.transform = `translate(${(-x * d * 1.6).toFixed(1)}px, ${(-y * d * 0.8).toFixed(1)}px)`;
    });
  }, { passive: true });

  /* ---------- 畫面 ---------- */
  const app = $("#app");

  function card(p, i) {
    const l = latest(p);
    return `
      <a class="card" href="#/p/${esc(p.id)}" style="--g:${grad(i)}">
        <span class="cat">${esc(p.category)}</span>
        <h3>${esc(p.name)}</h3>
        <span class="zh">${esc(p.zh)}</span>
        <p class="sum">${esc(l ? l.title : p.summary)}${l ? `<br><small style="opacity:.7">${fmt(l.date)}</small>` : ""}</p>
        <div class="foot">
          <span class="status"><i class="pill-dot" style="background:${st(p).color}"></i>${esc(st(p).label)}<span class="pct">${p.progress ?? 0}%</span></span>
          <div class="bar"><i data-w="${p.progress ?? 0}"></i></div>
        </div>
      </a>`;
  }

  // ---- 目前專案進度（#/progress）：可直接在頁面上改 / 新增 / 刪除；存在這台裝置（localStorage），預設值來自 data/projects.js ----
  const PG_KEY = "dsb-progress", PG_SECS = ["top", "on", "todo", "block"], PG_LABEL = { top: "Main Job", on: "On-Process", todo: "TODO", block: "Block" }, PG_TITLE = { top: "🔝 Main Job (TOP)", on: "🔥 On-Process", todo: "📝 TODO", block: "🧱 Block" };
  let pgFresh = null;   // 剛儲存的那一筆：重畫後捲到它並閃一下
  let pgEdit = null;   // { s: 區塊序號, i: 項目序號（-1 = 新增中） }
  const pgLocal = () => { try { return !!localStorage.getItem(PG_KEY); } catch (_) { return false; } };
  const pgBoard = () => { try { const t = localStorage.getItem(PG_KEY); if (t) { const b = JSON.parse(t); if (b && Array.isArray(b.sections)) return b; } } catch (_) {} return JSON.parse(JSON.stringify(SITE.progressBoard || { sections: [] })); };
  const pgSave = (b) => { const d = new Date(); b.updated = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; b.rev = Date.now(); try { localStorage.setItem(PG_KEY, JSON.stringify(b)); } catch (_) {} pgPush(b); };
  const pgNormPct = (v) => { v = String(v || "").trim().replace(/％/g, "%"); if (!v) return "—"; if (/^\d+(\s*-\s*\d+)?$/.test(v)) v += "%"; return v.replace(/\s+/g, ""); };
  // ---- 雲端同步（Supabase）：SITE.sync = { url, anon } 有填才啟用；同步金鑰存在各裝置 localStorage（只在 App 裡輸入一次）----
  const SYNC_KEY = "dsb-sync-key";
  let pgSyncMsg = "", pgLastPull = 0;
  const syncCfg = () => (SITE.sync && SITE.sync.url && SITE.sync.anon ? SITE.sync : null);
  const syncKey = () => { try { return localStorage.getItem(SYNC_KEY) || ""; } catch (_) { return ""; } };
  const syncOn = () => !!(syncCfg() && syncKey());
  const syncRpc = async (fn, body) => { const c = syncCfg(); const r = await fetch(c.url.replace(/\/+$/, "") + "/rest/v1/rpc/" + fn, { method: "POST", headers: { "Content-Type": "application/json", apikey: c.anon, Authorization: "Bearer " + c.anon }, body: JSON.stringify(body) }); if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); };
  const syncShow = (t) => { pgSyncMsg = t; const el = document.querySelector("[data-pgsync]"); if (el) el.textContent = t; };
  const nowHM = () => { const d = new Date(); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
  const pgPush = async (b) => { if (!syncOn()) return; try { const r = await syncRpc("set_progress", { p_key: syncKey(), p_data: b, p_rev: b.rev || Date.now() }); syncShow(r && r.error ? "⚠️ 同步金鑰不對" : "☁️ 已同步 " + nowHM()); } catch (_) { syncShow("☁️ 離線，這次的修改會在下次連線時同步"); } };
  // 回傳 true = 雲端比較新，已換成雲端版本（要重畫）
  const pgPull = async (force) => {
    if (!syncOn() || (!force && Date.now() - pgLastPull < 4000)) return false; pgLastPull = Date.now();
    try {
      const r = await syncRpc("get_progress", { p_key: syncKey() });
      if (r && r.error) { syncShow("⚠️ 同步金鑰不對"); return false; }
      let local = null; try { local = JSON.parse(localStorage.getItem(PG_KEY) || "null"); } catch (_) {}
      const lrev = local && local.rev ? local.rev : 0, rrev = r && r.rev ? r.rev : 0;
      if (r && r.empty || (local && lrev > rrev)) { const b = local || pgBoard(); if (!b.rev) b.rev = Date.now(); try { localStorage.setItem(PG_KEY, JSON.stringify(b)); } catch (_) {} await pgPush(b); return false; }
      if (rrev > lrev && r.data && Array.isArray(r.data.sections)) { r.data.rev = rrev; try { localStorage.setItem(PG_KEY, JSON.stringify(r.data)); } catch (_) {} syncShow("☁️ 已同步 " + nowHM()); return true; }
      syncShow("☁️ 已同步 " + nowHM()); return false;
    } catch (_) { syncShow("☁️ 離線，稍後自動同步"); return false; }
  };
  function bindProgress() {
    const again = () => { const y = scrollY; render(); scrollTo(0, y); };
    const pair = (v) => String(v).split(":").map(Number);
    if (syncOn()) pgPull().then((ch) => { if (ch && !pgEdit) again(); });   // 進這頁就先看雲端有沒有比較新的
    const sk = $("[data-pgsynckey]", app); if (sk) sk.addEventListener("submit", async (e) => { e.preventDefault(); const k = sk.k.value.trim(); if (!k) return; try { localStorage.setItem(SYNC_KEY, k); } catch (_) {} pgLastPull = 0; const ch = await pgPull(true); if (/金鑰不對/.test(pgSyncMsg)) { try { localStorage.removeItem(SYNC_KEY); } catch (_) {} alert("同步金鑰不對，請再輸入一次"); } again(); });
    const so = $("[data-pgsyncoff]", app); if (so) so.addEventListener("click", () => { if (!confirm("關閉這台裝置的雲端同步？（進度資料仍保留在這台，只是不再和雲端同步）")) return; try { localStorage.removeItem(SYNC_KEY); } catch (_) {} pgSyncMsg = ""; again(); });
    if (pgFresh) { const fr = $(".pg-fresh", app); pgFresh = null; if (fr) setTimeout(() => fr.scrollIntoView({ block: "center", behavior: "smooth" }), 60); }
    $$("[data-pgedit]", app).forEach((b) => b.addEventListener("click", () => { const [s, i] = pair(b.dataset.pgedit); pgEdit = { s, i }; again(); }));
    $$("[data-pgadd]", app).forEach((b) => b.addEventListener("click", () => { pgEdit = { s: +b.dataset.pgadd, i: -1 }; again(); }));
    $$("[data-pgcancel]", app).forEach((b) => b.addEventListener("click", () => { pgEdit = null; again(); }));
    $$("[data-pgdel]", app).forEach((b) => b.addEventListener("click", () => { if (!confirm("刪除這個專案？")) return; const [s, i] = pair(b.dataset.pgdel), B = pgBoard(); if (B.sections[s]) B.sections[s].items.splice(i, 1); pgSave(B); pgEdit = null; again(); }));
    $$("[data-pgform]", app).forEach((f) => { f.addEventListener("submit", (e) => { e.preventDefault(); const [s, i] = pair(f.dataset.pgform), B = pgBoard(), name = f.name.value.trim(); if (!name) return;
      const it = { name, status: PG_LABEL[f.sec.value], rank: f.rank.value.trim(), pct: pgNormPct(f.pct.value), desc: f.desc.value.trim() };
      if (i >= 0 && B.sections[s]) B.sections[s].items.splice(i, 1);   // 先拿掉舊的，更新過的一律跳到（新）區塊最上面
      let dst = B.sections.find((x) => x.key === f.sec.value); if (!dst) { dst = { key: f.sec.value, title: PG_TITLE[f.sec.value], items: [] }; B.sections.push(dst); B.sections.sort((a, c) => PG_SECS.indexOf(a.key) - PG_SECS.indexOf(c.key)); }
      dst.items.unshift(it); pgFresh = { s: B.sections.indexOf(dst), i: 0 };
      pgSave(B); pgEdit = null; again(); }); });
    const pf = $("[data-pgface]", app); if (pf) pf.addEventListener("click", () => { const r = window.__faceEnroll && window.__faceEnroll(); if (r && r.then) r.then(again); });
    const cp = $("[data-pgcopy]", app); if (cp) cp.addEventListener("click", async () => { const txt = "progressBoard: " + JSON.stringify(pgBoard(), null, 2); let ok = false; try { await navigator.clipboard.writeText(txt); ok = true; } catch (_) { const ta = document.createElement("textarea"); ta.value = txt; document.body.appendChild(ta); ta.select(); try { ok = document.execCommand("copy"); } catch (_) {} document.body.removeChild(ta); } cp.textContent = ok ? "✓ 已複製，貼給 Claude 即可" : "複製失敗，請長按選取"; setTimeout(() => { cp.textContent = "📋 複製給 Claude"; }, 2500); });
    const im = $("[data-pgimport]", app), box = $(".pg-imp", app); if (im && box) { im.addEventListener("click", () => { box.hidden = !box.hidden; if (!box.hidden) box.querySelector("textarea").focus(); });
      box.querySelector("[data-pgimpgo]").addEventListener("click", () => { const t = box.querySelector("textarea").value, a0 = t.indexOf("{"), b0 = t.lastIndexOf("}"); let B = null; try { B = JSON.parse(t.slice(a0, b0 + 1)); } catch (_) {} if (!B || !Array.isArray(B.sections)) { alert("看不懂這段內容，請貼上「複製給 Claude」複製出來的整段文字"); return; } if (!confirm("用貼上的內容取代這台裝置目前的進度？")) return; pgSave(B); pgEdit = null; again(); }); }
    const rs = $("[data-pgreset]", app); if (rs) rs.addEventListener("click", () => { if (!confirm("還原成網站上的版本？這台裝置上改的會消失。")) return; if (syncOn()) pgSave(JSON.parse(JSON.stringify(SITE.progressBoard || { sections: [] }))); else { try { localStorage.removeItem(PG_KEY); } catch (_) {} } pgEdit = null; again(); });
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && syncOn() && /^#\/(progress|office)/.test(location.hash) && !pgEdit) pgPull().then((ch) => { if (ch && !pgEdit) render(); }); });
  setInterval(() => { if (!document.hidden && syncOn() && /^#\/(progress|office)/.test(location.hash) && !pgEdit) pgPull(true).then((ch) => { if (ch && !pgEdit) { const y = scrollY; render(); scrollTo(0, y); } }); }, 30000);
  const views = {
    home() {
      return `<section class="gallery" id="gallery" aria-label="藝廊：用左右鍵走路"></section>`;
    },
    progress() {   // 手機首頁：目前專案進度（預設資料在 data/projects.js 的 SITE.progressBoard；在這台裝置上改的存在 localStorage "dsb-progress"）
      const B = pgBoard(), me = window.PERSONA === "david";
      const rng = (s) => { const m = String(s || "").match(/(\d+)(?:\s*-\s*(\d+))?\s*%/); if (!m) return null; const a = +m[1], b = m[2] ? +m[2] : a; return [Math.min(a, b), Math.min(100, Math.max(a, b))]; };
      const bar = (s) => { const r = rng(s); if (!r) return `<span class="pg-pct none">—</span>`; return `<div class="pg-bar${r[0] >= 100 ? " full" : ""}" role="img" aria-label="${esc(s)}"><i style="width:${r[0]}%"></i><b style="left:${r[0]}%;width:${r[1] - r[0]}%"></b></div><span class="pg-pct">${esc(s)}</span>`; };   // 深色 = 下限，淺色 = 區間（例如 60-70%）
      const form = (x, si, ii) => `<li class="pg-item pg-editing"><form class="pg-form" data-pgform="${si}:${ii}" autocomplete="off">
          <label>名稱<input name="name" value="${esc(x.name || "")}" placeholder="🚀 專案名稱" required></label>
          <label>狀態<select name="sec">${PG_SECS.map((k, j) => `<option value="${k}" ${B.sections[si] && B.sections[si].key === k ? "selected" : ""}>${PG_LABEL[k]}</option>`).join("")}</select></label>
          <div class="pg-2"><label>優先順序<input name="rank" value="${esc(x.rank || "")}" placeholder="1. Hot Hand"></label><label>進度<input name="pct" value="${esc(x.pct && x.pct !== "—" ? x.pct : "")}" placeholder="20-30%" inputmode="text"></label></div>
          <label>說明 / 目前狀況<textarea name="desc" rows="3" placeholder="今天做了什麼、卡在哪、下一步">${esc(x.desc || "")}</textarea></label>
          <div class="pg-act"><button type="submit" class="pg-save">儲存</button><button type="button" data-pgcancel>取消</button>${ii >= 0 ? `<button type="button" class="pg-del" data-pgdel="${si}:${ii}">刪除</button>` : ""}</div>
        </form></li>`;
      const item = (x, si, ii) => (pgEdit && pgEdit.s === si && pgEdit.i === ii) ? form(x, si, ii) : `<li class="pg-item${pgFresh && pgFresh.s === si && pgFresh.i === ii ? " pg-fresh" : ""}"><div class="pg-r1"><span class="pg-name">${esc(x.name)}</span><span class="pg-st">${esc(x.status || "")}</span>${me ? `<button type="button" class="pg-edit" data-pgedit="${si}:${ii}" aria-label="編輯 ${esc(x.name)}">✎</button>` : ""}</div>${x.rank ? `<span class="pg-rank">${esc(x.rank)}</span>` : ""}${x.desc ? `<p class="pg-desc">${esc(x.desc)}</p>` : ""}<div class="pg-prog">${bar(x.pct)}</div></li>`;
      return `<section class="page progress-page">
        <div class="pg-head"><p class="eyebrow">DAVID · NOW</p><h1>目前專案進度</h1>${B.updated ? `<span class="pg-upd">更新：${esc(B.updated)}${pgLocal() ? "（這台裝置的版本）" : ""}</span>` : ""}</div>
        <nav class="pg-go" aria-label="前往">${PHONE ? "" : `<a href="#/office">🏢 辦公室</a>`}<a href="#/">🏛 3D 藝廊</a></nav>
        ${me && syncCfg() ? (syncKey() ? `<p class="pg-sync"><span data-pgsync>${esc(pgSyncMsg || "☁️ 雲端同步中…")}</span><button type="button" data-pgsyncoff>關閉同步</button></p>` : `<form class="pg-synckey" data-pgsynckey><b>☁️ 開啟雲端同步</b><span>輸入同步金鑰（只要輸入一次），手機、Safari、電腦就會看到同一份進度。</span><div><input type="password" name="k" placeholder="同步金鑰" autocomplete="off" required><button type="submit">開啟</button></div></form>`) : ""}
        ${me && window.FaceLogin && !window.FaceLogin.enrolled() ? `<button type="button" class="pg-faceset" data-pgface>👤 這支手機還沒設定人臉：點這裡用前鏡頭設定（之後打開 App 就刷臉）</button>` : ""}
        ${(B.sections || []).map((s, si) => `<section class="pg-sec pg-${esc(s.key || "")}"><h2>${esc(s.title)}<small>${(s.items || []).length}</small>${me ? `<button type="button" class="pg-add" data-pgadd="${si}">＋ 新增</button>` : ""}</h2><ul>${(pgEdit && pgEdit.s === si && pgEdit.i === -1) ? form({}, si, -1) : ""}${(s.items || []).map((x, ii) => item(x, si, ii)).join("")}</ul></section>`).join("")}
        ${me ? `<div class="pg-foot"><button type="button" data-pgcopy>📋 複製給 Claude</button><button type="button" data-pgimport>📥 貼上還原（從別台 / 舊 App 複製過來）</button><div class="pg-imp" hidden><textarea rows="5" placeholder="把「複製給 Claude」複製的內容貼在這裡" aria-label="貼上進度資料"></textarea><button type="button" data-pgimpgo>匯入</button></div>${pgLocal() ? `<button type="button" data-pgreset>還原網站版</button>` : ""}<p>在這裡改的只存在這台手機。想讓所有裝置都一樣，按「複製給 Claude」貼給我。</p></div>` : ""}
      </section>`;
    },


    office() {
      if (!officeOpen() && !window.VIEWER) return `
        <section class="page office office-locked">
          <a class="back-btn" href="#/" data-office-back>← 返回藝廊 <kbd>Esc</kbd></a>
          <form class="office-gate" id="officeGate" autocomplete="off">
            <p class="eyebrow">OFFICE</p>
            <h1>辦公室</h1>
            <p>這裡有全部專案的儀表板和 AI 總管，請輸入辦公室密碼。</p>
            ${window.FaceLogin && window.FaceLogin.enrolled() ? `<button type="button" id="officeFace" class="og-face og-primary">👤 人臉進入</button><p class="og-or">人臉不行，再用密碼</p>` : ""}
            <input type="password" id="officePw" placeholder="辦公室密碼" autocomplete="off" aria-label="辦公室密碼">
            <button type="submit">進入辦公室</button>
            ${window.FaceLogin && window.FaceLogin.enrolled() ? "" : window.PERSONA === "david" ? `<button type="button" id="officeFaceSet" class="og-face">👤 設定人臉解鎖（電腦或手機前鏡頭，每台裝置設一次）</button>` : ""}
            <p class="og-err" id="officeErr" role="alert"></p>
          </form>
        </section>`;
      const PS = P.filter((p) => p.category !== "Work");   // Side Business 儀表板不含 TPI（本業，另外獨立一塊）
      const tpi = P.find((p) => p.id === "tpi");
      const n = PS.length || 1;
      const avg = Math.round(PS.reduce((a, p) => a + (p.progress || 0), 0) / n);
      const by = (k) => PS.filter((p) => p.status === k);
      const allUps = P.flatMap((p, i) => (p.updates || []).map((u) => ({ ...u, p, i })))
                      .sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 6);
      const R = 34, C = 2 * Math.PI * R;
      const gauge = (p, i) => `
        <a class="gauge" href="#/p/${esc(p.id)}" style="--c:${accent(i)}">
          <svg viewBox="0 0 80 80" aria-hidden="true">
            <circle cx="40" cy="40" r="${R}" class="g-track"/>
            <circle cx="40" cy="40" r="${R}" class="g-ring" data-ring="${p.progress ?? 0}" style="stroke-dasharray:${C.toFixed(2)};stroke-dashoffset:${C.toFixed(2)}"/>
          </svg>
          <b class="g-pct">${p.progress ?? 0}<small>%</small></b>
          <span class="g-name">${esc(p.name)}</span>
          <span class="g-meta"><i class="led" style="background:${st(p).color};color:${st(p).color}"></i>${esc(st(p).label)}</span>
          <span class="g-last">${esc((latest(p) || {}).title || "—")}</span>
        </a>`;
      const permHtml = () => {
        const Y = '<b class="pm-y">✓</b>', N = '<span class="pm-n">✕</span>', R = '<span class="pm-r">唯讀</span>';
        const rows = [
          ["David（ADMIN）", "本人", Y, Y, Y, Y, Y, "全部功能；辦公室需再輸入辦公室密碼"],
          ["ARIES（朋友）", "Aeris 玩家模式", Y, N, N, N, N, "粉色角色；可逛 3D 藝廊與家；不能進辦公室、用機器人 / AI 總管（辦公室密碼不對她開放）"],
          ["訪客・藝廊（guest-gallery）", "訪客", Y, N, N, N, N, "可以逛 3D 藝廊與各專案房間；沒有機器人 / AI 總管 / 專案進度 / 辦公室 / NEWS"],
          ["訪客・房間（guest-LYJ / guest-Albert / guest-林彥宏 / guest-Hammond）", "林晏如、AlbertYao、林彥宏、Hammond（和女友，兩人一起出現）", N, N, N, N, N, "只能在 3D 二樓房間走動，屋外全黑；進不了辦公室、白板、NEWS"],
          ["房仲（AGENT）", "David（房仲）", N, N, N, N, N, "跟訪客同一個二樓空間；站在門口講解；穿紫色禮賓員制服"],
        ];
        return `<div class="sch-scroll"><table class="sch-t pm-t"><thead><tr><th>角色</th><th>對象</th><th>3D 藝廊</th><th>進度總覽 / 專案頁</th><th>辦公室儀表板</th><th>專案進度表</th><th>改資料 / AI 總管 / NEWS</th><th>說明</th></tr></thead><tbody>${rows.map((r) => `<tr><td class="nm">${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td><td>${r[5]}</td><td>${r[6]}</td><td>${r[7]}</td></tr>`).join("")}</tbody></table></div><p class="sch-empty">密碼不顯示在這裡（網站只存雜湊）。機器人、AI 總管、專案進度（白板 / 時程 / 進度總覽）只有 admin（David）能用；訪客、房仲都只進得了 3D 二樓房間。</p>`;
      };
      const cols = ["backlog", "idea", "building", "live", "paused"];
      // 儀表板整合看板：每個類型條列式，每個專案一行「一句話目前狀態」；右邊的 ✎ 滑鼠移過去會向左展開，直接填更新。
      // 第 1 頁 = ON-PROCESS + TODO；第 2 頁 = Backlog + 其他（PENDING / BLOCK / FINISH）
      const eff = (p) => p.wbStatus || ({ building: "ON PROCESS", idea: "TODO", live: "FINISH", paused: "PENDING", backlog: "BACKLOG" }[p.status] || "TODO");   // 白板有填就用白板的狀態，沒填就由專案狀態換算
      const CLS = { TODO: "TODO", PENDING: "PENDING", BLOCK: "BLOCK", "ON PROCESS": "ON-PROCESS", FINISH: "FINISH", BACKLOG: "BACKLOG" };
      const chip = (e) => `<span class="ps-chip ps-${CLS[e] || "TODO"}">${esc(e === "ON PROCESS" ? "ON-PROCESS" : e)}</span>`;
      const bucket = (p) => { const e = eff(p); return e === "ON PROCESS" ? "proc" : e === "TODO" ? "todo" : e === "BACKLOG" ? "back" : "other"; };
      const lastAt = (p) => { let m = 0; (p.updates || []).forEach((u) => { if (/專案頁建立/.test(u.title || "")) return; m = Math.max(m, u.at || Date.parse((u.date || "1970-01-01") + "T00:00:00") || 0); }); if (p.wbNoteAt) m = Math.max(m, Date.parse(p.wbNoteAt + "T00:00:00") || 0); try { const a = window.Store && window.Store.acts && window.Store.acts(p.id)[0]; if (a) m = Math.max(m, a.at); } catch (_) {} return m; };
      const inB = (b) => PS.map((p, i) => ({ p, i, t: lastAt(p) })).filter((x) => bucket(x.p) === b).sort((a, c) => c.t - a.t || a.i - c.i).map((x) => x.p);   // 有更新的跳到最上面
      const OPTS = ["TODO", "ON PROCESS", "PENDING", "BLOCK", "FINISH"];
      const lastReal = (p) => (p.updates || []).find((u) => !/專案頁建立/.test(u.title));   // 最近一筆真正的更新（略過自動建立的那筆）
      // 沒有進度一句話時，至少顯示目標（AI 總管只設目標時，這列才不會看起來「沒改」）
      const row = (p, showChip) => { const u = lastReal(p), txt = p.wbNote || (u ? u.title : "") || (p.goal && window.PERSONA !== "aeris" ? "🎯 目標：" + p.goal : ""), when = p.wbNote ? p.wbNoteAt : (u ? u.date : ""), isNew = !!(u && window.News && window.News.isUnread && window.News.isUnread(p, u)); return `
        <li class="kb-row" data-pid="${esc(p.id)}" style="--c:${accent(P.indexOf(p))}">
          <a class="kb-name" href="#/p/${esc(p.id)}">${esc(p.name)}</a>${showChip ? chip(eff(p)) : ""}
          <span class="kb-now ${txt ? "" : "none"}" title="${esc(txt)}">${esc(txt || "（還沒有更新）")}</span>${isNew ? `<em class="kb-new">NEW</em>` : ""}${when ? `<time class="kb-t">${esc(String(when).slice(5).replace("-", "."))}</time>` : ""}
          <span class="kb-pg" title="完成度 ${p.progress ?? 0}%"><i style="width:${p.progress ?? 0}%"></i><b>${p.progress ?? 0}%</b></span>
        </li>`; };
      const sect = (title, dot, list, showChip) => `
        <section class="kb-sec">
          <h3><i class="pill-dot" style="background:${dot}"></i>${title}<span>${list.length}</span></h3>
          <ul class="kb-list">${list.map((p) => row(p, showChip)).join("") || `<li class="kb-empty">—</li>`}</ul>
        </section>`;
      const board = `
        <div class="kb">
          <div class="wb-pager" role="tablist">
            <button type="button" data-wbp="0" class="${wbPage === 0 ? "on" : ""}" role="tab">1 · 進行中 / 待辦</button>
            <button type="button" data-wbp="1" class="${wbPage === 1 ? "on" : ""}" role="tab">2 · Backlog</button>
            <button type="button" data-wbp="2" class="${wbPage === 2 ? "on" : ""}" role="tab">3 · 專案進度表</button>
            ${window.VIEWER ? "" : `<button type="button" data-wbp="3" class="${wbPage === 3 ? "on" : ""}" role="tab">4 · 帳號權限</button>`}
          </div>
          <div class="wb-page" data-wbpage="0" ${wbPage === 0 ? "" : "hidden"}>
            ${sect("ON-PROCESS", "#2f7be0", inB("proc"))}
            ${sect("TODO", "#9a9aae", inB("todo"))}
          </div>
          <div class="wb-page" data-wbpage="1" ${wbPage === 1 ? "" : "hidden"}>
            ${sect("Backlog", S.backlog ? S.backlog.color : "#7fb4ff", inB("back"))}
            ${sect("其他", "#9aa3b2", inB("other"), true)}
          </div>
          <div class="wb-page" data-wbpage="2" ${wbPage === 2 ? "" : "hidden"}>
            <section class="office-sched" aria-label="時程表">${window.Schedule ? window.Schedule.officeHtml(PS, accent) : ""}</section>
          </div>
          ${window.VIEWER ? "" : `<div class="wb-page" data-wbpage="3" ${wbPage === 3 ? "" : "hidden"}>${permHtml()}</div>`}
        </div>`;
      const tpiOn = !!tpi && !(window.TpiVault && window.TpiVault.has && window.TpiVault.locked);   // TPI 鎖著就整個不顯示（不要多一層密碼）
      if (!tpiOn) officeTab = "gallery";
      const seg = cols.map((k) => `<i style="flex:${by(k).length};background:${S[k].color}" title="${esc(S[k].label)} ${by(k).length}"></i>`).join("");
      return `
        <section class="page office">
          <a class="back-btn" href="#/" data-office-back>← 返回藝廊 <kbd>Esc</kbd></a>
          <div class="page-head">
            <h1>OFFICE</h1>
            <p class="office-sub">TPI &amp; SIDE-BUSINESS</p>
          </div>
          ${tpiOn ? `<div class="ot-switch" role="tablist" aria-label="辦公室類型">
            <button type="button" role="tab" data-otb="tpi" class="${officeTab === "tpi" ? "on" : ""}">TPI<small>本業工作區</small></button>
            <button type="button" role="tab" data-otb="gallery" class="${officeTab === "gallery" ? "on" : ""}">Gallery<small>Side Business</small></button>
          </div>` : ""}
          <div class="office-room" data-ot="gallery" ${tpiOn && officeTab === "tpi" ? "hidden" : ""}>

            <div class="monitor">
              <div class="bezel">
                <div class="mon-top"><span><i class="led on"></i> SIDE BUSINESS 儀表板</span><time id="clock"></time></div>
                <div class="kpis">
                  <div><b>${PS.length}</b><span>專案</span></div>
                  <div><b>${by("live").length}</b><span>已上線</span></div>
                  <div><b>${by("building").length}</b><span>進行中</span></div>
                  <div><b>${by("idea").length}</b><span>發想中</span></div>
                  <div><b>${avg}<small>%</small></b><span>平均進度</span></div>
                </div>
                ${board}
                <div class="energy"><span>整體分布</span><div class="seg">${seg}</div></div>
              </div>
              <div class="stand"></div>
              <div class="desk">
                <svg class="mug" viewBox="0 0 40 40" aria-hidden="true"><path d="M8 12h20v14a8 8 0 0 1-8 8h-4a8 8 0 0 1-8-8z" fill="#f6f1ff"/><path d="M28 16h3a4 4 0 0 1 0 8h-3" fill="none" stroke="#f6f1ff" stroke-width="3"/><path class="steam" d="M14 8q2-3 0-6M20 8q2-3 0-6" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".6"/></svg>
                <span class="keyboard"></span>
                <svg class="plant" viewBox="0 0 40 50" aria-hidden="true"><path d="M20 30C8 28 6 14 8 6c10 2 14 10 12 24zM20 30c12-2 14-16 12-24-10 2-14 10-12 24z" fill="#6be3a4"/><path d="M10 32h20l-3 16H13z" fill="#ff9b78"/></svg>
              </div>
            </div>
            <section class="office-ai oa-inline" id="galleryAIBox" aria-label="Gallery AI 總管"><h2>🎅 AI 總管 · Gallery</h2><p class="oa-sub">Side Business 各專案的進度、Next Step，直接問或叫我更新（和右下角聖誕老人是同一個對話）。</p><div id="galleryAI"></div></section>

          </div>
          ${tpiOn ? `<section class="tpi-zone" id="tpiZone" data-ot="tpi" ${officeTab === "tpi" ? "" : "hidden"} style="--c:${accent(P.indexOf(tpi))}">
            <div class="tz-head"><p class="eyebrow">TPI · 本業</p><h2>TPI 工作區</h2><span>獨立於 Side Business：專案進度 + 專屬 AI</span><a class="tz-aiso" href="https://wcsodw1.github.io/AISO_Platform/" target="_blank" rel="noopener" title="在新分頁開啟 AISO Platform">進入 AISO Platform ↗</a></div>
            <div class="tz-grid">
              <div class="tz-prog">
                ${feedHtml(tpi)}
                <div class="plan-mount" data-tpi-plan>${window.Schedule ? window.Schedule.panel(tpi) : ""}</div>
              </div>
              <div class="tz-ai"><h3>🤖 TPI 專屬 AI</h3><div id="tpiAI"></div></div>
            </div>
          </section>` : ""}
        </section>`;
    },

    overview() {
      const avg = P.length ? Math.round(P.reduce((a, p) => a + (p.progress || 0), 0) / P.length) : 0;
      const live = P.filter((p) => p.status === "live").length;
      const building = P.filter((p) => p.status === "building").length;
      return `
        <section class="page">
          <div class="page-head">
            <p class="eyebrow">OVERVIEW</p>
            <h1>Side Business 總覽</h1>
            <p>所有專案的狀態與進度，一眼看完。</p>
            <div class="stats">
              <div class="stat"><b>${P.length}</b><span>個專案</span></div>
              <div class="stat"><b>${live}</b><span>已上線</span></div>
              <div class="stat"><b>${building}</b><span>進行中</span></div>
              <div class="stat"><b>${avg}%</b><span>平均進度</span></div>
            </div>
          </div>
          <div class="cards">${P.map(card).join("")}</div>
        </section>`;
    },

    updates() {
      const all = P.flatMap((p, i) => (p.updates || []).map((u) => ({ ...u, p, i })))
                   .sort((a, b) => String(b.date).localeCompare(String(a.date)));
      const list = (L) => L.length ? `<ul class="timeline" style="--c:#ffb28a">${L.map((u) => `
              <li style="--c:${accent(u.i)}">
                <time>${fmt(u.date)}</time>
                <h4><a href="#/p/${esc(u.p.id)}">${esc(u.title)}</a><span class="tag">${esc(u.p.name)}</span></h4>
                <p>${esc(u.text)}</p>
              </li>`).join("")}</ul>` : `<p class="empty">還沒有任何紀錄。</p>`;
      const gal = all.filter((u) => u.p.category !== "Work"), tp = all.filter((u) => u.p.category === "Work");
      return `
        <section class="page">
          <div class="page-head">
            <p class="eyebrow">UPDATES</p>
            <h1>最新動態</h1>
            <p>藝廊（Side Business）與 TPI 的進度紀錄，依日期排列。</p>
          </div>
          <div class="ot-switch" role="tablist" aria-label="動態類型">
            <button type="button" role="tab" data-upb="gallery" class="${updTab === "gallery" ? "on" : ""}">藝廊<small>${gal.length} 則</small></button>
            <button type="button" role="tab" data-upb="tpi" class="${updTab === "tpi" ? "on" : ""}">TPI<small>${tp.length} 則</small></button>
          </div>
          <div class="panel" data-up="gallery" ${updTab === "gallery" ? "" : "hidden"}>${list(gal)}</div>
          <div class="panel" data-up="tpi" ${updTab === "tpi" ? "" : "hidden"}>${list(tp)}</div>
        </section>`;
    },

    project(id) {
      const i = P.findIndex((p) => p.id === id);
      if (i < 0) return `<section class="page"><div class="page-head"><h1>找不到這個專案</h1><p><a href="#/office" style="color:var(--accent)">← 回到總覽</a></p></div></section>`;
      const p = P[i], prev = P[(i - 1 + P.length) % P.length], next = P[(i + 1) % P.length], c = accent(i);
      const ups = p.updates || [];
      return `
        <section class="page" style="--c:${c}">
          <div class="proj-hero" style="--g:${grad(i)}">
            <div class="crumb">
              <a class="back-btn" href="#/" id="backBtn">← 返回藝廊 <kbd>Esc</kbd></a><br>
              <a href="#/office">Side Business</a> / ${esc(p.category)}
            </div>
            <h1>${esc(p.name)}</h1>
            <p class="zh">${esc(p.zh)}</p>
          </div>
          <div class="proj-grid">
            <div class="jmount" data-jmount="${esc(p.id)}"></div>
            ${p.id === "tpi" ? "" : `<aside class="panel side">
              <h2>專案資訊</h2>
              <div class="row"><span>狀態</span><span class="status"><i class="pill-dot" style="background:${st(p).color}"></i>${esc(st(p).label)}</span></div>
              <div class="row"><span>類別</span><span>${esc(p.category)}</span></div>
              <div class="row"><span>進度</span><span>${p.progress ?? 0}%</span></div>
              <div class="bar"><i data-w="${p.progress ?? 0}"></i></div>
              ${p.summary ? `<p style="margin-top:20px;color:var(--ink-2);font-size:14px">${esc(p.summary)}</p>` : ""}
              ${(p.links || []).length ? `<div class="links">${p.links.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer"><span>${esc(l.label)}</span><span>↗</span></a>`).join("")}</div>` : ""}
            </aside>`}
          </div>
          <nav class="pager" aria-label="上下一個專案">
            <a href="#/p/${esc(prev.id)}"><small>← 上一個</small>${esc(prev.name)}</a>
            <a href="#/p/${esc(next.id)}"><small>下一個 →</small>${esc(next.name)}</a>
          </nav>
        </section>`;
    },
  };

  let clockTimer;
  // 瀏覽器分頁標題前面標上帳號類型：ADMIN（David）/ GUEST（訪客）/ ARIES，開多個分頁時一眼分得出來
  const acctTag = () => ({ david: "[ADMIN] ", guest: "[GUEST] ", gallery: "[GALLERY] ", agent: "[AGENT] ", aeris: "[ARIES] " }[window.PERSONA] || "");
  function render() {
    let hash = window.GUESTLIKE || window.GALLERYGUEST || (window.PERSONA === "aeris" && /^#?\/?office/.test(location.hash)) ? "" : location.hash.replace(/^#\/?/, "");
    if (window.VIEWER && !/^(overview|office|p\/)/.test(hash)) { hash = "overview"; if (location.hash !== "#/overview") history.replaceState(null, "", "#/overview"); }   // 客人：沒有 3D 藝廊 / 最新動態，一律回進度總覽   // 訪客永遠只看得到 3D 房子
    let [seg, arg] = hash.split("/");
    if (PHONE && window.PERSONA === "david" && seg === "office") seg = "progress";   // 手機：辦公室就是「目前專案進度」卡片頁（可直接編輯）
    if (window.Gallery) window.Gallery.unmount();
    if (window.Gallery3D) window.Gallery3D.unmount();
    clearInterval(clockTimer);
    let html, home = false;
    if (!seg) { html = views.home(); home = true; }
    else if (seg === "overview") { location.replace("#/office"); return; }   // 進度總覽已移除：舊連結導去辦公室
    else if (seg === "progress" && window.PERSONA === "david") html = views.progress();   // 目前專案進度（手機一進去就是這頁）
    else if (seg === "updates") html = views.updates();
    else if (seg === "office") html = views.office();
    else if (seg === "p") html = views.project(decodeURIComponent(arg || ""));
    else { html = views.home(); home = true; }

    document.body.classList.toggle("dim", !home);
    if (home) layers.forEach((l) => (l.style.transform = ""));
    app.innerHTML = html + `<footer class="foot-note">© ${new Date().getFullYear()} David's Side Business</footer>`;
    const GH = { hue, st, esc, go: (id) => { if (!window.GALLERYGUEST) location.hash = "#/p/" + id; }, office: () => { if (!window.GALLERYGUEST && window.PERSONA !== "aeris") location.hash = "#/office"; }, unread: (pid) => (window.News ? window.News.unreadCount(pid) : 0) };
    if (home) {
      let ok = false;
      if (window.Gallery3D && window.Gallery3D.supported()) { try { ok = window.Gallery3D.mount($("#gallery"), P, GH); } catch (err) { console.error("3D 藝廊失敗，改用 2D：", err); window.Gallery3D.unmount(); } }
      if (!ok && window.Gallery) window.Gallery.mount($("#gallery"), P, GH);
    }
    const lastId = seg === "p" ? arg : seg === "office" ? "__office" : null;
    if (lastId) { if (window.Gallery) window.Gallery.lastId = lastId; if (window.Gallery3D) window.Gallery3D.lastId = lastId; }
    if (seg === "p" && window.Journal) {
      const jm = $("[data-jmount]", app), pi = P.findIndex((x) => x.id === arg);
      if (jm && pi >= 0) { jm.innerHTML = window.Journal.card(P[pi], pi, GH, { page: true }); window.Journal.bind(jm, P[pi], pi, GH, { rerender: () => { const y = scrollY; render(); scrollTo(0, y); } }); }
    }
    if (seg === "progress") { if (window.PERSONA === "david") bindProgress(); else pgEdit = null; }
    if (seg === "updates") { const sw = (k) => { updTab = k; $$("[data-upb]", app).forEach((x) => x.classList.toggle("on", x.dataset.upb === k)); $$("[data-up]", app).forEach((x) => (x.hidden = x.dataset.up !== k)); };   // 動態也分藝廊 / TPI：滑過去就切換
      $$("[data-upb]", app).forEach((b) => { b.addEventListener("mouseenter", () => sw(b.dataset.upb)); b.addEventListener("click", () => sw(b.dataset.upb)); b.addEventListener("focus", () => sw(b.dataset.upb)); }); }
    if (window.VIEWER && seg === "p") $$("[data-jmount] form, [data-jmount] button:not([data-tab]), [data-jmount] textarea, [data-jmount] select, [data-jmount] input", app).forEach((e) => { if (!e.closest(".sch-scroll")) e.hidden = true; });   // 客人唯讀：專案頁的編輯控制全部藏起來（資料層本來就擋寫入）
    if (seg === "office" && !officeOpen() && !window.VIEWER) {
      const f = $("#officeGate", app), pw = $("#officePw", app); setTimeout(() => pw && pw.focus(), 50);
      { const fs = $("#officeFaceSet", app); if (fs) fs.addEventListener("click", () => window.__faceEnroll && window.__faceEnroll()); }
      { const fb = $("#officeFace", app), F = window.FaceLogin;
        const faceOffice = async () => { const c = await F.scan(); if (!c) return;   // 人臉登錄只有登入後的 David 做得到：人臉通過 = 站台與辦公室一起通過
          { if (c.op) window.FaceLogin.upgrade({ office: true }); try { sessionStorage.setItem(OFFICE_KEY, OFFICE_HASH); } catch (_) {} if (c.tp && window.TpiVault) await window.TpiVault.unlock(c.tp, c.tk); if (window.Store) window.Store.init(P); render(); } };
        if (fb && F) { fb.addEventListener("click", faceOffice); if (F.enrolled() && !window.__officeFaceTried) { window.__officeFaceTried = true; setTimeout(faceOffice, 300); } } }
      if (f) f.addEventListener("submit", async (e) => {
        e.preventDefault(); const v = pw.value.trim(); if (!v) return;
        if (await sha256(v) === OFFICE_HASH) { try { sessionStorage.setItem(OFFICE_KEY, OFFICE_HASH); } catch (_) {} render(); }
        else { $("#officeErr", app).textContent = "密碼不正確"; f.classList.remove("shake"); void f.offsetWidth; f.classList.add("shake"); pw.select(); }
      });
    } else if (seg === "office") {
      $$("[data-wbp]", app).forEach((b) => b.addEventListener("click", () => { wbPage = +b.dataset.wbp; $$("[data-wbp]", app).forEach((x) => x.classList.toggle("on", x === b)); $$("[data-wbpage]", app).forEach((x) => (x.hidden = +x.dataset.wbpage !== wbPage)); }));
      // ✎ 更新：滑鼠移過去自動向左展開；觸控裝置點一下展開 / 收合
      $$(".kb-btn", app).forEach((b) => b.addEventListener("click", () => { const r = b.closest(".kb-row"), was = r.classList.contains("open"); $$(".kb-row.open", app).forEach((x) => x.classList.remove("open")); if (!was) { r.classList.add("open"); const f = r.querySelector("input[name=note]"); f && f.focus(); } }));
      $$(".kb-form", app).forEach((f) => f.addEventListener("submit", (ev) => {
        ev.preventDefault(); const pid = f.closest(".kb-row").dataset.pid, p = P.find((x) => x.id === pid), S2 = window.Store; if (!p || !S2) return;
        const fd = new FormData(f), st = String(fd.get("st") || ""), note = String(fd.get("note") || "").trim(), next = String(fd.get("next") || "").trim();
        if (st && st !== p.wbStatus) S2.setStatus(pid, st);
        if (next !== (p.next || "")) S2.setNext(pid, next);
        if (note) S2.setNote(pid, note);
        const y = scrollY; render(); scrollTo(0, y);
      }));
      if (window.Schedule) window.Schedule.bindOffice($(".office-sched", app), P);
      // 上方 Gallery / TPI：滑鼠移過去就切換（也可以點）
      { window.__officeTab = officeTab; const sw = (k) => { officeTab = k; window.__officeTab = k; $$("[data-otb]", app).forEach((x) => x.classList.toggle("on", x.dataset.otb === k)); $$("[data-ot]", app).forEach((x) => (x.hidden = x.dataset.ot !== k)); };
        $$("[data-otb]", app).forEach((b) => { b.addEventListener("mouseenter", () => sw(b.dataset.otb)); b.addEventListener("click", () => sw(b.dataset.otb)); b.addEventListener("focus", () => sw(b.dataset.otb)); }); }
      { const tz = $(".tz-grid", app), V = window.TpiVault;   // TPI 內容加密：沒解鎖就只顯示輸入密碼的表單
        if (tz && V && V.has && V.locked) { tz.innerHTML = `<form class="tz-lock" autocomplete="off"><h3>🔒 TPI 內容已加密</h3><p>請輸入 TPI 密碼與金鑰（只記在這個分頁，關掉就失效）。</p><input type="password" name="pw" placeholder="TPI 密碼" autocomplete="off"><input type="password" name="key" placeholder="金鑰" autocomplete="off"><button type="submit">解鎖</button><span class="tz-err" hidden>密碼或金鑰不對</span></form>`;
          const f = tz.querySelector("form"); f.addEventListener("submit", async (e) => { e.preventDefault(); const ok = await V.unlock(f.pw.value, f.key.value); if (ok) { if (window.Store) window.Store.init(P); buildMega(); render(); } else f.querySelector(".tz-err").hidden = false; }); } }
      { const tp = P.find((x) => x.id === "tpi"), pm = $("[data-tpi-plan]", app); const LK = window.TpiVault && window.TpiVault.has && window.TpiVault.locked;    // TPI 獨立區：專案進度表（可編輯）+ 專屬 AI
        if (!LK && tp && pm && window.Schedule) { const again = () => { const y = scrollY; render(); scrollTo(0, y); }; window.Schedule.bind(pm, tp, again); }
        const ai = $("#tpiAI", app); if (!LK && tp && ai && window.AIChat) { try { window.AIChat.mount(ai, tp); } catch (e) { ai.textContent = "AI 載入失敗"; } }
        const ga = $("#galleryAI", app); if (ga && window.AIChat) { try { (window.AIChat.mountConv || window.AIChat.mount)(ga, { id: "__office", name: "Gallery", office: true, projects: P.filter((x) => x.id !== "tpi" && x.category !== "Work") }); } catch (e) { ga.textContent = "AI 載入失敗"; } } }   // Gallery AI：和右下角 AI 總管的 Gallery 分頁共用同一組對話
      // 滑鼠移到專案那一列 → 浮出該專案自己的進度表（辦公室儀表板與 AI 總管視窗共用同一個浮窗）
      if (window.Schedule && window.Schedule.attachTip) window.Schedule.attachTip(app, ".kb-row[data-pid]", (row) => P.find((x) => x.id === row.dataset.pid), (p) => accent(P.indexOf(p)));
      // AI 總管不再嵌在辦公室頁下方（David 2026-11-15：辦公室只留更新區）；要聊天點 NEWS 下的聖誕老人或 3D 辦公室的機器人
      const tick = () => { const c = $("#clock"); if (c) c.textContent = new Date().toLocaleTimeString("zh-TW", { hour12: false }); };
      tick(); clockTimer = setInterval(tick, 1000);
    }
    requestAnimationFrame(() => requestAnimationFrame(() => $$("[data-ring]", app).forEach((r) => { const C = parseFloat(r.style.strokeDasharray); r.style.strokeDashoffset = (C * (1 - r.dataset.ring / 100)).toFixed(2); })));
    window.scrollTo(0, 0);
    requestAnimationFrame(() => requestAnimationFrame(() => $$("[data-w]", app).forEach((b) => (b.style.width = b.dataset.w + "%"))));
    document.title = acctTag() + (seg === "office" ? "辦公室 · " : "") + (seg === "p" && P.find((p) => p.id === arg) ? P.find((p) => p.id === arg).name + " · " : "") + (SITE.name || "David's Side Business");
  }

  /* ---------- 解鎖 / 鎖定 ---------- */
  function enter() {
    document.body.classList.remove("locked");
    nav.hidden = false; app.hidden = false;
    // 「逛藝廊」＝跟任意門一樣：直接跳到美術館入口（原本只是回首頁，沒什麼意義）
    { const gal = nav.querySelector('.nav-link[href="#/"]');
      if (gal && !gal.dataset.toEntry) {
        gal.dataset.toEntry = "1";
        const toEntry = () => { let n = 0; const t = setInterval(() => { const D = window.Gallery3D && window.Gallery3D.active && window.Gallery3D.debug; if (D) { clearInterval(t); try { D.closeBoard && D.closeBoard(); D.exitRoom && D.exitRoom(); D.skipIntro && D.skipIntro(); D.teleport(23.6, 0, 0); } catch (_) {} } else if (++n > 40) clearInterval(t); }, 150); };
        const f5 = nav.querySelector("#navFloor5");   // 「五樓」＝David 的家（原本的一樓）：快捷鍵，直接跳進家裡
        if (f5) f5.addEventListener("click", (e) => { if (window.GUESTLIKE || window.GALLERYGUEST) return; if (/^#?\/?$/.test(location.hash)) e.preventDefault(); let n = 0; const t = setInterval(() => { const D = window.Gallery3D && window.Gallery3D.active && window.Gallery3D.debug; if (D) { clearInterval(t); try { D.closeBoard && D.closeBoard(); D.exitRoom && D.exitRoom(); D.skipIntro && D.skipIntro(); D.teleport(6.0, -2.6, 0); } catch (_) {} } else if (++n > 40) clearInterval(t); }, 150); });
        gal.addEventListener("click", (e) => { if (window.GUESTLIKE || window.GALLERYGUEST) return; if (/^#?\/?$/.test(location.hash)) e.preventDefault(); toEntry(); });
      } }
    if (window.VIEWER) [...nav.querySelectorAll(".nav-links > *")].forEach((el) => { const a = el.matches("a") ? el : null; if (a && /^#\/(updates)?$/.test(a.getAttribute("href") || "")) el.hidden = true; });   // 客人：拿掉「逛藝廊」「最新動態」
    if (window.PERSONA === "aeris") { const ml = $("#megaLink"), mt = $("#megaTrigger"); if (ml) ml.hidden = true; if (mt) mt.hidden = true; }   // ARIES：沒有辦公室入口
    if (window.GUESTLIKE || window.GALLERYGUEST) [...nav.querySelectorAll(".nav-links > *")].forEach((el) => { if (!el.contains($("#lockBtn"))) el.hidden = true; });   // 訪客：選單只留「鎖定」
    { const dv = window.PERSONA === "david"; const fe = $("#faceEnroll"), fn = $("#faceNav"); if (fe) fe.hidden = !dv; if (fn) fn.hidden = !dv;
      let seen = false; try { seen = localStorage.getItem("dsb-face-nudge") === "1"; } catch (_) {}
      if (dv && window.FaceLogin && !window.FaceLogin.enrolled() && (!seen || PHONE) && !$("#faceNudge")) { const n = document.createElement("div"); n.id = "faceNudge"; n.innerHTML = `${PHONE ? "<b>👤 要用手機前鏡頭設定人臉解鎖嗎？</b><span>以後一打開 App 就刷臉直接進辦公室，不用密碼。</span>" : "<b>👤 要用電腦鏡頭設定人臉解鎖嗎？</b><span>以後開網站、辦公室和 TPI 都不用輸入密碼。</span>"}<div><button type="button" data-y>設定</button><button type="button" data-n>不用了</button></div>`; document.body.appendChild(n); n.querySelector("[data-y]").onclick = () => { n.remove(); window.__faceEnroll && window.__faceEnroll(); }; n.querySelector("[data-n]").onclick = () => { if (!PHONE) { try { localStorage.setItem("dsb-face-nudge", "1"); } catch (_) {} } n.remove(); }; } }
    if (PHONE && window.PERSONA === "david") { openOffice(); if (!location.hash.replace(/^#\/?/, "")) history.replaceState(null, "", "#/progress"); }   // 手機：一層登入（不再問辦公室密碼），一進去先看專案進度
    if (window.Store) window.Store.init(P);
    buildMega();
    if (window.News && !window.GUESTLIKE && !window.GALLERYGUEST) window.News.mount(P, {});
    render();
    if (window.TpiVault) window.TpiVault.ready.then((ok) => { if (ok) { if (window.Store) window.Store.init(P); buildMega(); render(); } });
  }
  // ---- 登入頁身分：Admin（原本的夜空＋人臉解鎖）／ Guest（室內設計淺色底「House 中山區龍江路」，只輸入密碼）----
  // 兩個選項二選一；密碼才決定真正進去的身分，這裡只決定登入頁長相與有沒有人臉。訪客連結 ?g=house 會直接選 Guest。
  const MODE_KEY = "dsb-gate-mode";
  const gateModeNow = () => (document.body.classList.contains("gate-house") ? "guest" : "admin");
  const gateMode = (m, store) => {
    const g = m === "guest";
    document.body.classList.toggle("gate-house", g);
    const h = $("#gate h1"); if (h) { if (!h.dataset.orig) h.dataset.orig = h.textContent; if (g) h.innerHTML = 'House 中山區龍江路<small class="gate-en">Longjiang Rd. · Zhongshan District, Taipei</small>'; else h.textContent = h.dataset.orig; }
    // Guest（House）登入頁中英雙語（2026-12-02：外國房客 Hammond 也看得懂）；Admin 維持原樣
    const pw = $("#pw"); if (pw) pw.placeholder = g ? "Password 密碼" : "Password";
    const rt = $("#gate .remember"), tn = rt && [...rt.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim()); if (tn) { if (!rt.dataset.orig) rt.dataset.orig = tn.textContent; tn.textContent = g ? " Remember me · 在這台裝置上記住我" : rt.dataset.orig; }
    $$('#gate input[name="gmode"]').forEach((r) => { r.checked = r.value === m; });
    if (store) { try { localStorage.setItem(MODE_KEY, m); } catch (_) {} }
  };
  $$('#gate input[name="gmode"]').forEach((r) => r.addEventListener("change", () => { if (r.checked) gateMode(r.value, true); }));
  { let q = ""; try { q = new URLSearchParams(location.search).get("g") || ""; localStorage.removeItem("dsb-gate-skin"); } catch (_) {}
    let m = "admin";
    if (q === "house" || HOUSE_ONLY) m = "guest";
    else if (!(window.FaceLogin && window.FaceLogin.enrolled())) { try { if (localStorage.getItem(MODE_KEY) === "guest") m = "guest"; } catch (_) {} }   // 設過人臉的是 David 自己的裝置：預設 Admin，才會一打開就刷臉
    gateMode(m, q === "house" && !HOUSE_ONLY); }
  function lock() {
    document.title = SITE.name || "David's Side Business";
    try { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); sessionStorage.removeItem(OFFICE_KEY); sessionStorage.removeItem("dsb-tpi"); } catch (_) {}
    location.hash = "";
    if (window.News) window.News.unmount();
    app.hidden = true; nav.hidden = true; app.innerHTML = "";
    document.body.classList.add("locked"); document.body.classList.remove("dim");
    $("#pw").value = ""; $("#gateError").textContent = "";
    setTimeout(() => $("#pw").focus(), 50);
  }

  $("#gateForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const v = $("#pw").value;
    if (!v) return;
    const hv = await sha256(v.trim()), ha = await sha256(v.trim().toLowerCase());   // Aeris 的密碼不分大小寫
    const houseOk = ha === GUEST_HASH || GUEST_ALT.includes(ha) || ha === AGENT_HASH;
    if (HOUSE_ONLY ? houseOk : (hv === PASS_HASH || ha === AERIS_HASH || AERIS_ALT.includes(ha) || ha === GUEST_HASH || GUEST_ALT.includes(ha) || ha === AGENT_HASH || ha === GALLERY_HASH)) {
      window.PERSONA = hv === PASS_HASH ? "david" : ha === GALLERY_HASH ? "gallery" : ha === AGENT_HASH ? "agent" : (ha === GUEST_HASH || GUEST_ALT.includes(ha)) ? "guest" : "aeris";
      window.GUESTLIKE = window.PERSONA === "guest" || window.PERSONA === "agent";
      if (window.PERSONA === "gallery") setGallery();
      if (window.PERSONA === "guest") setGuestWho(ha); else if (window.PERSONA === "agent") window.GUEST_NAME = "David（房仲）";
      try { ($("#remember").checked ? localStorage : sessionStorage).setItem(KEY, window.PERSONA === "aeris" ? AERIS_HASH : window.GUESTLIKE || window.GALLERYGUEST ? ha : PASS_HASH); } catch (_) {}
      if (window.GUESTLIKE) gateMode("guest", true); else if (window.PERSONA === "david") gateMode("admin", true);   // 訪客登入 → 這台之後的登入頁預設 Guest；David 登入 → 換回 Admin
      { let sw = false; try { sw = sessionStorage.getItem(SW_KEY) === "1"; sessionStorage.removeItem(SW_KEY); } catch (_) {} if (sw) { freshReload(); return; } }
      enter();
    } else {
      $("#gateError").textContent = gateModeNow() === "guest" ? "Incorrect password, please try again · 密碼不正確，請再試一次" : "密碼不正確，請再試一次";
      const c = $(".gate-card"); c.classList.remove("shake"); void c.offsetWidth; c.classList.add("shake");
      $("#pw").select();
    }
  });
  /* ---------- 切換帳號 ---------- */
  // 按「切換帳號」→ 直接回到密碼區（輸入 David / ARIES / guest 任一密碼）；登入成功後用帶時間戳的網址重新載入，確保一定是最新版網站
  const SW_KEY = "dsb-switching", HASHES = { david: PASS_HASH, aeris: AERIS_HASH, guest: GUEST_HASH };
  const freshReload = () => { location.replace(location.pathname + "?r=" + Date.now() + location.hash); };
  $("#switchBtn").addEventListener("click", () => {
    try { sessionStorage.setItem(SW_KEY, "1"); } catch (_) {}
    lock();
    $("#gateError").textContent = gateModeNow() === "guest" ? "Enter the password of the account to switch to · 請輸入要切換的帳號密碼" : "請輸入要切換的帳號密碼";
  });
  $("#lockBtn").addEventListener("click", () => lock());
  window.addEventListener("hashchange", () => { if (!document.body.classList.contains("locked")) render(); });
  // AI 總管直接改了白板資料（狀態 / Next Step / 時程表…）→ 重畫目前頁面，看板與甘特圖立刻反映（3D 藝廊自己會聽 store:change）
  window.addEventListener("ai:applied", () => { if (document.body.classList.contains("locked") || window.Gallery3D && window.Gallery3D.active) return; const y = scrollY; render(); requestAnimationFrame(() => scrollTo(0, y)); });

  /* ---------- 人臉解鎖（方便功能；詳見 js/face.js）---------- */
  const faceEnter = () => { window.PERSONA = "david"; window.GUESTLIKE = false; gateMode("admin", true); try { sessionStorage.setItem(KEY, PASS_HASH); } catch (_) {} { let sw = false; try { sw = sessionStorage.getItem(SW_KEY) === "1"; sessionStorage.removeItem(SW_KEY); } catch (_) {} if (sw) { freshReload(); return; } } enter(); };
  const faceGo = async () => { const F = window.FaceLogin; if (!F || !F.enrolled()) return; const c = await F.scan(); if (!c) return; if (c.tp && window.TpiVault) await window.TpiVault.unlock(c.tp, c.tk);
    if (c.pw) { const siteOk = await sha256(String(c.pw).trim()) === PASS_HASH; if (!siteOk) { $("#gateError").textContent = "網站密碼已變更，請用密碼進入後重新登錄人臉"; return; } const offOk = !!c.op && await sha256(c.op) === OFFICE_HASH; F.upgrade({ site: true, office: true }); { try { sessionStorage.setItem(OFFICE_KEY, OFFICE_HASH); } catch (_) {} } faceEnter(); return; }   // 舊版登錄：驗證後改存旗標、刪掉明碼
    try { sessionStorage.setItem(OFFICE_KEY, OFFICE_HASH); } catch (_) {}   // 一次刷臉通過兩層：網站 + 辦公室
    faceEnter(); };
  { const F = window.FaceLogin, row = $("#gateForm");
    if (F && row && !$("#faceBtn")) {   // 人臉優先：按鈕放在密碼框上面；還沒登錄的裝置顯示怎麼設定
      const b = document.createElement("button"); b.type = "button"; b.id = "faceBtn"; b.className = "face-btn face-first"; b.textContent = "👤 人臉解鎖"; b.addEventListener("click", faceGo);
      const hint = document.createElement("p"); hint.id = "faceHint"; hint.className = "face-hint";
      const sync = () => { const on = F.enrolled(); b.hidden = !on; hint.textContent = on ? "人臉不行，再用密碼" : PHONE ? "第一次先用密碼進入，登入後用手機前鏡頭設定人臉，之後一打開就刷臉進辦公室" : "第一次先用密碼進入，登入後設定人臉，之後這台裝置就用鏡頭解鎖（手機、電腦各設一次）"; };
      if (PHONE) { const gs = $(".gate-sub"); if (gs) gs.textContent = "人臉辨識直接進辦公室，也可以輸入密碼"; }
      sync(); window.__faceSync = sync; const anchor = row.querySelector(".gate-field") || row.firstChild; row.insertBefore(b, anchor); row.insertBefore(hint, anchor); } }
  const faceEnroll = () => { if (window.PERSONA !== "david" || !window.FaceLogin) return; return window.FaceLogin.enroll({ office: officeOpen(), verify: async (tp, tk) => { if (tp || tk) { if (!(window.TpiVault && await window.TpiVault.unlock(tp, tk))) return "TPI 密碼或金鑰不對"; } return ""; } }).then(() => { if (window.__faceSync) window.__faceSync(); const n = $("#faceNudge"); if (n) n.remove(); }); };
  window.__faceEnroll = faceEnroll;
  ["#faceEnroll", "#faceNav"].forEach((q) => { const el = $(q); if (el) el.addEventListener("click", faceEnroll); });
  let ok = false;
  try { const k = sessionStorage.getItem(KEY) || localStorage.getItem(KEY); ok = (!HOUSE_ONLY && (k === PASS_HASH || k === AERIS_HASH)) || k === GUEST_HASH || k === LYJ_HASH || GUEST_ALT.includes(k) || k === AGENT_HASH || (!HOUSE_ONLY && k === GALLERY_HASH); if (k === GALLERY_HASH) setGallery(); if (k === VIEWER_HASH) setViewer(); if (k === AERIS_HASH) window.PERSONA = "aeris"; if (k === GUEST_HASH || k === LYJ_HASH || GUEST_ALT.includes(k)) { window.PERSONA = "guest"; window.GUESTLIKE = true; setGuestWho(k); } if (k === AGENT_HASH) { window.PERSONA = "agent"; window.GUESTLIKE = true; window.GUEST_NAME = "David（房仲）"; } } catch (_) {}
  if (ok) enter(); else { setTimeout(() => $("#pw").focus(), 50); let sw2 = false; try { sw2 = sessionStorage.getItem(SW_KEY) === "1"; } catch (_) {} if (!sw2 && window.FaceLogin && window.FaceLogin.enrolled() && gateModeNow() === "admin") faceGo(); }
})();
