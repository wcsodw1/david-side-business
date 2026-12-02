/* ============================================================
   兩人同在（Presence）：David 與 Aeris 各用自己的密碼登入。
   · 對方有上線 → 看到對方的角色即時在藝廊裡走（WebRTC 點對點，不存任何資料）
   · 對方沒上線 → 對方的角色在家裡睡覺（頭上飄 Zzz）
   · 對方上線時，原本的 NPC 版 Aeris 會消失，換成真人
   連線靠免費的 PeerJS 公開轉接服務牽線；兩人要「同時在線」才看得到彼此即時動作。
   ============================================================ */
(() => {
  "use strict";
  const api = (window.Presence = { mount, unmount, broadcast: (m) => { if (!Pz || !Pz.conns) return false; let ok = false; Pz.conns.forEach((c) => { if (c.open) { try { c.send(m); ok = true; } catch (_) {} } }); return ok; }, state: () => (Pz ? { status: Pz.status, remote: Pz.remote, peer: !!Pz.peer } : null) });
  const PEER_SRC = "https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js";
  const ROOM = (() => { try { const r = new URLSearchParams(location.search).get("room"); return r ? "-" + r.replace(/[^a-z0-9]/gi, "").slice(0, 12) : ""; } catch (_) { return ""; } })();   // 測試用：?room=xxx 使用獨立代號，不干擾正式的兩個身分
  const ID = { david: "dsb7f3a-david-v1" + ROOM, aeris: "dsb7f3a-aeris-v1" + ROOM, guest: "dsb7f3a-guest-v1" + ROOM, agent: "dsb7f3a-agent-v1" + ROOM };
  const NAME = { david: "David", aeris: "ARIES ✿", guest: "訪客", agent: "David（房仲）" };
  const PAIR = { david: "aeris", aeris: "david", guest: "agent", agent: "guest" };   // 兩組：David ⇄ ARIES、房仲 David ⇄ 訪客（同一個二樓空間）
  const AGENT_SPOT = { x: 10.7, z: -0.55, y: 3.3, f: Math.PI };   // 房仲平常站的位置：二樓大門口（南牆最右邊那扇門內側），面向客廳
  const GREETING = "歡迎參觀！<br>這間是 <b>寬敞主臥房 · 大客廳 · 衛浴</b><br>適合喜歡舒服大空間，又可區分客廳及私人空間的房客 🙂";   // 房客進房間時 David 的開場介紹
  const GREETING_EN = "Welcome!<br>This place has a <b>spacious master bedroom · large living room · bathroom</b><br>Perfect if you love plenty of room and want your living area separate from your private space 🙂";   // 中英雙語的訪客（window.GUEST_BI，例：Hammond）會多看到這段英文
  const BI = () => !!window.GUEST_BI;
  const TOUR = [   // 訪客走到哪，房仲就介紹哪一區（房仲不在線時由「站在門口的 David」講解）
    [(x, z) => x > 5.4 && x < 6.3 && z < -6.5, "這裡是<b>淋浴間</b>：蓮蓬頭在這，走進去浴簾會自動拉上、開始出水，再走出來就停。"],
    [(x, z) => x > 2.8 && x < 6.3 && z < -5.6, "這是主臥室的<b>套房浴室</b>：馬桶、洗手台加圓鏡，窗邊是淋浴間，浴室門會自動開關。"],
    [(x, z) => x < 6.3 && z >= -0.55, "這是<b>走道</b>：一頭連到客廳，另一頭是西邊的出口門；北邊那扇門進主臥室。"],
    [(x, z) => x < 6.3, "這是<b>主臥室</b>：雙人床、床頭櫃，浴室的門在西北角；夜晚進來燈會自動亮起。"],
    [(x, z) => x >= 6.3 && z < -6.5, "這裡是客廳<b>北側</b>：冰箱放在角落，旁邊就是主臥室的牆。"],
    [(x, z) => x >= 6.3, "這是<b>客廳</b>：整面東牆是落地長窗，採光很好；往西走到底是走道和主臥室。"],
  ];
  const BED = { david: { x: 4.4, z: -4.05, y: 3.3 + 0.74 }, aeris: { x: 4.4, z: -3.15, y: 3.3 + 0.74 } };   // 兩人睡二樓同一張雙人床（David 北側、ARIES 南側）   // David 睡一樓大床；Aeris 睡二樓自己的床（y = 床面高度）   // 睡覺時「腳」的位置（床尾）；頭朝西躺在枕頭上
  let Pz = null;
  const lerp = (a, b, t) => a + (b - a) * t;
  const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

  const loadPeer = () => new Promise((res, rej) => {
    if (window.Peer) return res();
    const s = document.createElement("script"); s.src = PEER_SRC; s.onload = res; s.onerror = () => rej(new Error("PeerJS 載入失敗"));
    document.head.appendChild(s);
  });

  function mount(ctx) {
    unmount();
    const { THREE, scene, hooks, camera } = ctx;
    const me = PAIR[window.PERSONA] ? window.PERSONA : "david", other = PAIR[me], initiator = me === "david" || me === "agent", isGuestPair = me === "guest" || me === "agent";
    const av = other === "aeris" && window.Aeris ? window.Aeris.buildPlayer(THREE, (o) => ctx.buildAvatar(o)) : other === "guest" ? ctx.buildAvatar(window.Faces ? window.Faces.opts("guest") : undefined) : ctx.buildAvatar(window.Faces ? window.Faces.opts(other === "agent" ? "agent" : "david") : undefined);
    if (other === "guest" && window.Faces) window.Faces.apply(THREE, av, "guest"); else if (other !== "aeris" && window.Faces) window.Faces.apply(THREE, av, other === "agent" ? "agent" : "david");
    const W = new THREE.Group(); W.add(av.root); scene.add(W);

    const tagTex = (txt, fill, stroke, ink) => {
      const c = document.createElement("canvas"); c.width = 256; c.height = 80; const g = c.getContext("2d");
      g.fillStyle = fill; g.beginPath(); g.roundRect ? g.roundRect(28, 10, 200, 60, 30) : g.rect(28, 10, 200, 60); g.fill();
      g.strokeStyle = stroke; g.lineWidth = 3; g.stroke(); g.fillStyle = ink; let fs = 34; g.font = `700 ${fs}px 'Noto Sans TC', -apple-system, sans-serif`; while (fs > 20 && g.measureText(txt).width > 184) { fs -= 2; g.font = `700 ${fs}px 'Noto Sans TC', -apple-system, sans-serif`; } g.textAlign = "center"; g.fillText(txt, 128, 40 + fs * 0.35);   // 字太長（雙語）就縮小字級塞進名牌
      return new THREE.CanvasTexture(c);
    };
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: other === "aeris" ? tagTex(NAME.aeris, "rgba(255,240,250,.92)", "#e58fb0", "#b0466e") : tagTex(other === "agent" && BI() ? "Agent David 房仲" : NAME[other] || NAME.david, "rgba(20,17,43,.88)", "#ffe9b8", "#ffe9b8"), transparent: true, depthTest: false }));
    tag.renderOrder = 11; scene.add(tag);
    const zc = document.createElement("canvas"); zc.width = 128; zc.height = 128; const zg = zc.getContext("2d");
    zg.fillStyle = "#fff"; zg.strokeStyle = "#3a3358"; zg.lineWidth = 6; zg.font = "800 70px sans-serif"; zg.textAlign = "center"; zg.strokeText("Z", 48, 80); zg.fillText("Z", 48, 80); zg.font = "800 46px sans-serif"; zg.strokeText("z", 92, 56); zg.fillText("z", 92, 56);
    const zzz = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(zc), transparent: true, depthTest: false })); zzz.renderOrder = 12; scene.add(zzz);

    // 左上角狀態小膠囊
    const pill = document.createElement("div");
    pill.style.cssText = "position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:40;padding:6px 14px;border-radius:999px;background:rgba(20,17,43,.78);color:#fff;font:600 12px -apple-system,'Noto Sans TC',sans-serif;pointer-events:none;letter-spacing:.04em;opacity:.0;transition:opacity .4s";
    if (BI()) Object.assign(pill.style, { whiteSpace: "pre-line", textAlign: "center", borderRadius: "14px", lineHeight: "1.45" });   // 雙語：中文一行、英文一行
    document.body.appendChild(pill);
    let pillBase = "", dbg = "", pillHideAt = 0;
    const narrow = () => { try { return matchMedia("(max-width: 600px)").matches; } catch (_) { return false; } };   // 手機：上方空間被導覽列佔滿，提示 6 秒後自己淡出，不一直壓著右上角按鈕
    if (narrow()) Object.assign(pill.style, { maxWidth: "calc(100vw - 24px)", boxSizing: "border-box", fontSize: "11px" });
    const paint = () => { const t = pillBase ? pillBase + (dbg && !BI() ? "  ·  " + dbg : "") : ""; const i = BI() ? t.indexOf("\n") : -1; if (i < 0) pill.textContent = t; else { pill.textContent = t.slice(0, i); const z = document.createElement("span"); z.style.cssText = "display:block;font-size:.88em;font-weight:500;opacity:.72"; z.textContent = t.slice(i + 1); pill.appendChild(z); } pill.style.opacity = t && !(narrow() && performance.now() > pillHideAt) ? "1" : "0"; };   // 雙語訪客：第一行英文、第二行中文小字；不顯示連線除錯字（只有中文）
    const setPill = (txt) => { if (txt !== pillBase) { pillHideAt = performance.now() + 6000; setTimeout(() => { if (Pz && Pz.pill === pill) paint(); }, 6100); } pillBase = txt; paint(); };
    const setDbg = (d) => { dbg = d; if (pillBase) paint(); };

    Pz = { peer: null, conns: null, status: "連線中", remote: null, timers: [], av, W, tag, zzz, pill, hooks, ctx };
    const rm = { x: 0, z: 0, f: 0, sp: 0, sit: 0, t: 0, on: false };    // 對方最新狀態
    let sendT = 0, vis = 0;

    // 連線管理：可能同時有好幾條連線（重連時），全部都收、全部都送，避免「A 以為連上、B 以為沒連上」的平行宇宙
    const offTxt = () => (isGuestPair ? (other === "agent" ? (BI() ? "Agent David is at the door — walk over\n" : "") + "房仲 David 在門口，走近聽他介紹" : "訪客還沒進來") : `${NAME[other].replace(" ✿", "")} 睡覺中 💤`);
    const say = document.createElement("div"); say.className = "agent-say"; document.body.appendChild(say); Pz.say = say;
    say.addEventListener("click", () => { if (!Pz) return; Pz.firstGreet = false; Pz.hush = true; Pz.talking = false; say.classList.remove("show"); });   // 點一下泡泡就關掉（離開 David 2 公尺後才會再被叫出來）
    const conns = new Set(); Pz.conns = conns;
    const anyOpen = () => [...conns].some((c) => c.open);
    const drop = () => { rm.on = false; Pz.remote = null; conns.forEach((c) => { try { c.close(); } catch (_) {} }); conns.clear(); setPill(offTxt()); Pz.status = "對方離線"; };
    const adopt = (c) => {
      conns.add(c); c.__t = performance.now();
      c.on("open", () => { Pz.status = "對方在線"; setPill(`${BI() ? (other === "agent" ? "Agent David" : NAME[other].replace(" ✿", "")) + " is online\n" : ""}${NAME[other].replace(" ✿", "")} 在線上`); setTimeout(() => setPill(""), 3500); });
      c.on("data", (d) => { if (d && d.kind === "proj") { try { window.Store && window.Store.applyRemote(d); } catch (_) {} return; } if (d && typeof d.x === "number") { if (!rm.on) { rm.x = d.x; rm.z = d.z; } Object.assign(rm, d, { t: performance.now(), on: true }); Pz.remote = { x: +d.x.toFixed(1), z: +d.z.toFixed(1) }; } });
      const gone = () => { conns.delete(c); setTimeout(() => { if (Pz && rm.on && !anyOpen()) drop(); }, 4000); };   // 4 秒內沒有任何連線恢復，才當作下線
      c.on("close", gone); c.on("error", gone);
    };
    Pz.me = me; Pz.greetUntil = performance.now() + 15000; Pz.firstGreet = true; Pz.start = null;   // 進房間先打一次招呼（最多 15 秒，訪客一開始走就收起來）；之後要碰到 David 才再講
    loadPeer().then(() => {
      if (!Pz) return;
      const peer = new window.Peer(ID[me], { debug: 0, config: { iceServers: [      // 跨網路（手機 4G/5G、公司網路）需要中繼，否則兩邊註冊了但連不起來
        { urls: "stun:stun.l.google.com:19302" }, { urls: "stun:global.stun.twilio.com:3478" },
        { urls: ["turn:openrelay.metered.ca:80", "turn:openrelay.metered.ca:443", "turn:openrelay.metered.ca:443?transport=tcp"], username: "openrelayproject", credential: "openrelayproject" }] } }); Pz.peer = peer;
      peer.on("open", () => {
        // NPC 版 Aeris：有連上同步服務，就由「真人上線 / 睡覺」取代；沒連上則保留 NPC
                setPill(offTxt()); Pz.status = "對方離線"; setDbg(initiator ? "已連上同步服務，找對方中" : "已登記，等對方連入");
        if (initiator) {
          const tryConn = () => {
            if (!Pz || anyOpen()) return;
            const now = performance.now();
            for (const c of [...conns]) { if (!c.open && now - c.__t > 12000) { try { c.close(); } catch (_) {} conns.delete(c); } }   // 清掉卡住的舊連線
            if ([...conns].some((c) => !c.open)) return;                                                                          // 還有一條在連，不要再開新的
            const c = peer.connect(ID[other], { reliable: false }); adopt(c); setDbg("嘗試連線中");
            let n = 0; const iv = setInterval(() => { const st = c.peerConnection && c.peerConnection.iceConnectionState; if (c.open || !Pz) return clearInterval(iv); if (st) setDbg("連線狀態：" + st + (st === "new" ? "（對方沒回應）" : "")); if (++n > 3) clearInterval(iv); }, 1000);
          };
          tryConn(); Pz.timers.push(setInterval(tryConn, 4000));
        }
      });
      peer.on("connection", (c) => { setDbg("收到對方連入…"); adopt(c); });
      peer.on("error", (e) => {
        if (e.type === "unavailable-id") { Pz.status = "此身分已在別處登入"; setPill((BI() ? "Open in another window — solo mode here\n" : "") + "此身分已在別的視窗登入，這裡只能單機走走"); }
        else if (e.type === "peer-unavailable") { setDbg("同步服務上找不到對方"); }
        else setDbg("服務錯誤：" + e.type);
      });
      peer.on("disconnected", () => { try { peer.reconnect(); } catch (_) {} });
    }).catch(() => { Pz.status = "同步服務連不上"; });

    const hook = (dt, t) => {
      // 送出自己的狀態
      if (rm.on && performance.now() - rm.t > 15000) drop();   // 15 秒都沒收到才當作下線（手機切到背景時會變慢）
      // 對方：在線 → 站在對方位置；離線 → 躺在床上睡覺
      const on = rm.on;
      vis = lerp(vis, on ? 1 : 0, Math.min(1, dt * 5));
      if (on) {
        rm.x += 0; const k = Math.min(1, dt * 9);
        av.root.visible = true; say.classList.remove("show"); av.root.rotation.set(0, av.root.rotation.y, 0); W.position.set(0, 0, 0); W.rotation.set(0, 0, 0);
        const px = av.root.position.x, pz = av.root.position.z;
        av.root.position.set(lerp(px || rm.x, rm.x, k), lerp(av.root.position.y, rm.y || 0, k), lerp(pz || rm.z, rm.z, k));
        av.root.rotation.y += angDiff(av.root.rotation.y, rm.f) * Math.min(1, dt * 10);
        if (rm.sw && ctx.POOL) av.root.position.y = lerp(av.root.position.y, ctx.POOL.surface - 0.02, k);
        av.update(dt, rm.sp || 0, t); if (rm.sit > 0.5 && ctx.seatPose) ctx.seatPose(av, rm.sit); if (ctx.swimPose) ctx.swimPose(av, rm.sw ? 1 : 0, t, (rm.sp || 0) > 0.3);
        tag.visible = true; tag.position.set(av.root.position.x, av.root.position.y + 2.0, av.root.position.z); zzz.visible = false;
      } else if (isGuestPair) {
        // 訪客 ⇄ 房仲：對方不在線 → 房仲 David 站在門口講解（訪客視角）；訪客不在線 → 看不到
        zzz.visible = false;
        if (other === "agent") {
          av.root.visible = true; W.position.set(0, 0, 0); W.rotation.set(0, 0, 0); av.root.rotation.order = "XYZ"; av.root.position.set(AGENT_SPOT.x, AGENT_SPOT.y, AGENT_SPOT.z);
          const m = ctx.getMe(), face = Math.atan2(m.x - AGENT_SPOT.x, m.z - AGENT_SPOT.z), near = Math.hypot(m.x - AGENT_SPOT.x, m.z - AGENT_SPOT.z) < 5;
          av.root.rotation.y += angDiff(av.root.rotation.y, near ? face : AGENT_SPOT.f) * Math.min(1, dt * 4); av.root.rotation.z = 0; av.root.rotation.x = 0;
          av.update(dt, 0, t); if (av.armR) av.armR.sh.rotation.x = Pz.talking ? -0.5 + Math.sin(t * 2.2) * 0.12 : 0;   // 介紹時手微微抬起
          tag.visible = true; tag.position.set(AGENT_SPOT.x, AGENT_SPOT.y + 2.0, AGENT_SPOT.z);
          // 介紹泡泡（David 2026-12-02）：進房間顯示一次 —— 訪客開始走動（離起點超過 1 公尺）或 15 秒後收起；
          // 之後只有「碰到」David（約 1.3 公尺內）才再顯示，離開超過 2 公尺就收回（原本 4 公尺內一直顯示，會擋住畫面）
          const dist = Math.hypot(m.x - AGENT_SPOT.x, m.z - AGENT_SPOT.z);
          if (Pz.firstGreet) { if (!Pz.start) Pz.start = { x: m.x, z: m.z }; if (Math.hypot(m.x - Pz.start.x, m.z - Pz.start.z) > 1 || performance.now() > Pz.greetUntil) Pz.firstGreet = false; }
          Pz.talking = Pz.firstGreet || (Pz.talking && !Pz.wasFirst ? dist < 2.0 : dist < 1.3); Pz.wasFirst = Pz.firstGreet;
          if (Pz.hush) { if (dist > 2.0) Pz.hush = false; Pz.talking = false; }   // 點掉之後：走開再回來才會再顯示
          const gk = BI() ? "bi" : "zh"; if (say.__t !== gk) { say.__t = gk; say.innerHTML = BI() ? `<b>Agent David（房仲）</b>${GREETING_EN}<span class="bi-sub">${GREETING}</span><span class="say-hint">◀ ▶ Move left or right to continue — or tap to close<small>左右移動即可繼續（或點一下關閉）</small></span>` : `<b>David（房仲）</b>${GREETING}<span class="say-hint">◀ ▶ 左右移動即可繼續（或點一下關閉）</span>`; }   // 雙語：英文為主、中文小字在下；最下面提醒怎麼離開
          say.hidden = false; say.classList.toggle("show", Pz.talking);
        } else { av.root.visible = false; tag.visible = false; say.classList.remove("show"); }
      } else {
        const b = BED[other]; W.position.set(b.x, b.y, b.z); W.rotation.set(0, -Math.PI / 2, 0); av.root.rotation.order = "XYZ"; av.root.rotation.set(-Math.PI / 2, 0, 0); av.root.position.set(0, 0, 0);
        av.update(dt, 0, t); av.torso.rotation.x = Math.sin(t * 1.4) * 0.02; av.head.rotation.set(0, 0.3, 0);
        tag.visible = false; zzz.visible = true; const f = (t * 0.5) % 1; zzz.position.set(b.x + 1.55 + f * 0.1, b.y + 0.5 + f * 0.5, b.z); zzz.material.opacity = 1 - f * 0.9;
        { const w = camera.position.distanceTo(zzz.position) * 0.06; zzz.scale.set(w, w, 1); }
      }
      { const w = camera.position.distanceTo(tag.position) * 0.07; tag.scale.set(w, w * 0.3125, 1); }
    };
    hooks.push(hook); Pz.hook = hook;
    // 送出自己的狀態：用計時器而不是畫面更新，這樣分頁在背景、手機暫時切走時也不會停送（背景分頁最慢約每秒一次）
    Pz.timers.push(setInterval(() => {
      const m = ctx.getMe(), msg = { x: m.x, z: m.z, y: m.y, f: m.f, sp: m.sp, sit: m.sit };
      conns.forEach((c) => { if (c.open) { try { c.send(msg); } catch (_) {} } });
    }, 100));
  }

  function unmount() {
    if (!Pz) return;
    const i = Pz.hooks.indexOf(Pz.hook); if (i >= 0) Pz.hooks.splice(i, 1);
    Pz.timers.forEach(clearInterval);
    try { Pz.conns.forEach((c) => c.close()); Pz.peer && Pz.peer.destroy(); } catch (_) {}
    for (const o of [Pz.W, Pz.tag, Pz.zzz]) o.parent && o.parent.remove(o);
    Pz.pill.remove(); Pz.say && Pz.say.remove();
    Pz = null;
  }
})();
