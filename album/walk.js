// 3D 走進家裡：客廳 → 廚房／餐廳（牆上掛相簿）。純 Three.js，無外部資源。
(() => {
  const T = THREE, $ = id => document.getElementById(id);
  const cv = $("c");
  let renderer;
  try { renderer = new T.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { location.replace("index.html"); return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new T.Scene(); scene.background = new T.Color(0x1b1a22); scene.fog = new T.Fog(0x1b1a22, 12, 24);
  const cam = new T.PerspectiveCamera(70, 1, .05, 40);
  const EYE = 1.6, H = 2.8, X0 = -4, X1 = 4, Z0 = -7, Z1 = 7;

  /* ---------- 材質小工具 ---------- */
  const tex = (w, h, f, rep) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); const t = new T.CanvasTexture(c); t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; };
  const std = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .8, metalness: 0, ...o });
  const solids = [];   // 碰撞盒 [x0,z0,x1,z1]
  const box = (w, h, d, x, y, z, mat, solid = true, parent = scene) => {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m);
    if (solid) solids.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]); return m;
  };
  const cyl = (rt, rb, h, x, y, z, mat, seg = 24) => { const m = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); scene.add(m); return m; };

  /* ---------- 地板、天花板、牆 ---------- */
  const tileTex = tex(512, 512, (c, w, h) => { c.fillStyle = "#d9d0c3"; c.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { c.fillStyle = `rgba(${150 + Math.random() * 60|0},${140 + Math.random() * 60|0},${125 + Math.random() * 50|0},.06)`; c.fillRect(Math.random() * w, Math.random() * h, 3, 3); } c.strokeStyle = "rgba(90,80,70,.35)"; c.lineWidth = 3; c.strokeRect(0, 0, w, h); }, [8, 14]);
  const floor = new T.Mesh(new T.PlaneGeometry(X1 - X0, Z1 - Z0), new T.MeshStandardMaterial({ map: tileTex, roughness: .35, metalness: .05 })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wood = tex(512, 512, (c, w, h) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = 150 + Math.random() * 25; c.fillStyle = `rgb(${v},${v * .72|0},${v * .48|0})`; c.fillRect(x * 128, y * 128, 128, 128); for (let i = 0; i < 30; i++) { c.strokeStyle = `rgba(80,45,20,${Math.random() * .18})`; c.beginPath(); const yy = y * 128 + Math.random() * 128; c.moveTo(x * 128, yy); c.lineTo(x * 128 + 128, yy + Math.random() * 6 - 3); c.stroke(); } c.strokeStyle = "rgba(40,20,10,.5)"; c.lineWidth = 2; c.strokeRect(x * 128, y * 128, 128, 128); } }, [4, 3.5]);
  const ceilL = new T.Mesh(new T.PlaneGeometry(X1 - X0, Z1), std(0xf0ebe4, { roughness: .95 })); ceilL.rotation.x = Math.PI / 2; ceilL.position.set(0, H, Z1 / 2); scene.add(ceilL);
  const ceilK = new T.Mesh(new T.PlaneGeometry(X1 - X0, -Z0), std(0xffffff, { map: wood, roughness: .7 })); ceilK.rotation.x = Math.PI / 2; ceilK.position.set(0, H, Z0 / 2); scene.add(ceilK);
  const wallM = std(0xcfc8bd, { roughness: .95 }), grey = std(0x8f8e8a, { roughness: .9 });
  box(.2, H, Z1 - Z0, X0 - .1, H / 2, 0, wallM);                         // 西牆
  box(.2, H, Z1 - Z0, X1 + .1, H / 2, 0, wallM);                         // 東牆
  box(X1 - X0, H, .2, 0, H / 2, Z1 + .1, wallM);                         // 南牆（客廳）
  box(X1 - X0, H, .2, 0, H / 2, Z0 - .1, grey);                          // 北牆（相簿牆）
  box(2.5, H, .2, -2.75, H / 2, 0, wallM); box(.2, .6, 3, 0, H - .3, 0, wallM, false); // 隔間：中間留出通道 x -1.5~1.5
  box(2.5, .6, .2, 2.75, H - .3, 0, wallM, false);
  const brick = tex(256, 512, (c, w, h) => { c.fillStyle = "rgba(190,205,210,.35)"; c.fillRect(0, 0, w, h); c.strokeStyle = "rgba(20,20,20,.9)"; c.lineWidth = 6; for (let y = 0; y < h; y += 64) for (let x = (y / 64 % 2) * 32; x < w; x += 64) c.strokeRect(x, y, 64, 64); }, [1, 1]);   // 玻璃磚隔屏
  const glass = new T.Mesh(new T.PlaneGeometry(2.5, 2.2), new T.MeshStandardMaterial({ map: brick, transparent: true, roughness: .2, side: T.DoubleSide })); glass.position.set(2.75, 1.1, 0); scene.add(glass); solids.push([1.5, -.15, 4, .15]);
  const strip = new T.MeshBasicMaterial({ color: 0xfff6e0 });

  /* ---------- 客廳 ---------- */
  const lightLine = (x, z, len, rotY) => { const m = box(len, .02, .05, x, H - .02, z, strip, false); m.rotation.y = rotY; };   // 天花板線形燈
  lightLine(-1, 2, 3.2, .45); lightLine(1.6, 5, 3.6, .1); lightLine(0, 3.6, 3, -.2); lightLine(2.4, 1.6, 2.6, .25);
  // 西牆：落地窗＋窗簾
  const sheer = new T.Mesh(new T.PlaneGeometry(5, 2.4), new T.MeshBasicMaterial({ color: 0xfaf7f0 })); sheer.rotation.y = Math.PI / 2; sheer.position.set(X0 + .02, 1.3, 3.6); scene.add(sheer);
  const curtain = tex(128, 128, (c, w, h) => { c.fillStyle = "#6b6764"; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 8) { c.fillStyle = "rgba(0,0,0,.18)"; c.fillRect(x, 0, 3, h); } }, [1, 1]);
  for (const z of [.7, 6.5]) { const m = new T.Mesh(new T.BoxGeometry(.18, H - .1, 1.1), std(0xffffff, { map: curtain })); m.position.set(X0 + .12, H / 2, z); scene.add(m); }
  box(.1, .1, 6, X0 + .06, 2.62, 3.6, std(0x333333), false);
  // 東牆：深色石材電視牆
  const stone = tex(512, 512, (c, w, h) => { c.fillStyle = "#4b4c4e"; c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { c.strokeStyle = `rgba(${30 + Math.random() * 80|0},${30 + Math.random() * 80|0},${32 + Math.random() * 80|0},.35)`; c.lineWidth = 1 + Math.random() * 2; c.beginPath(); const x = Math.random() * w, y = Math.random() * h; c.moveTo(x, y); c.lineTo(x + 80 + Math.random() * 80, y + 120 + Math.random() * 60); c.stroke(); } c.strokeStyle = "rgba(0,0,0,.6)"; c.lineWidth = 3; c.strokeRect(0, 0, w, h); }, [5, 1.4]);
  const tvWall = new T.Mesh(new T.PlaneGeometry(6, H), std(0xffffff, { map: stone, roughness: .5 })); tvWall.rotation.y = -Math.PI / 2; tvWall.position.set(X1 - .01, H / 2, 3.6); scene.add(tvWall);
  box(.12, .95, 1.7, X1 - .08, 1.45, 3.6, std(0x0a0a0c, { roughness: .15, metalness: .4 }), false);              // 電視
  box(.45, .4, 5.6, X1 - .25, .2, 3.6, std(0x9a9a98, { roughness: .4 }));                                        // 石材平台
  box(.1, .08, 1.3, X1 - .12, .46, 3.6, std(0x151515), false);
  // 沙發（皮革深灰綠）＋圓桌＋地毯＋單椅
  const leather = std(0x4d554f, { roughness: .55 });
  const sofa = new T.Group(); scene.add(sofa);
  box(1.0, .42, 3.0, -2.35, .21, 3.6, leather, false, sofa); box(.3, .85, 3.0, -2.85, .55, 3.6, leather, false, sofa); box(1.0, .6, .3, -2.35, .3, 2.2, leather, false, sofa); box(1.0, .6, .3, -2.35, .3, 5.0, leather, false, sofa);
  solids.push([-3, 2.05, -1.85, 5.15]);
  for (const z of [2.7, 4.5]) box(.3, .35, .45, -2.55, .62, z, std(0x8b8f7e), false);
  const rug = cyl(2.1, 2.1, .02, .1, .011, 3.6, std(0xd8c9ad, { roughness: 1 }), 48);
  const tbl = std(0x3a2a22, { roughness: .45 });
  cyl(.78, .78, .38, .15, .24, 3.6, tbl, 40); cyl(.7, .7, .04, .15, .45, 3.6, std(0x4a3528), 40); solids.push([-.65, 2.95, .95, 4.25]);
  cyl(.38, .38, .03, -.45, .52, 2.75, std(0xb08a60, { metalness: .4, roughness: .3 })); cyl(.04, .04, .5, -.45, .27, 2.75, std(0x333333)); solids.push([-.85, 2.4, -.05, 3.1]);
  const armchair = (x, z, ry) => { const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); const m = std(0xb4aa9a, { roughness: .9 }); box(.9, .4, .85, 0, .4, 0, m, false, g); box(.9, .55, .2, 0, .75, .35, std(0x5a3b2a), false, g); box(.06, .3, .06, -.4, .15, -.38, std(0x2a2a2a), false, g); box(.06, .3, .06, .4, .15, -.38, std(0x2a2a2a), false, g); solids.push([x - .5, z - .5, x + .5, z + .5]); };
  armchair(1.9, 5.7, Math.PI * .85); armchair(-.2, 1.1, -.2);
  for (const [x, z] of [[X1 - .5, 1.0], [X1 - .5, 6.2]]) { cyl(.14, .1, .35, x, .62, z, std(0xf5efe0, { roughness: .9 })); cyl(.14, .14, .4, x, .2, z, std(0x222222)); solids.push([x - .25, z - .25, x + .25, z + .25]); }

  /* ---------- 廚房／餐廳 ---------- */
  const dark = std(0x34373b, { roughness: .45 });
  box(.7, 2.1, 4.6, X0 + .4, 1.05, -4.2, dark);                                                                         // 深灰高櫃
  box(.05, 1.0, 1.0, X0 + .76, 1.3, -3.2, std(0x15181a, { roughness: .1, metalness: .3 }), false);                       // 玻璃門
  box(.72, .9, 1.9, X0 + .41, .45, -1.4, dark); box(.76, .05, 1.94, X0 + .41, .92, -1.4, std(0x8a8883, { roughness: .3 }), false);   // 吧檯
  box(.1, 1.15, .55, X0 + .75, .62, -5.6, std(0x1a1a1a, { roughness: .1 }), false);
  // 餐桌＋6 張椅子＋吊燈
  const tabletop = std(0x8c857a, { roughness: .3 });
  box(2.3, .06, 1.05, .3, .75, -3.8, tabletop); box(.12, .72, .6, .3, .36, -3.8, std(0x222222), false); solids.push([-.9, -4.35, 1.5, -3.25]);
  const chairM = std(0xb7a894, { roughness: .8 });
  for (const [dx, dz, ry] of [[-.7, -4.5, 0], [.3, -4.5, 0], [1.3, -4.5, 0], [-.7, -3.1, Math.PI], [.3, -3.1, Math.PI], [1.3, -3.1, Math.PI]]) { const g = new T.Group(); g.position.set(dx, 0, dz); g.rotation.y = ry; scene.add(g); box(.45, .08, .45, 0, .48, 0, chairM, false, g); box(.45, .5, .08, 0, .78, -.2, chairM, false, g); for (const [a, b] of [[-.18, -.18], [.18, -.18], [-.18, .18], [.18, .18]]) box(.04, .45, .04, a, .22, b, std(0x4a3a2a), false, g); }
  box(1.7, .05, .06, .3, 2.0, -3.8, std(0x111111), false); box(.02, .8, .02, -.5, 2.4, -3.8, std(0x111111), false); box(.02, .8, .02, 1.1, 2.4, -3.8, std(0x111111), false);
  for (let i = 0; i < 6; i++) { const x = -.35 + i * .27; cyl(.07, .07, .14, x, 1.9, -3.8, std(0x111111)); cyl(.05, .05, .02, x, 1.82, -3.8, new T.MeshBasicMaterial({ color: 0xffe3b0 })); }
  const vase = new T.Mesh(new T.SphereGeometry(.17, 20, 16), std(0xb08a50, { metalness: .6, roughness: .3 })); vase.position.set(.3, .95, -3.8); vase.scale.set(1, 1.25, 1); scene.add(vase);
  // 東牆抽象畫
  const art = tex(512, 320, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#8c8fa6"); g.addColorStop(.5, "#c9b68f"); g.addColorStop(1, "#6a6f85"); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(${150 + Math.random() * 90|0},${120 + Math.random() * 80|0},${60 + Math.random() * 80|0},.35)`; c.fillRect(Math.random() * w, Math.random() * h, 30 + Math.random() * 120, 10 + Math.random() * 40); } });
  box(.05, 1.0, 1.7, X1 - .03, 1.55, -3.8, std(0x111111), false); const artP = new T.Mesh(new T.PlaneGeometry(1.6, .92), new T.MeshBasicMaterial({ map: art })); artP.rotation.y = -Math.PI / 2; artP.position.set(X1 - .065, 1.55, -3.8); scene.add(artP);

  /* ---------- 相簿牆（北牆）：每個相簿一排相框 ---------- */
  const frames = [], loader = new T.TextureLoader();
  const label = (txt, w = 512, h = 96, size = 44) => { const t = tex(w, h, (c, ww, hh) => { c.clearRect(0, 0, ww, hh); c.fillStyle = "rgba(20,17,43,.78)"; c.fillRect(0, 0, ww, hh); c.fillStyle = "#fff"; c.font = `600 ${size}px sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(txt, ww / 2, hh / 2); }); return t; };
  const placeholder = tex(256, 256, (c, w, h) => { c.fillStyle = "#2d2457"; c.fillRect(0, 0, w, h); c.fillStyle = "#fff"; c.font = "70px sans-serif"; c.textAlign = "center"; c.fillText("🍳", w / 2, 110); c.font = "26px sans-serif"; c.fillText("放你的料理照片", w / 2, 175); c.fillText("album/photos/…", w / 2, 210); });
  const cooking = (window.CATEGORIES || []).find(c => c.id === "cooking") || window.CATEGORIES[0];
  const albums = (cooking && cooking.albums) || [];
  const SLOTS = 6, FW = 1.0, GAP = .22;
  const wallZ = Z0 + .06;
  const rows = Math.max(1, albums.length);
  albums.forEach((a, r) => {
    const y = rows === 1 ? 1.55 : 1.95 - r * 1.15;
    const list = a.photos.map(p => ({ src: a.folder + p.file, cap: (p.caption ? p.caption + " · " : "") + a.title }));
    const plaque = new T.Mesh(new T.PlaneGeometry(2.6, .5), new T.MeshBasicMaterial({ map: label(`${cooking.icon} ${a.title}（${list.length}）`, 640, 120, 50), transparent: true })); plaque.position.set(0, y + .9, wallZ); scene.add(plaque);
    for (let i = 0; i < SLOTS; i++) {
      const x = (i - (SLOTS - 1) / 2) * (FW + GAP);
      box(FW + .1, FW + .1, .05, x, y, wallZ - .02, std(0x1b1b1b), false);
      const m = new T.Mesh(new T.PlaneGeometry(FW, FW), new T.MeshBasicMaterial({ map: placeholder })); m.position.set(x, y, wallZ + .01); scene.add(m);
      if (list[i]) { loader.load(list[i].src, t => { m.material.map = t; m.material.needsUpdate = true; const im = t.image; if (im && im.width) { const k = im.width / im.height; m.scale.set(k > 1 ? 1 : k, k > 1 ? 1 / k : 1, 1); } }); }
      m.userData = { list, i: list[i] ? i : -1, album: a }; frames.push(m);
    }
  });
  if (!albums.length) { const t = new T.Mesh(new T.PlaneGeometry(3, .6), new T.MeshBasicMaterial({ map: label("還沒有相簿", 512, 100), transparent: true })); t.position.set(0, 1.6, wallZ); scene.add(t); }

  /* ---------- 燈光 ---------- */
  scene.add(new T.HemisphereLight(0xfff3e0, 0x5a5048, .5));
  const pl = (c, i, x, y, z, d = 12) => { const l = new T.PointLight(c, i, d, 1.6); l.position.set(x, y, z); scene.add(l); };
  pl(0xfff1d6, .55, 0, 2.5, 3.5); pl(0xffe6bd, .6, .3, 2.0, -3.8, 10); pl(0xffffff, .45, 0, 2.4, -6, 8); pl(0xe8f1ff, .4, -3.4, 1.8, 3.6, 9);

  /* ---------- 玩家、控制 ---------- */
  const P = { x: 2.9, z: 5.9, yaw: Math.PI / 2, pitch: 0 };   // 從東南角進門，面向西邊落地窗；廚房的通道在右手邊（北側）
  const keys = {}; let stick = null, look = null, moved = false, vx = 0, vz = 0;
  addEventListener("keydown", e => { keys[e.code] = 1; hideHint(); }); addEventListener("keyup", e => keys[e.code] = 0);
  const hideHint = () => $("hint").classList.add("off");
  const mkStick = (x, y) => { const d = document.createElement("div"); d.className = "stick"; d.innerHTML = "<i></i>"; d.style.left = x + "px"; d.style.top = y + "px"; document.body.append(d); return d; };
  cv.addEventListener("pointerdown", e => {
    cv.setPointerCapture(e.pointerId); hideHint(); moved = false;
    if (e.pointerType === "touch" && e.clientX < innerWidth / 2) stick = { id: e.pointerId, x: e.clientX, y: e.clientY, el: mkStick(e.clientX, e.clientY), dx: 0, dy: 0 };
    else look = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY };
  });
  cv.addEventListener("pointermove", e => {
    if (stick && e.pointerId === stick.id) { let dx = e.clientX - stick.x, dy = e.clientY - stick.y; const l = Math.hypot(dx, dy), m = 55; if (l > m) { dx *= m / l; dy *= m / l; } stick.dx = dx / m; stick.dy = dy / m; stick.el.firstChild.style.transform = `translate(${dx}px,${dy}px)`; }
    else if (look && e.pointerId === look.id) { const dx = e.clientX - look.x, dy = e.clientY - look.y; look.x = e.clientX; look.y = e.clientY; P.yaw -= dx * .005; P.pitch = Math.max(-1.1, Math.min(1.1, P.pitch - dy * .004)); if (Math.hypot(e.clientX - look.sx, e.clientY - look.sy) > 6) moved = true; }
  });
  const up = e => {
    if (stick && e.pointerId === stick.id) { stick.el.remove(); stick = null; }
    if (look && e.pointerId === look.id) { if (!moved) pick(e.clientX, e.clientY); look = null; }
  };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);

  const ray = new T.Raycaster();
  function pick(x, y) {
    ray.setFromCamera({ x: x / innerWidth * 2 - 1, y: -(y / innerHeight) * 2 + 1 }, cam);
    const hit = ray.intersectObjects(frames, false)[0]; if (!hit || hit.distance > 9) return;
    const d = hit.object.userData;
    if (d.i < 0) return toast("這格還是空的：把照片放進 " + d.album.folder + " 並更新 albums.js");
    show(d.list, d.i);
  }
  let tt; const toast = s => { const t = $("toast"); t.textContent = s; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), 3200); };

  /* ---------- 燈箱 ---------- */
  let list = [], idx = 0;
  function show(l, i) { list = l; idx = (i + l.length) % l.length; $("lb").hidden = false; $("big").src = l[idx].src; $("cap").textContent = l[idx].cap; }
  $("x").onclick = () => $("lb").hidden = true; $("prev").onclick = () => show(list, idx - 1); $("next").onclick = () => show(list, idx + 1);
  $("lb").addEventListener("pointerdown", e => e.stopPropagation());

  /* ---------- 移動與碰撞 ---------- */
  const R = .28;
  const hits = (x, z) => x < X0 + R || x > X1 - R || z < Z0 + R || z > Z1 - R || solids.some(s => x > s[0] - R && x < s[2] + R && z > s[1] - R && z < s[3] + R);
  function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  addEventListener("resize", resize); resize();
  let last = performance.now(), bob = 0, whereTxt = "";
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    let f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    if (keys.ArrowLeft) P.yaw += 1.8 * dt; if (keys.ArrowRight) P.yaw -= 1.8 * dt;
    if (stick) { f += -stick.dy; s += stick.dx; }
    const sp = (keys.ShiftLeft ? 3.4 : 1.9), l = Math.hypot(f, s) || 1, k = Math.min(1, l) / l;
    const tx = (-Math.sin(P.yaw) * f + Math.cos(P.yaw) * s) * k * sp, tz = (-Math.cos(P.yaw) * f - Math.sin(P.yaw) * s) * k * sp;
    vx += (tx - vx) * Math.min(1, dt * 10); vz += (tz - vz) * Math.min(1, dt * 10);
    const nx = P.x + vx * dt, nz = P.z + vz * dt;
    if (!hits(nx, P.z)) P.x = nx; if (!hits(P.x, nz)) P.z = nz;
    bob += Math.hypot(vx, vz) * dt * 5;
    cam.position.set(P.x, EYE + Math.sin(bob) * .018 * Math.min(1, Math.hypot(vx, vz)), P.z); cam.rotation.set(P.pitch, P.yaw, 0, "YXZ");
    const w = P.z < 0 ? "🍳 廚房・餐廳" : "客廳"; if (w !== whereTxt) { whereTxt = w; $("where").textContent = w; }
    renderer.render(scene, cam); requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__walk = P;   // 方便除錯 / 截圖
})();
