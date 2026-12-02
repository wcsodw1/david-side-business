/* ============================================================
   角色臉部 / 髮型（David 與 ARIES）：
   · 照著使用者提供的真人照片「看長相」手繪而成（程式繪製，照片本身不放進網站、不進 GitHub）
   · 頭型：高解析度（128×96）曲面，額頭、眉骨、眼窩、鼻樑 / 鼻頭、顴骨、嘴唇、下巴都有立體起伏
   · 臉部貼圖：2048×2048，眼睛（虹膜 / 瞳孔 / 反光 / 睫毛 / 雙眼皮）、眉毛（一根一根畫）、鼻影、嘴唇、雀斑…
   · 髮型：David 黑色短髮、瀏海斜斜帶過額頭；ARIES 深棕色長髮、通透的空氣瀏海、小耳環
   用法：Faces.apply(THREE, av, "david" | "aeris")  —— av 是 buildAvatar 做出來的人物
   ============================================================ */
(() => {
  "use strict";
  const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const gs = (x, s) => Math.exp(-(x * x) / (2 * s * s));
  const D2R = PI / 180;
  // 穿搭（參考使用者的照片）：David = 黑色短袖 T、淺色長褲、白色球鞋、銀色項鍊、黑框眼鏡；ARIES = 深灰寬鬆 T、深色寬褲、白球鞋
  const OPTS = {
    david: { blazer: 0x5f6a3c, shirt: 0x5f6a3c, pants: 0x5f6a3c, shoe: 0xf2f2f2, skin: 0xe0ac8a, hair: 0x14100e },
    guest: { blazer: 0x5a4636, shirt: 0x5a4636, pants: 0x34415a, shoe: 0xf2f2f2, skin: 0xf1d2ba, hair: 0x1a1210 },
    albert: { blazer: 0x1d1d22, shirt: 0x1d1d22, pants: 0x0f1013, shoe: 0x1a1a1c, skin: 0xd3a584, hair: 0x151210 },   // 訪客 AlbertYao（來看房的男生）：參考照片 —— 黑色立領長袖襯衫、深色長褲、黑短髮、笑容
    lyh: { blazer: 0x15161a, shirt: 0xf3f1ec, pants: 0x08090b, shoe: 0xf4f4f4, skin: 0xe4c2a4, hair: 0x121010 },   // 訪客 林彥宏：參考照片 —— 黑色飛行外套、白襯衫、黑長褲、白球鞋、黑短髮往上抓
    hammond: { blazer: 0xcfc6b4, shirt: 0xcfc6b4, pants: 0x3a3a3e, shoe: 0xf2f2f2, skin: 0xe8c3a8, hair: 0x7a5a3c },   // 訪客 Hammond：參考合照 —— 米色針織拉鍊 polo、深灰長褲、白球鞋、淺棕捲髮、小鬍子
    hgf: { blazer: 0xf1ead9, shirt: 0xf1ead9, pants: 0x5d7ea6, shoe: 0xf4f4f4, skin: 0xf1d3bd, hair: 0xa07d57 },   // Hammond 的女友：參考合照 —— 米白無袖感上衣、金色墜子項鍊、淺藍牛仔褲、白球鞋、淺棕長直髮、黑框大眼鏡
    agent: { blazer: 0x4b2a5e, shirt: 0xf4efe6, pants: 0x3f2350, shoe: 0x1a1216, skin: 0xe0ac8a, hair: 0x14100e },   // 房仲 David：布達佩斯大飯店禮賓員（紫色禮服）
    aeris: { blazer: 0xeab9c6, shirt: 0xeab9c6, pants: 0xeab9c6, shoe: 0xf2f2f2, skin: 0xf0cbb0, hair: 0x1c1210 },
  };
  const api = (window.Faces = { apply, opts: (who) => OPTS[who] });
  const cache = {};

  /* 兩個人的長相參數（單位：頭部座標 ux, uy ∈ [-1, 1]；ux 左右、uy 上下，眼睛線約在 uy = 0.06） */
  const SPEC = {
    david: {
      skin: "#e0ac8a", skinShade: "#b9805f", hair: "#14100e", hairHi: "#4a4039", lip: "#b87868", iris: "#2b1a10",
      W: 0.098, H: 0.122, D: 0.108, taper: 0.1, sq: 0.16, long: 0.05, chin: 0.009, brow: 0.0075, browY: 0.235, socket: 0.0048, eyeX: 0.385, eyeY: 0.05,
      noseH: 0.014, noseW: 1.0, cheek: 0.0035, lip3d: 0.0065, mouthY: -0.5,
      eye: { hw: 0.18, hh: 0.056, iris: 0.062, tilt: 0.0, crease: 0.35, lash: 0.4, liner: 0.8 },
      brows: { y: 0.215, inner: 0.15, outer: 0.64, thick: 0.055, arch: 0.006, slope: -0.01, color: "#15110f", n: 520 },
      mouth: { w: 0.22, up: 0.044, lo: 0.074, sad: 0.006 },
      nose: { w: 0.125, tipY: -0.2, shade: 0.2 }, stubble: 0.16, freckles: 0, blush: 0.05,
    },
    guest: {   // 訪客（女生）：參考照片 —— 瘦長臉、單眼皮細長眼、直瀏海、淡唇
      skin: "#f1d2ba", skinShade: "#d9ad94", hair: "#1a1210", hairHi: "#4a3a32", lip: "#c98b80", iris: "#2a1a12",
      W: 0.094, H: 0.12, D: 0.101, taper: 0.17, sq: 0, long: 0.04, chin: 0.005, brow: 0.003, browY: 0.285, socket: 0.002, eyeX: 0.38, eyeY: 0.04,
      noseH: 0.009, noseW: 0.78, cheek: 0.005, lip3d: 0.006, mouthY: -0.5,
      eye: { hw: 0.17, hh: 0.052, iris: 0.07, tilt: 0.0, crease: 0.15, lash: 0.55, liner: 0.35 },
      brows: { y: 0.215, inner: 0.19, outer: 0.58, thick: 0.03, arch: 0.008, slope: 0.0, color: "#241812", n: 200 },
      mouth: { w: 0.15, up: 0.034, lo: 0.07, sad: 0.002 },
      nose: { w: 0.09, tipY: -0.19, shade: 0.12 }, stubble: 0, freckles: 0, blush: 0.12,
    },
    albert: {   // 訪客 AlbertYao（男生）：參考 2 張臉書照片 —— 短黑髮＋整齊瀏海、臉頰飽滿、笑起來眼睛瞇成彎月、濃直眉、露牙的大笑
      skin: "#d3a584", skinShade: "#a87a5e", hair: "#151210", hairHi: "#463d36", lip: "#c08a7c", iris: "#241810", crop: true, smileFold: 0.16,
      W: 0.101, H: 0.121, D: 0.107, taper: 0.08, sq: 0.15, long: 0.04, chin: 0.008, brow: 0.0065, browY: 0.235, socket: 0.003, eyeX: 0.385, eyeY: 0.045,
      noseH: 0.012, noseW: 0.95, cheek: 0.008, lip3d: 0.005, mouthY: -0.5,
      eye: { hw: 0.2, hh: 0.044, iris: 0.05, tilt: -0.006, crease: 0.1, lash: 0.2, liner: 1.1, lowLid: -0.62 },
      brows: { y: 0.205, inner: 0.15, outer: 0.63, thick: 0.06, arch: 0.003, slope: 0.0, color: "#14100e", n: 520 },
      mouth: { w: 0.4, up: 0.028, lo: 0.05, sad: -0.13, open: 0.17 },
      nose: { w: 0.115, tipY: -0.2, shade: 0.16 }, stubble: 0.03, freckles: 0, blush: 0.14,
    },
    lyh: {   // 訪客 林彥宏：參考街拍照 —— 年輕男生、橢圓偏瘦的臉、顴骨與下顎線清楚、黑短髮頭頂有蓬度往前帶、直濃眉、雙眼皮、鼻樑挺、嘴唇淡淡微笑
      skin: "#e6c6aa", skinShade: "#bf957a", hair: "#121010", hairHi: "#463d36", lip: "#c3877a", iris: "#241810", crop: true, cropFront: 52, cropSide: 7, quiff: true,
      W: 0.089, H: 0.126, D: 0.102, taper: 0.2, sq: 0.22, long: 0.06, chin: 0.01, brow: 0.006, browY: 0.235, socket: 0.0035, eyeX: 0.38, eyeY: 0.05,
      noseH: 0.014, noseW: 0.85, cheek: 0.003, lip3d: 0.0058, mouthY: -0.52,
      eye: { hw: 0.17, hh: 0.058, iris: 0.064, tilt: 0.006, crease: 1, lash: 0.25, liner: 0.7 },
      brows: { y: 0.205, inner: 0.13, outer: 0.62, thick: 0.058, arch: 0.003, slope: -0.004, color: "#12100e", n: 520 },
      mouth: { w: 0.2, up: 0.038, lo: 0.062, sad: -0.014 },
      nose: { w: 0.1, tipY: -0.2, shade: 0.18 }, stubble: 0, freckles: 0, blush: 0.05,
    },
    hammond: {   // 訪客 Hammond：參考合照 —— 淺棕捲髮蓬鬆、灰藍綠眼、濃眉、小鬍子＋淡淡鬍渣、嘴角微笑
      skin: "#e8c3a8", skinShade: "#c09378", hair: "#7a5a3c", hairHi: "#b8925f", lip: "#c58b7a", iris: "#6f8f93", crop: true, cropFront: 56, quiff: true, moustache: 1,
      W: 0.095, H: 0.126, D: 0.104, taper: 0.14, sq: 0.2, long: 0.05, chin: 0.01, brow: 0.0068, browY: 0.235, socket: 0.0035, eyeX: 0.385, eyeY: 0.05,
      noseH: 0.014, noseW: 0.9, cheek: 0.004, lip3d: 0.0058, mouthY: -0.52,
      eye: { hw: 0.18, hh: 0.056, iris: 0.062, tilt: 0.004, crease: 0.9, lash: 0.22, liner: 0.6 },
      brows: { y: 0.205, inner: 0.13, outer: 0.62, thick: 0.064, arch: 0.004, slope: -0.003, color: "#4a3626", n: 520 },
      mouth: { w: 0.22, up: 0.036, lo: 0.06, sad: -0.02 },
      nose: { w: 0.105, tipY: -0.2, shade: 0.18 }, stubble: 0.1, freckles: 0, blush: 0.08,
    },
    hgf: {   // Hammond 的女友：參考合照 —— 淺棕長直髮、藍眼、黑框八角大眼鏡、雀斑、開心大笑（露牙）
      skin: "#f1d3bd", skinShade: "#d8ae96", hair: "#a07d57", hairHi: "#d1ad7c", lip: "#cf7f76", iris: "#6f93b0",
      W: 0.092, H: 0.118, D: 0.1, taper: 0.18, sq: 0, long: 0.035, chin: 0.005, brow: 0.0025, browY: 0.285, socket: 0.0025, eyeX: 0.375, eyeY: 0.04,
      noseH: 0.0085, noseW: 0.74, cheek: 0.007, lip3d: 0.0064, mouthY: -0.5,
      eye: { hw: 0.172, hh: 0.07, iris: 0.078, tilt: 0.012, crease: 0.8, lash: 0.7, liner: 0.4 },
      brows: { y: 0.215, inner: 0.19, outer: 0.58, thick: 0.03, arch: 0.01, slope: 0.0, color: "#8a6a48", n: 200 },
      mouth: { w: 0.28, up: 0.04, lo: 0.074, sad: -0.08, open: 0.2 },
      nose: { w: 0.09, tipY: -0.19, shade: 0.12 }, stubble: 0, freckles: 140, blush: 0.22,
    },
    aeris: {
      skin: "#f6dac8", skinShade: "#e0b4a0", hair: "#1c1210", hairHi: "#52403a", lip: "#dc8478", iris: "#24150e",
      W: 0.092, H: 0.119, D: 0.1, taper: 0.19, sq: 0, long: 0.035, chin: 0.005, brow: 0.0025, browY: 0.285, socket: 0.0025, eyeX: 0.37, eyeY: 0.04,
      noseH: 0.0085, noseW: 0.72, cheek: 0.006, lip3d: 0.0066, mouthY: -0.5,
      eye: { hw: 0.175, hh: 0.082, iris: 0.08, tilt: 0.02, crease: 1, lash: 1, liner: 0.6 },
      brows: { y: 0.215, inner: 0.19, outer: 0.58, thick: 0.02, arch: 0.012, slope: 0.0, color: "#2a1c16", n: 150 },
      mouth: { w: 0.15, up: 0.036, lo: 0.078, sad: -0.004 },
      nose: { w: 0.09, tipY: -0.19, shade: 0.12 }, stubble: 0, freckles: 0, blush: 0.3,
    },
  };

  const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const rnd = (a, b) => a + Math.random() * (b - a);
  // 可重現的亂數（每次開網站眼睫毛 / 雀斑位置都一樣）
  let seed = 7; const srand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const srnd = (a, b) => a + srand() * (b - a);

  /* ---------- 頭型 ---------- */
  function headGeometry(THREE, s) {
    const g = new THREE.SphereGeometry(1, 128, 96), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      let X = x * s.W, Y = y * s.H * (y < 0 ? 1 + (s.long || 0) * sm(0, -0.8, y) : 1), Z = z * s.D;
      const low = sm(-0.02, -1, y), w = sm(0.05, 0.55, z);
      X *= 1 - s.taper * Math.pow(low, 1.25);                                 // 下顎收窄
      X *= 1 + s.sq * gs(y + 0.52, 0.2) * sm(0.2, 0.7, Math.abs(x) + 0.3);     // 方一點的下顎線（David）
      Z *= 1 - 0.12 * low;
      if (z > 0) Z += s.chin * gs(x, 0.3) * gs(y + 0.86, 0.17);               // 下巴
      Z += w * s.brow * gs(y - s.browY, 0.1) * sm(0.85, 0.2, Math.abs(x));    // 眉骨
      for (const sx of [-1, 1]) {
        Z -= w * s.socket * gs(x - sx * s.eyeX, 0.19) * gs(y - s.eyeY, 0.11);   // 眼窩
        Z += w * s.cheek * gs(x - sx * 0.52, 0.24) * gs(y + 0.18, 0.2);          // 顴骨 / 蘋果肌
        Z += w * s.noseH * 0.42 * gs(x - sx * 0.13 * s.noseW, 0.06) * gs(y + 0.2, 0.065);   // 鼻翼
      }
      const prof = sm(0.14, -0.2, y) * (1 - sm(-0.2, -0.32, y));
      Z += w * s.noseH * prof * gs(x, 0.058 + 0.05 * sm(0.0, -0.2, y));        // 鼻樑
      Z += w * s.noseH * 0.4 * gs(x, 0.1) * gs(y + 0.2, 0.07);                  // 鼻頭
      Z += w * s.lip3d * gs(x, 0.21) * gs(y - s.mouthY - 0.02, 0.075);          // 嘴唇
      Z -= w * 0.0028 * gs(x, 0.035) * gs(y - s.mouthY - 0.11, 0.04);           // 人中
      Z -= w * 0.003 * gs(x, 0.2) * gs(y - s.mouthY + 0.14, 0.05);               // 下唇下方凹陷
      p.setXYZ(i, X, 0.085 + Y, Z);
      uv.setXY(i, z >= 0 ? 0.5 + x * 0.5 : 0.5 + (x < 0 ? -0.5 : 0.5), 0.5 + y * 0.5);   // 正面平面投影；背面用邊緣色
    }
    g.computeVertexNormals();
    return g;
  }

  /* ---------- 臉部貼圖 ---------- */
  function faceTexture(THREE, s) {
    const S = 2048, c = mk(S, S), g = c.getContext("2d");
    const X = (ux) => (ux + 1) * S / 2, Y = (uy) => (1 - uy) * S / 2, R = (u) => u * S / 2;
    // 底色：自然的膚色漸層（額頭亮、下巴與兩側稍暗）
    g.fillStyle = s.skin; g.fillRect(0, 0, S, S);
    let gr = g.createRadialGradient(X(0), Y(0.15), R(0.1), X(0), Y(0.1), R(1.0)); gr.addColorStop(0, "rgba(255,255,255,.10)"); gr.addColorStop(0.6, "rgba(255,255,255,0)"); gr.addColorStop(1, s.skinShade + "66"); g.fillStyle = gr; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 3500; i++) { g.fillStyle = `rgba(${srand() < 0.5 ? "255,235,220" : "120,70,50"},${srnd(0.015, 0.05)})`; g.beginPath(); g.arc(srnd(0, S), srnd(0, S), srnd(1, 3.5), 0, 7); g.fill(); }   // 皮膚細微顆粒
    const blob = (cx, cy, rx, ry, col, a) => { g.save(); g.translate(X(cx), Y(cy)); g.scale(1, ry / rx); const q = g.createRadialGradient(0, 0, 0, 0, 0, R(rx)); q.addColorStop(0, col.replace("A", a)); q.addColorStop(1, col.replace("A", 0)); g.fillStyle = q; g.beginPath(); g.arc(0, 0, R(rx), 0, 7); g.fill(); g.restore(); };
    // 腮紅 + 臉頰紅暈 + 額頭高光 + 眼窩淡影
    for (const sx of [-1, 1]) { blob(sx * 0.5, -0.16, 0.28, 0.2, "rgba(238,112,126,A)", s.blush); blob(sx * s.eyeX, s.eyeY + 0.02, 0.22, 0.13, "rgba(150,90,70,A)", 0.12); blob(sx * 0.62, -0.5, 0.2, 0.22, "rgba(120,70,50,A)", 0.1); }
    blob(0, 0.5, 0.35, 0.18, "rgba(255,248,240,A)", 0.1);
    if (s.smileFold) for (const sx of [-1, 1]) { blob(sx * 0.37, -0.3, 0.07, 0.2, "rgba(120,70,50,A)", s.smileFold); blob(sx * 0.5, -0.08, 0.16, 0.1, "rgba(255,240,225,A)", 0.14); }   // 笑紋 + 蘋果肌高光
    blob(0, -0.88, 0.3, 0.1, "rgba(130,80,60,A)", 0.14);   // 下巴下緣陰影

    // 鼻子：兩側鼻翼的陰影、鼻頭高光、鼻孔
    const nz = s.nose;
    for (const sx of [-1, 1]) {
      blob(sx * (nz.w * 0.62), (nz.tipY + 0.1) / 2, 0.05, 0.2, "rgba(105,55,40,A)", nz.shade + 0.1);
      blob(sx * nz.w * 0.95, nz.tipY - 0.01, 0.065, 0.045, "rgba(110,60,45,A)", nz.shade + 0.05);
      g.fillStyle = "rgba(60,25,20,.55)"; g.beginPath(); g.ellipse(X(sx * nz.w * 0.55), Y(nz.tipY - 0.055), R(0.034), R(0.017), sx * -0.3, 0, 7); g.fill();   // 鼻孔
    }
    blob(0, nz.tipY + 0.02, 0.06, 0.04, "rgba(255,240,225,A)", 0.09); blob(0, 0.0, 0.04, 0.18, "rgba(255,240,225,A)", 0.04); blob(0, nz.tipY - 0.09, 0.14, 0.05, "rgba(110,60,45,A)", 0.16);

    // 嘴唇
    const m = s.mouth, my = s.mouthY;
    const lipPath = (up) => {
      g.beginPath();
      if (up) { g.moveTo(X(-m.w), Y(my - m.sad)); g.bezierCurveTo(X(-m.w * 0.6), Y(my + m.up * 1.2), X(-m.w * 0.22), Y(my + m.up * 1.35), X(-m.w * 0.1), Y(my + m.up * 1.05)); g.quadraticCurveTo(X(0), Y(my + m.up * 0.7), X(m.w * 0.1), Y(my + m.up * 1.05)); g.bezierCurveTo(X(m.w * 0.22), Y(my + m.up * 1.35), X(m.w * 0.6), Y(my + m.up * 1.2), X(m.w), Y(my - m.sad)); g.quadraticCurveTo(X(0), Y(my - m.up * 0.15), X(-m.w), Y(my - m.sad)); }
      else { g.moveTo(X(-m.w), Y(my - m.sad)); g.quadraticCurveTo(X(0), Y(my - m.up * 0.15), X(m.w), Y(my - m.sad)); g.bezierCurveTo(X(m.w * 0.6), Y(my - m.lo * 1.15), X(m.w * 0.25), Y(my - m.lo * 1.3), X(0), Y(my - m.lo * 1.3)); g.bezierCurveTo(X(-m.w * 0.25), Y(my - m.lo * 1.3), X(-m.w * 0.6), Y(my - m.lo * 1.15), X(-m.w), Y(my - m.sad)); }
      g.closePath();
    };
    const op = m.open || 0;   // 張嘴笑（露出牙齒）：下唇往下移，中間畫口腔與牙齒
    if (op) {
      g.save(); g.beginPath(); g.moveTo(X(-m.w * 0.9), Y(my - m.sad)); g.quadraticCurveTo(X(0), Y(my - m.up * 0.15), X(m.w * 0.9), Y(my - m.sad)); g.quadraticCurveTo(X(0), Y(my - m.up * 0.15) + R(op) * 2.1, X(-m.w * 0.9), Y(my - m.sad)); g.closePath(); g.fillStyle = "#4a1d1b"; g.fill(); g.clip();
      g.fillStyle = "#f6f2ea"; g.fillRect(X(-m.w), Y(my - m.sad) - R(0.03), X(m.w) - X(-m.w), R(op) * 1.25 + R(0.03));
      g.fillStyle = "rgba(120,100,90,.35)"; for (const k of [-0.55, -0.28, 0, 0.28, 0.55]) g.fillRect(X(m.w * k) - R(0.0012), Y(my - m.sad) - R(0.03), R(0.0024), R(op) * 1.25 + R(0.03));   // 牙縫
      g.restore();
    }
    for (const up of [true, false]) {
      if (!up && op) { g.save(); g.translate(0, R(op) * 0.95); }
      lipPath(up); const lg = g.createLinearGradient(0, Y(my + m.up), 0, Y(my - m.lo)); lg.addColorStop(0, shade(s.lip, up ? -18 : -4)); lg.addColorStop(1, shade(s.lip, up ? -6 : 14)); g.fillStyle = lg; g.fill();
      if (!up && op) g.restore();
    }
    if (!op) { g.strokeStyle = "rgba(90,35,35,.7)"; g.lineWidth = R(0.007); g.lineCap = "round"; g.beginPath(); g.moveTo(X(-m.w), Y(my - m.sad)); g.quadraticCurveTo(X(0), Y(my - m.up * 0.15), X(m.w), Y(my - m.sad)); g.stroke(); }   // 唇縫
    blob(-0.02, my - m.lo * 0.6, 0.07, 0.03, "rgba(255,255,255,A)", 0.3);   // 下唇高光
    blob(0, my - m.lo * 1.55, 0.14, 0.04, "rgba(110,60,45,A)", 0.18);        // 下唇下方陰影
    for (const sx of [-1, 1]) blob(sx * (m.w + 0.025), my - m.sad, 0.035, 0.03, "rgba(100,45,40,A)", 0.3);   // 嘴角

    // 雀斑（ARIES）/ 鬍渣陰影（David）
    for (let i = 0; i < s.freckles; i++) {
      const cheek = srand() < 0.78, sx = srand() < 0.5 ? -1 : 1;
      const px = cheek ? sx * (0.42 + (srand() + srand() - 1) * 0.3) : (srand() + srand() - 1) * 0.1, py = cheek ? -0.08 + (srand() + srand() - 1) * 0.2 : 0.02 - srand() * 0.2;
      g.fillStyle = `rgba(${150 + Math.floor(srand() * 20)},${85 + Math.floor(srand() * 15)},50,${srnd(0.22, 0.6)})`; g.beginPath(); g.ellipse(X(px), Y(py), R(srnd(0.004, 0.011)), R(srnd(0.004, 0.009)), srand() * 3, 0, 7); g.fill();
    }
    if (s.stubble) for (let i = 0; i < 9000; i++) { const px = srnd(-0.8, 0.8), py = srnd(-1, -0.3); const inMouth = Math.abs(px) < m.w + 0.05 && Math.abs(py - my) < 0.1; if (inMouth) continue; const wgt = sm(-0.3, -0.85, py) * (Math.abs(px) < 0.75 ? 1 : 0.3) + gs(py - (my + 0.12), 0.08) * gs(px, 0.4) * 0.8; if (srand() > wgt) continue; g.fillStyle = `rgba(40,30,28,${s.stubble * srnd(0.4, 1)})`; g.fillRect(X(px), Y(py), 2, 2); }

    if (s.moustache) for (let i = 0; i < 2600; i++) { const px = srnd(-0.34, 0.34), py = my + 0.09 + srnd(-0.07, 0.05); if (srand() > gs(px, 0.22) * gs(py - (my + 0.1), 0.07)) continue; g.fillStyle = `rgba(92,66,42,${srnd(0.35, 0.85)})`; g.fillRect(X(px), Y(py), 2, 2); }   // 小鬍子（上唇上方一撮淺棕）

    // 眼睛
    const E = s.eye;
    for (const sx of [-1, 1]) drawEye(g, X, Y, R, sx, s, E);
    // 眉毛：一根一根畫
    const B = s.brows;
    for (const sx of [-1, 1]) {
      g.save(); g.strokeStyle = B.color;
      const cy = (t) => B.y + B.arch * Math.sin(PI * Math.pow(t, 0.8)) * 1.0 - B.slope * t * 4, cx = (t) => sx * (B.inner + (B.outer - B.inner) * t);
      const th = (t) => B.thick * (1 - 0.6 * t) * (0.6 + 0.4 * Math.sin(PI * clamp(t * 1.15, 0, 1)));
      g.globalAlpha = 0.2; g.lineCap = "round"; g.lineWidth = R(0.03); g.beginPath(); for (let k = 0; k <= 20; k++) { const t = k / 20; k ? g.lineTo(X(cx(t)), Y(cy(t))) : g.moveTo(X(cx(t)), Y(cy(t))); } g.stroke();
      for (let i = 0; i < B.n; i++) {
        const t = srand(), off = srnd(-0.5, 0.5) * th(t), x0 = cx(t), y0 = cy(t) + off, dir = sx * (0.5 + 0.9 * (1 - t) * (t < 0.5 ? 1 : 0.2)), len = srnd(0.025, 0.045);
        const ang = (t < 0.4 ? PI / 2 - 0.35 : 0.28) * (t < 0.4 ? 1 : 1);   // 眉頭向上、眉尾向外
        const dx = sx * Math.cos(t < 0.35 ? 1.1 : 0.25) * len, dy = Math.sin(t < 0.35 ? 1.1 : 0.25) * len * (t < 0.35 ? 1 : -0.4 + 0.5 * B.arch);
        g.globalAlpha = srnd(0.35, 0.85); g.lineWidth = srnd(1.2, 2.6) * (S / 2048); g.beginPath(); g.moveTo(X(x0), Y(y0)); g.lineTo(X(x0 + dx), Y(y0 + dy)); g.stroke();
      }
      g.restore();
    }
    const tex = new THREE.CanvasTexture(c); tex.anisotropy = 8; tex.encoding = THREE.sRGBEncoding; tex.needsUpdate = true;
    return tex;
  }
  function shade(hex, d) { const n = parseInt(hex.slice(1), 16), f = (v) => clamp(v + d, 0, 255); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }

  function drawEye(g, X, Y, R, sx, s, E) {
    const ex = sx * s.eyeX, ey = s.eyeY, N = 48, up = [], lo = [];
    for (let k = 0; k <= N; k++) {
      const t = k / N, x = ex + sx * (t * 2 - 1) * E.hw, tilt = E.tilt * (t - 0.5) * E.hw * 6, sn = Math.pow(Math.sin(PI * t), 0.85), bias = 1 + 0.18 * Math.sin(PI * (t - 0.1));
      up.push([x, ey + tilt + E.hh * sn * bias]); lo.push([x, ey + tilt - E.hh * (E.lowLid === undefined ? 0.55 : E.lowLid) * Math.pow(Math.sin(PI * t), 1.1)]);
    }
    const path = () => { g.beginPath(); up.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); for (let i = lo.length - 1; i >= 0; i--) g.lineTo(X(lo[i][0]), Y(lo[i][1])); g.closePath(); };
    // 眼窩陰影與雙眼皮折線
    g.save(); g.lineCap = "round";
    const crease = (off, a, wd) => { g.strokeStyle = `rgba(110,65,50,${a})`; g.lineWidth = R(wd); g.beginPath(); up.forEach(([x, y], i) => { const xx = x, yy = y + off * Math.sin(PI * clamp(i / N * 1.05, 0, 1)) + 0.012; i ? g.lineTo(X(xx), Y(yy)) : g.moveTo(X(xx), Y(yy)); }); g.stroke(); };
    if (E.crease >= 1) { crease(E.hh * 0.78, 0.55, 0.007); crease(E.hh * 0.92, 0.18, 0.016); } else { crease(E.hh * 0.62, 0.32 * E.crease, 0.005); }
    g.restore();
    // 眼白 + 虹膜（clip 在眼型裡）
    g.save(); path(); g.clip();
    let sc = g.createLinearGradient(0, Y(ey + E.hh), 0, Y(ey - E.hh)); sc.addColorStop(0, "#d9cfc6"); sc.addColorStop(0.45, "#f6f1ea"); sc.addColorStop(1, "#efe3dc"); g.fillStyle = sc; g.fillRect(X(ex - 0.3), Y(ey + 0.2), R(0.6), R(0.4));
    const ix = ex + sx * 0.005, iy = ey + E.hh * 0.05, ir = R(E.iris);
    let ig = g.createRadialGradient(X(ix), Y(iy + E.iris * 0.15), ir * 0.08, X(ix), Y(iy), ir);
    ig.addColorStop(0, shade(s.iris, 55)); ig.addColorStop(0.55, shade(s.iris, 15)); ig.addColorStop(0.9, shade(s.iris, -22)); ig.addColorStop(1, "#0c0705"); g.fillStyle = ig; g.beginPath(); g.arc(X(ix), Y(iy), ir, 0, 7); g.fill();
    g.strokeStyle = "rgba(15,8,5,.9)"; g.lineWidth = ir * 0.14; g.beginPath(); g.arc(X(ix), Y(iy), ir * 0.94, 0, 7); g.stroke();   // 虹膜外圈
    for (let i = 0; i < 40; i++) { const a = srand() * PI * 2, r0 = ir * 0.3, r1 = ir * srnd(0.6, 0.92); g.strokeStyle = `rgba(${srand() < 0.5 ? "20,10,5" : "170,120,80"},${srnd(0.12, 0.3)})`; g.lineWidth = 1.4; g.beginPath(); g.moveTo(X(ix) + Math.cos(a) * r0, Y(iy) + Math.sin(a) * r0); g.lineTo(X(ix) + Math.cos(a) * r1, Y(iy) + Math.sin(a) * r1); g.stroke(); }   // 虹膜紋路
    g.fillStyle = "#050302"; g.beginPath(); g.arc(X(ix), Y(iy), ir * 0.42, 0, 7); g.fill();   // 瞳孔
    g.fillStyle = "rgba(255,255,255,.95)"; g.beginPath(); g.ellipse(X(ix - sx * E.iris * 0.32), Y(iy + E.iris * 0.38), ir * 0.2, ir * 0.17, 0, 0, 7); g.fill();       // 主反光
    g.fillStyle = "rgba(255,255,255,.4)"; g.beginPath(); g.arc(X(ix + sx * E.iris * 0.3), Y(iy - E.iris * 0.3), ir * 0.09, 0, 7); g.fill();
    const sh = g.createLinearGradient(0, Y(ey + E.hh * 1.1), 0, Y(ey - E.hh * 0.1)); sh.addColorStop(0, "rgba(40,20,15,.6)"); sh.addColorStop(0.5, "rgba(40,20,15,.12)"); sh.addColorStop(1, "rgba(40,20,15,0)"); g.fillStyle = sh; g.fillRect(X(ex - 0.3), Y(ey + 0.2), R(0.6), R(0.4));   // 上眼皮落在眼球上的影子
    g.restore();
    // 內眼角淚阜、下眼瞼、上眼線與睫毛
    g.fillStyle = "rgba(205,110,105,.7)"; g.beginPath(); g.ellipse(X(ex - sx * E.hw * 0.95), Y(ey - E.hh * 0.05), R(0.014), R(0.011), 0, 0, 7); g.fill();
    g.strokeStyle = "rgba(150,85,70,.55)"; g.lineWidth = R(0.0045); g.beginPath(); lo.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.stroke();
    g.strokeStyle = "rgba(20,10,8,.95)"; g.lineCap = "round"; g.lineWidth = R(0.011 * (0.5 + E.liner)); g.beginPath(); up.forEach(([x, y], i) => { const w0 = i / N; i ? g.lineTo(X(x), Y(y + 0.002)) : g.moveTo(X(x), Y(y + 0.002)); }); g.stroke();
    g.lineWidth = R(0.007 * (0.5 + E.liner)); g.beginPath(); for (let i = Math.floor(N * 0.55); i <= N; i++) { const [x, y] = up[i]; const ox = sx * (i / N - 0.55) * 0.05; i === Math.floor(N * 0.55) ? g.moveTo(X(x), Y(y + 0.003)) : g.lineTo(X(x + ox), Y(y + 0.006 + (i / N - 0.55) * 0.012)); } g.stroke();   // 眼尾線
    const nl = Math.floor(22 * E.lash) + 10;
    for (let i = 0; i < nl; i++) {
      const t = 0.12 + 0.88 * (i / (nl - 1)), k = Math.round(t * N), [x, y] = up[k], len = srnd(0.018, 0.034) * (0.6 + E.lash * 0.7) * (0.6 + 0.6 * t), ang = (PI / 2 - 0.15) + sx * -(0.2 + t * 0.9) * -1;
      g.strokeStyle = `rgba(20,10,8,${srnd(0.55, 0.95)})`; g.lineWidth = srnd(1.6, 3) * (X(1) / 1024); g.beginPath(); g.moveTo(X(x), Y(y)); g.lineTo(X(x) + sx * Math.cos(0.9 - t * 0.5) * R(len) * 0.9, Y(y) - Math.sin(0.9 - t * 0.5) * R(len) * 1.1 + (srand() - 0.5) * 2); g.stroke();
    }
  }

  /* ---------- 頭髮 ---------- */
  function strandTexture(THREE, base, hi, opts = {}) {
    const W = 1024, H = 1024, c = mk(W, H), g = c.getContext("2d");
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) { const x = srnd(0, W), l = srnd(120, 520), y = srnd(-100, H); g.strokeStyle = `${srand() < 0.35 ? hi : "#000"}`; g.globalAlpha = srnd(0.05, 0.22); g.lineWidth = srnd(1, 3); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + srnd(-10, 10), y + l * 0.3, x + srnd(-14, 14), y + l * 0.7, x + srnd(-10, 10), y + l); g.stroke(); }
    g.globalAlpha = 1;
    if (opts.sheen) { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, "rgba(255,255,255,0)"); q.addColorStop(opts.sheen, "rgba(255,255,255,.16)"); q.addColorStop(Math.min(1, opts.sheen + 0.12), "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(0, 0, W, H); }
    if (opts.part) { g.strokeStyle = "rgba(10,6,4,.9)"; g.lineWidth = 7; g.beginPath(); g.moveTo(W * opts.part, H); g.lineTo(W * opts.part, H * 0.74); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.encoding = THREE.sRGBEncoding; return t;
  }
  function capGeometry(THREE, s, thMax, kFn) {
    const g = new THREE.SphereGeometry(1, 128, 80), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), th = Math.acos(clamp(y, -1, 1)), ph = Math.atan2(z, -x), a0 = ph - PI / 2, A = Math.atan2(Math.sin(a0), Math.cos(a0));
      const tm = thMax(A), t2 = Math.min(th, tm), k = kFn(t2, A, th > tm);
      p.setXYZ(i, -Math.cos(ph) * Math.sin(t2) * s.W * k, 0.085 + Math.cos(t2) * s.H * k, Math.sin(ph) * Math.sin(t2) * s.D * k);
    }
    g.computeVertexNormals(); return g;
  }
  const lerpTab = (tab, v) => { for (let i = 1; i < tab.length; i++) if (v <= tab[i][0]) { const [a, b] = [tab[i - 1], tab[i]]; return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0]); } return tab[tab.length - 1][1]; };

  function davidHair(THREE, s) {
    const grp = new THREE.Group(), tex = strandTexture(THREE, s.hair, s.hairHi, { sheen: 0.16 });
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.04, side: THREE.DoubleSide, envMapIntensity: 0.6 });
    // 底層髮片：額頭上緣到耳朵上緣、後面到髮際線
    const line = (s.crop ? [[0, (s.cropFront || 63) + 3], [0.45, (s.cropFront || 63) + 4], [1.0, 74 - (s.cropSide || 0)], [1.45, 78 - (s.cropSide || 0)], [2.0, 96 - (s.cropSide || 0)], [3.2, 130]] : [[0, 56], [0.45, 59], [1.0, 70], [1.45, 86], [2.0, 106], [3.2, 140]]).map(([a, d]) => [a, d * D2R]);
    const thMax = (A) => lerpTab(line, Math.abs(A));
    const kF = (t, A, col) => 1.03 + 0.012 * sm(1.0, 2.8, Math.abs(A)) + 0.03 * sm(1.0, 0.15, t) + (col ? -0.01 : 0);
    const cap = new THREE.Mesh(capGeometry(THREE, s, thMax, kF), mat); cap.castShadow = true; grp.add(cap);
    // 髮束：從頭頂中分線出發，往兩側帶開，髮尾落在額角與耳朵上方（一綹一綹疊起來，才有真的頭髮質感）
    const P = (A, th, k) => new THREE.Vector3(Math.sin(A) * Math.sin(th) * s.W * k, 0.085 + Math.cos(th) * s.H * k, Math.cos(A) * Math.sin(th) * s.D * k);
    const m = 11;
    for (const sx of [-1, 1]) for (let i = 0; i < m; i++) {
      const t = i / (m - 1), Ae = sx * (0.35 + t * 1.35), the = lerpTab(line, Math.abs(Ae)) - 0.03 - 0.02 * (1 - t), As = sx * (0.2 + 0.35 * t), ths = (32 + 24 * t) * D2R, pts = [];
      for (let f = 0; f <= 1.001; f += 0.2) { const A = As + (Ae - As) * Math.pow(f, 0.85) + sx * 0.05 * Math.sin(f * 6 + i), th = ths + (the - ths) * f; pts.push(P(A, th, 1.05 + 0.045 * Math.sin(Math.PI * Math.min(1, f * 1.05)) + 0.012 * (i % 3))); }
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, 0.0085 + 0.0012 * (i % 2), 6, false), mat); tube.castShadow = true; grp.add(tube);
    }
    if (s.crop) for (let i = 0; i < 15; i++) {   // 短瀏海：從頭頂往前額帶下來，髮尾在額頭上緣一排（參考照片）
      const t = i / 14, Ae = (t - 0.5) * 1.95, the = ((s.cropFront || 63) + 5 * Math.abs(Ae) + srnd(-2, 2)) * D2R, ths = 16 * D2R, As = Ae * 0.15, pts = [];
      for (let f = 0; f <= 1.001; f += 0.2) { const A = As + (Ae - As) * f, th = ths + (the - ths) * f; pts.push(P(A, th, 1.06 + 0.04 * Math.sin(Math.PI * Math.min(1, f * 1.05)) + 0.012 * (i % 3))); }
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.0105, 6, false), mat); tube.castShadow = true; grp.add(tube);
    }
    if (s.quiff) {   // 頭頂的蓬度：一排往前上方帶的髮束（參考照片裡抓出來的層次），再加幾綹落在額角
      for (let i = 0; i < 13; i++) {
        const t = i / 12, A = (t - 0.5) * 1.5 + srnd(-0.05, 0.05), pts = [];
        for (const [th, k] of [[26, 1.06], [36, 1.13], [46, 1.17], [54, 1.15]]) pts.push(P(A * (th < 40 ? 0.7 : 1), th * D2R, k + srnd(-0.01, 0.015)));
        const tb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.0105, 6, false), mat); tb.castShadow = true; grp.add(tb);
      }
      for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
        const A = sx * (0.85 + i * 0.22), pts = [P(A * 0.5, 30 * D2R, 1.09), P(A * 0.8, 48 * D2R, 1.12), P(A, (62 + i * 4) * D2R, 1.08)];
        const tb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.0105, 6, false), mat); tb.castShadow = true; grp.add(tb);
      }
    }
    return grp;
  }

  // 訪客（女生）：深色直瀏海、低髻、米色棒球帽（紫色刺繡）
  function guestHair(THREE, s) {
    const grp = new THREE.Group(), hm = new THREE.MeshStandardMaterial({ color: 0x120c0a, roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
    const shell = (phi0, phi1, th0, th1, k) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 14, phi0, phi1 - phi0, th0, th1 - th0), hm); m.scale.set(s.W * k, s.H * k, s.D * k); m.position.y = 0.085; m.castShadow = true; grp.add(m); return m; };
    shell(PI / 2 - 1.05, PI / 2 + 1.05, 0.7, 1.43, 1.09);          // 直瀏海：額頭一整排，遮到眉毛
    shell(PI * 0.78, PI * 2.22, 0.5, 2.0, 1.07);                     // 側邊與後腦的頭髮（蓋住耳朵上緣）
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.05, 18, 14), hm); bun.position.set(0, 0.075, -s.D * 1.1 - 0.03); bun.scale.set(1, 0.9, 0.9); grp.add(bun);   // 低髻
    for (const [x, y, z, r] of [[-0.075, 0.03, -0.075, 0.5], [0.07, 0.025, -0.08, -0.4]]) { const st = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.07, 4, 8), hm); st.position.set(x, y, z); st.rotation.z = r; grp.add(st); }   // 垂下的碎髮
    // 棒球帽
    const capM = new THREE.MeshStandardMaterial({ color: 0xa8957a, roughness: 0.9 });
    const crown = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 18, 0, PI * 2, 0, PI / 2), capM); crown.scale.set(s.W * 1.1, s.H * 0.9, s.D * 1.12); crown.position.set(0, 0.122, -0.004); crown.rotation.x = -0.12; crown.castShadow = true; grp.add(crown);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.108, 0.006, 30, 1, false, -PI / 2, PI), capM); brim.position.set(0, 0.137, s.D * 0.78); brim.rotation.x = 0.16; brim.scale.set(0.9, 1, 1.05); brim.castShadow = true; grp.add(brim);
    const ec = document.createElement("canvas"); ec.width = 256; ec.height = 96; const eg = ec.getContext("2d"); eg.strokeStyle = "#7a3fd1"; eg.lineWidth = 7; eg.lineCap = "round"; eg.beginPath(); eg.moveTo(30, 40); for (let x = 30; x < 226; x += 14) eg.lineTo(x + 7, 30 + (x % 28 ? 22 : 8)); eg.stroke(); eg.beginPath(); eg.moveTo(40, 74); eg.quadraticCurveTo(128, 56, 220, 76); eg.stroke();
    const emb = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.026), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(ec), transparent: true })); emb.position.set(0, 0.185, s.D * 1.12 * 0.86); emb.rotation.x = -0.42; grp.add(emb);   // 帽子上的紫色刺繡
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.013, 0.004), new THREE.MeshStandardMaterial({ color: 0x8a8a84, roughness: 0.8 })); strap.position.set(0, 0.14, -s.D * 1.12 - 0.012); grp.add(strap);   // 帽子後面的調節帶
    return grp;
  }
  function aerisHair(THREE, s) {
    const grp = new THREE.Group(), tex = strandTexture(THREE, s.hair, s.hairHi, { sheen: 0.14, part: 0.25 - 0.06 / (2 * PI) });
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.04, side: THREE.DoubleSide, envMapIntensity: 0.6 });
    const P = (A, th, k) => new THREE.Vector3(Math.sin(A) * Math.sin(th) * s.W * k, 0.085 + Math.cos(th) * s.H * k, Math.cos(A) * Math.sin(th) * s.D * k);
    const ribbon = (pts, w0, seg = 36, taper = 0.55) => {   // 沿著曲線的扁平髮片：寬度往髮尾漸細，面朝外
      const cur = new THREE.CatmullRomCurve3(pts), ps = cur.getPoints(seg), pos = [], uv = [], idx = [], c0 = new THREE.Vector3(0, 0.085, 0);
      for (let k = 0; k < ps.length; k++) {
        const f = k / (ps.length - 1), T = cur.getTangent(f), n = ps[k].clone().sub(c0).normalize(), sd = new THREE.Vector3().crossVectors(T, n).normalize(), w = w0 * (1 - taper * Math.pow(f, 1.6)) * 0.5;
        pos.push(ps[k].x - sd.x * w, ps[k].y - sd.y * w, ps[k].z - sd.z * w, ps[k].x + sd.x * w, ps[k].y + sd.y * w, ps[k].z + sd.z * w); uv.push(0, f * 2, 1, f * 2);
        if (k) { const a = (k - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat); m.castShadow = true; grp.add(m); return m;
    };
    // 頭頂髮片：中分，兩側蓋住太陽穴與耳朵上緣，後面到頸後
    const line = [[0, 50], [0.7, 58], [1.2, 88], [1.8, 112], [2.6, 140], [3.2, 152]].map(([a, d]) => [a, d * D2R]);
    const cap = new THREE.Mesh(capGeometry(THREE, s, (A) => lerpTab(line, Math.abs(A)), (t, A, col) => 1.05 + 0.03 * sm(1.0, 0.2, t) + (col ? -0.012 : 0)), mat); cap.castShadow = true; grp.add(cap);
    // 後面的長髮：貼著後腦與脖子垂到背上（波浪）
    const nA = 90, nT = 30, pos = [], uvs = [], idx = [];
    for (let ia = 0; ia <= nA; ia++) for (let it = 0; it <= nT; it++) {
      const f = ia / nA, a = (96 + f * 168) * D2R, t = it / nT, wave = Math.sin(a * 9 + t * 6) * 0.012 * t, bot = -0.4 + 0.04 * Math.sin(a * 4) - 0.02 * Math.abs(Math.cos(a)), y = 0.1 + (bot - 0.1) * t;
      const rx = 0.106 + 0.07 * sm(0.0, 1, t) + wave, rz = 0.1 + 0.075 * sm(0.0, 1, t) + wave;
      pos.push(Math.sin(a) * rx, y, Math.cos(a) * rz - 0.01 * t); uvs.push(f * 3, 1 - t);
    }
    for (let ia = 0; ia < nA; ia++) for (let it = 0; it < nT; it++) { const a = ia * (nT + 1) + it, b = a + nT + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const bg = new THREE.BufferGeometry(); bg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2)); bg.setIndex(idx); bg.computeVertexNormals();
    const back = new THREE.Mesh(bg, mat); back.castShadow = true; back.userData.soft = "curtain"; grp.add(back);
    // 臉兩側的長髮束：從頭頂中分線 → 沿著頭皮到太陽穴 → 垂過肩膀落在胸前（一綹一綹，有波浪）
    const nL = 12;
    for (const sx of [-1, 1]) for (let i = 0; i < nL; i++) {
      const u = i / (nL - 1), pts = [];
      const As = sx * (0.05 + 0.1 * u), ths = (12 + 8 * u) * D2R, At = sx * (1.18 + 0.28 * u), tht = (96 + 6 * (1 - u)) * D2R;
      for (let f = 0; f <= 1.001; f += 0.25) pts.push(P(As + (At - As) * Math.pow(f, 0.8), ths + (tht - ths) * Math.pow(f, 0.9), 1.07 + 0.03 * Math.sin(Math.PI * f) + 0.01 * (i % 3)));
      const th = pts[pts.length - 1], w = (k) => Math.sin(i * 1.9 + k * 2.2) * 0.013;
      pts.push(new THREE.Vector3(sx * (Math.abs(th.x) + 0.012), th.y - 0.05, th.z * 0.9 + 0.014));
      pts.push(new THREE.Vector3(sx * (0.128 + 0.012 * u + w(1)), -0.06, 0.092 + 0.01 * u));
      const L = -0.3 - 0.11 * (((i * 37) % 10) / 10), fl = 0.012 + 0.03 * (((i * 53) % 10) / 10);   // 長短不一的層次、髮尾往外翹
      pts.push(new THREE.Vector3(sx * (0.138 + 0.014 * u + w(2)), -0.17 + 0.02 * (L + 0.3), 0.118 + 0.01 * u));
      pts.push(new THREE.Vector3(sx * (0.142 + 0.016 * u + w(3) + 0.4 * fl), L * 0.8, 0.124 + 0.008 * u));
      pts.push(new THREE.Vector3(sx * (0.145 + 0.016 * u + w(4) + fl), L, 0.122 + 0.012 * (i % 3)));
      ribbon(pts, 0.05 + 0.005 * (i % 2), 40, 0.8).userData.soft = "ribbon";   // 會飄的髮束
    }
    // 通透的空氣瀏海：從中分線往兩側帶開，髮尾落在眉毛到顴骨之間（細髮絲，看得到額頭）
    const nB = 17;
    for (const sx of [-1, 1]) for (let i = 0; i < nB; i++) {
      const u = i / (nB - 1), As = sx * 0.03, Am = sx * (0.35 + 0.25 * u), Ae = sx * (0.7 + 0.35 * u), pts = [];
      pts.push(P(As, 18 * D2R, 1.06)); pts.push(P(Am, (52 + 8 * u) * D2R, 1.07)); pts.push(P(Ae * 0.9, (74 + 8 * u) * D2R, 1.075)); pts.push(P(Ae, (92 + 18 * u) * D2R, 1.06 - 0.01 * u));
      ribbon(pts, 0.015, 22, 0.8);
    }
    return grp;
  }

  /* ----- 軟髮物理：長髮會受重力下垂、跟著頭部移動慢半拍地搖擺（躺下時髮尾會落向地面）----- */
  const rigs = []; let rafId = 0;
  function softHair(THREE, head, hair) {
    const parts = [];
    hair.traverse((m) => {
      if (!m.isMesh || !m.userData.soft) return;
      const pos = m.geometry.attributes.position, uv = m.geometry.attributes.uv, curtain = m.userData.soft === "curtain", w = new Float32Array(pos.count);
      for (let i = 0; i < pos.count; i++) { const t = curtain ? 1 - uv.getY(i) : uv.getY(i) / 2; w[i] = curtain ? Math.pow(clamp((t - 0.12) / 0.88, 0, 1), 1.5) : Math.pow(clamp((t - 0.5) / 0.5, 0, 1), 1.4); }
      parts.push({ pos, base: pos.array.slice(), w });
    });
    if (!parts.length) return;
    rigs.push({ head, parts, o: new THREE.Vector3(), v: new THREE.Vector3(), last: new THREE.Vector3(), has: false, p: new THREE.Vector3(), q: new THREE.Quaternion(), sc: new THREE.Vector3(), THREE });
    if (!rafId) rafId = requestAnimationFrame(stepHair);
  }
  let lastT = 0;
  function stepHair(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000)); lastT = now;
    for (let r = rigs.length - 1; r >= 0; r--) {
      const R = rigs[r], T = R.THREE; let top = R.head; while (top.parent) top = top.parent;
      if (!top.isScene) { rigs.splice(r, 1); continue; }   // 角色已不在場景裡
      R.head.updateWorldMatrix(true, false); R.head.matrixWorld.decompose(R.p, R.q, R.sc);
      if (R.has) R.o.sub(R.p.clone().sub(R.last)); R.has = true; R.last.copy(R.p);   // 頭動了，髮絲留在原地 → 相對往後拖
      const K = 70, C = 7.5; R.v.addScaledVector(R.o, -K * dt).addScaledVector(R.v, -C * dt); R.o.addScaledVector(R.v, dt);
      if (R.o.length() > 0.14) R.o.setLength(0.14);
      const qi = R.q.clone().invert(), gl = new T.Vector3(0, -1, 0).applyQuaternion(qi), ol = R.o.clone().applyQuaternion(qi);
      const dx = (gl.x - 0) * 0.42 + ol.x * 1.7, dy = (gl.y + 1) * 0.42 + ol.y * 1.7, dz = gl.z * 0.42 + ol.z * 1.7;
      for (const P of R.parts) {
        const a = P.pos.array, b = P.base, w = P.w;
        for (let i = 0, n = w.length; i < n; i++) {
          const k = w[i]; if (k < 0.002) continue; const j = i * 3, sw = Math.sin(now / 1100 + b[j] * 22 + b[j + 2] * 9) * 0.006 * k;
          a[j] = b[j] + dx * k + sw; a[j + 1] = b[j + 1] + dy * k; a[j + 2] = b[j + 2] + dz * k + sw * 0.6;
        }
        P.pos.needsUpdate = true;
      }
    }
    rafId = rigs.length ? requestAnimationFrame(stepHair) : 0;
  }

  function apply(THREE, av, who) {
    if (!av || !av.head || av.faceDone) return av;
    const AG = who === "agent"; if (AG) who = "david";   // 房仲：臉同 David，衣服換成紫色禮服
    const s = SPEC[who]; if (!s) return av;
    const C = cache[who] || (cache[who] = {});
    if (!C.geo) { seed = 11; C.geo = headGeometry(THREE, s); C.tex = faceTexture(THREE, s); C.mat = new THREE.MeshStandardMaterial({ map: C.tex, roughness: 0.52, metalness: 0, envMapIntensity: 0.5 }); }
    const head = av.head;
    head.children.slice().forEach((m) => { m.visible = false; });   // 把舊的簡易五官與頭髮藏起來
    const face = new THREE.Mesh(C.geo, C.mat); face.castShadow = true; head.add(face);
    head.position.y -= 0.016;   // 頭稍微往下，脖子不會太長
    if (av.torso) av.torso.children.forEach((m) => { if (m.isMesh && m.geometry && m.geometry.parameters && m.geometry.parameters.radiusTop === 0.052) m.material = new THREE.MeshStandardMaterial({ color: new THREE.Color(shade(s.skin, -16)), roughness: 0.6 }); });
    const skinM = new THREE.MeshStandardMaterial({ color: new THREE.Color(shade(s.skin, -14)), roughness: 0.6 });
    for (const sx of [-1, 1]) { const ear = new THREE.Mesh(new THREE.SphereGeometry(0.02, 14, 10), skinM); ear.position.set(sx * (s.W - 0.002), 0.075, -0.004); ear.scale.set(0.5, 1.15, 0.85); head.add(ear); }
    seed = 23;
    const hair = who === "david" || who === "albert" || who === "lyh" || who === "hammond" ? davidHair(THREE, s) : who === "guest" ? guestHair(THREE, s) : aerisHair(THREE, s); head.add(hair); if (who === "aeris" || who === "hgf") softHair(THREE, head, hair);   // hgf（Hammond 的女友）用長髮
    const silver = new THREE.MeshStandardMaterial({ color: 0xd8dce2, roughness: 0.25, metalness: 0.9 });
    if (who === "guest") for (const sx of [-1, 1]) { const gold = new THREE.MeshStandardMaterial({ color: 0xd8b25a, roughness: 0.25, metalness: 0.9 }); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.0017, 8, 24), gold); ring.position.set(sx * (s.W + 0.003), 0.055, -0.004); ring.rotation.y = PI / 2; head.add(ring); }   // 小金圈耳環
    if (who === "aeris" || who === "hgf") for (const sx of [-1, 1]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0016, 8, 28), silver); ring.position.set(sx * (s.W + 0.004), 0.028, -0.004); ring.rotation.y = PI / 2; head.add(ring); }   // 小耳環
    if (who === "david" || who === "hgf") {   // 黑框眼鏡（hgf 的是大一點的八角框）
      const rr = (w, h, r) => { const sh = new THREE.Shape(), x = -w / 2, y = -h / 2; sh.moveTo(x + r, y); sh.lineTo(x + w - r, y); sh.quadraticCurveTo(x + w, y, x + w, y + r); sh.lineTo(x + w, y + h - r); sh.quadraticCurveTo(x + w, y + h, x + w - r, y + h); sh.lineTo(x + r, y + h); sh.quadraticCurveTo(x, y + h, x, y + h - r); sh.lineTo(x, y + r); sh.quadraticCurveTo(x, y, x + r, y); return sh; };
      const outer = rr(0.052, 0.036, 0.0135); outer.holes.push(rr(0.0455, 0.0295, 0.0105));
      const fg = new THREE.ExtrudeGeometry(outer, { depth: 0.0045, bevelEnabled: false }), frameM = new THREE.MeshStandardMaterial({ color: 0x0c0c0f, roughness: 0.3, metalness: 0.2 });
      const lensM = new THREE.MeshStandardMaterial({ color: 0xdfe9f2, roughness: 0.05, transparent: true, opacity: 0.1, depthWrite: false });
      const gy = 0.094, gz = 0.112;
      for (const sx of [-1, 1]) {
        const fr = new THREE.Mesh(fg, frameM); fr.position.set(sx * 0.0345, gy, gz); head.add(fr);
        const ln = new THREE.Mesh(new THREE.PlaneGeometry(0.046, 0.03), lensM); ln.position.set(sx * 0.0345, gy, gz + 0.002); head.add(ln);
        const dx = sx * (s.W - 0.002) - sx * 0.0605, dz = -0.004 - gz, len = Math.hypot(dx, dz), tp = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.004, len), frameM);
        tp.position.set(sx * 0.0605 + dx / 2, gy + 0.004, gz + dz / 2); tp.rotation.y = Math.atan2(dx, dz); head.add(tp);   // 鏡腳
      }
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.005, 0.005), frameM); br.position.set(0, gy + 0.008, gz + 0.002); head.add(br);   // 鼻樑架
    }
    if (who === "david" && !AG && av.torso) { const chain = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.0035, 6, 48), silver); chain.position.set(0, 0.6, 0.008); chain.rotation.x = PI / 2 + 0.25; av.torso.add(chain); }   // 銀色項鍊
    if (who === "aeris" && av.torso) for (const [rad, y, tilt] of [[0.064, 0.6, 0.22], [0.05, 0.575, 0.5]]) { const ch = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.0016, 6, 48), silver); ch.position.set(0, y, 0.01); ch.rotation.x = PI / 2 + tilt; av.torso.add(ch); }   // 細銀項鍊（兩條）
    // 亞麻睡衣：David 橄欖綠、ARIES 粉色；長袖、翻領、木釦、寬褲
    try {
      const base = who === "david" ? "#5f6a3c" : who === "guest" ? "#53402f" : who === "albert" ? "#1d1d22" : who === "lyh" ? "#15161a" : who === "hammond" ? "#cfc6b4" : who === "hgf" ? "#f1ead9" : "#eab9c6", trimC = who === "david" ? 0x5a6537 : 0xf8ecd8, baseC = AG ? "#4b2a5e" : base, GU = who === "guest" || who === "albert" || who === "lyh" || who === "hammond" || who === "hgf";
      const cv = document.createElement("canvas"); cv.width = 128; cv.height = 128; const g = cv.getContext("2d");
      g.fillStyle = AG ? "#4b2a5e" : base; g.fillRect(0, 0, 128, 128);
      for (let k = 0; k < 900; k++) { g.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,.10)" : "rgba(0,0,0,.09)"; if (k % 2) g.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 10, 1); else g.fillRect(Math.random() * 128, Math.random() * 128, 1, 1 + Math.random() * 10); }   // 亞麻織紋
      const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 4;
      if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
      const linen = (m, rx, ry) => { if (!m || !m.isMeshStandardMaterial) return; const tt = tex.clone(); tt.needsUpdate = true; tt.repeat.set(rx, ry); m.map = tt; m.color.set(0xffffff); m.roughness = 0.95; m.needsUpdate = true; };
      const top = av.torso.children.find((m) => m.isMesh && m.geometry && m.geometry.type === "LatheGeometry");
      if (top) linen(top.material, 4, 3);                                                   // 上衣 + 袖子共用同一材質
      if (who === "lyh" && top) { const jm = top.material; jm.map = null; jm.color.set(0x07080a); jm.roughness = 1; jm.metalness = 0; jm.envMapIntensity = 0.04; jm.needsUpdate = true; }   // 飛行外套：光滑尼龍，不要針織紋
      if (!GU) linen(av.legL.hip.children[1] && av.legL.hip.children[1].material, 3, 3);              // 褲子
      // 袖子 / 褲管改成長版寬鬆：前臂用上衣材質、褲管加粗
      const clothMat = top && top.material;
      for (const arm of [av.armL, av.armR]) { arm.el.children.forEach((m) => { if (m.isMesh && m.geometry.type === "CylinderGeometry" && m.geometry.parameters.height > 0.2) { m.material = clothMat; m.scale.set(1.12, 1, 1.12); } }); arm.sh.children.forEach((m) => { if (m.isMesh) m.scale.multiplyScalar(1.06); }); }
      if (!GU) for (const lg of [av.legL, av.legR]) { lg.hip.children.forEach((m) => { if (m.isMesh && m.geometry.type !== "SphereGeometry") m.scale.set(1.18, 1, 1.18); }); lg.knee.children.forEach((m) => { if (m.isMesh && m.geometry.type === "CylinderGeometry") m.scale.set(1.3, 1, 1.3); }); }
      const trim = new THREE.MeshStandardMaterial({ color: trimC, roughness: 0.7 });
      const wood = new THREE.MeshStandardMaterial({ color: 0xc89a62, roughness: 0.6 });
      // 翻領（兩片，向外斜）
      if (!GU) for (const sx of [-1, 1]) { const lp = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.12, 0.012), trim); lp.position.set(sx * 0.052, 0.5, 0.135); lp.rotation.z = -sx * 0.5; lp.rotation.y = -sx * 0.35; lp.rotation.x = -0.12; av.torso.add(lp); }
      // 木釦（David 4 顆、ARIES 2 顆）
      const nB = GU || AG ? 0 : who === "david" ? 4 : 2;
      for (let i = 0; i < nB; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.006, 12), wood); b.rotation.x = PI / 2; b.position.set(0, 0.4 - i * 0.1, 0.14); av.torso.add(b); }
      if (who === "aeris") { for (const sx of [-1, 1]) { const pl = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.3, 0.004), trim); pl.position.set(sx * 0.02, 0.33, 0.141); av.torso.add(pl); } }   // 前襟奶油色滾邊
      if (AG && av.torso) {   // 禮賓員：灰背心、白襯衫、黑領結、紫色西裝外套鎖紅褐滾邊、金釦
        const mk = (c, r) => new THREE.MeshStandardMaterial({ color: c, roughness: r || 0.7 });
        const put = (w, h, d, c, x, y, z, rz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mk(c)); m.position.set(x, y, z); if (rz) m.rotation.z = rz; av.torso.add(m); return m; };
        put(0.13, 0.27, 0.008, 0xa9a6b0, 0, 0.33, 0.143);          // 灰色背心
        put(0.075, 0.12, 0.008, 0xf6f1e8, 0, 0.5, 0.145);          // 白襯衫胸前
        put(0.03, 0.022, 0.012, 0x15111a, -0.019, 0.565, 0.152, 0.12); put(0.03, 0.022, 0.012, 0x15111a, 0.019, 0.565, 0.152, -0.12); put(0.012, 0.016, 0.014, 0x15111a, 0, 0.565, 0.153);   // 黑領結
        for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.005, 12), new THREE.MeshStandardMaterial({ color: 0xcfcfd6, roughness: 0.3, metalness: 0.8 })); b.rotation.x = PI / 2; b.position.set(0, 0.42 - i * 0.07, 0.15); av.torso.add(b); }   // 背心釦
        for (const sx of [-1, 1]) { put(0.008, 0.3, 0.006, 0x8a2f45, sx * 0.075, 0.36, 0.146); }   // 外套前襟紅褐滾邊
      }
      // 袖口翻摺
      for (const arm of [av.armL, av.armR]) { const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.045, 18), clothMat); cuff.position.set(0, -0.285, 0); arm.el.add(cuff); }
    } catch (e) { console.warn("睡衣失敗", e); }
    if (who === "hammond" && av.torso) {   // 米色針織 polo：小翻領 + 前胸拉鍊（銀色拉環）
      const cm = new THREE.MeshStandardMaterial({ color: 0xc4baa6, roughness: 1, side: THREE.DoubleSide }); const col = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.068, 0.036, 24, 1, true), cm); col.position.set(0, 0.625, 0.004); av.torso.add(col);
      const zp = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.2, 0.005), new THREE.MeshStandardMaterial({ color: 0x8d8576, roughness: 0.6, metalness: 0.4 })); zp.position.set(0, 0.5, 0.144); av.torso.add(zp);
      const pull = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.002, 8, 18), new THREE.MeshStandardMaterial({ color: 0xd8dce2, roughness: 0.25, metalness: 0.9 })); pull.position.set(0, 0.395, 0.148); av.torso.add(pull); }
    if (who === "hgf" && av.torso) {   // 金色細項鍊 + 小圓墜子
      const gold = new THREE.MeshStandardMaterial({ color: 0xd8b25a, roughness: 0.25, metalness: 0.9 });
      const ch = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.0016, 6, 48), gold); ch.position.set(0, 0.6, 0.01); ch.rotation.x = PI / 2 + 0.3; av.torso.add(ch);
      const pd = new THREE.Mesh(new THREE.TorusGeometry(0.008, 0.0022, 8, 20), gold); pd.position.set(0, 0.545, 0.075); av.torso.add(pd); }
    if (who === "albert" && av.torso) { const cm = new THREE.MeshStandardMaterial({ color: 0x0c0c0f, roughness: 1 }); const col = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.064, 0.034, 24, 1, true), cm); col.material.side = THREE.DoubleSide; col.position.set(0, 0.625, 0.004); av.torso.add(col);
      const pk = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.3, 0.006), new THREE.MeshStandardMaterial({ color: 0x050507, roughness: 0.9 })); pk.position.set(0, 0.46, 0.142); av.torso.add(pk);   // 前襟門襟（照片裡襯衫中間一排釦子）
      for (let i = 0; i < 4; i++) { const bt = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.006, 12), new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: 0.4, metalness: 0.3 })); bt.rotation.x = PI / 2; bt.position.set(0, 0.57 - i * 0.075, 0.146); av.torso.add(bt); } }   // 立領（黑色襯衫的小立領）+ 門襟 + 釦子
    if ((who === "guest" || who === "albert" || who === "hammond" || who === "hgf") && av.torso) av.torso.children.forEach((m) => { if (m.isMesh && m.geometry && m.geometry.type === "CircleGeometry") m.visible = false; });
    if (who === "lyh" && av.root) { const seen = new Set(); av.root.traverse((m) => { const mt = m.isMesh && m.material; if (mt && !seen.has(mt) && mt.color && mt.color.getHex() === 0x08090b) { seen.add(mt); mt.roughness = 1; mt.metalness = 0; mt.envMapIntensity = 0.04; mt.needsUpdate = true; } }); }   // 黑長褲：純黑、不反光（燈光下才不會變灰）
    if (who === "lyh" && av.torso) {   // 黑色飛行外套（敞開）：立領、露出白襯衫前襟與下擺、斜背帶（參考照片）
      const std = (c, r = 0.9, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, side: THREE.DoubleSide });
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.066, 0.034, 24, 1, true), std(0x0c0c0f, 0.6)); col.position.set(0, 0.614, 0.004); av.torso.add(col);   // 立領
      const front = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.44, 0.012), std(0xf3f1ec, 0.7)); front.position.set(0, 0.325, 0.136); front.rotation.x = -0.06; av.torso.add(front);   // 白襯衫前襟
      const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.158, 0.13, 28, 1, true), std(0xf3f1ec, 0.7)); hem.scale.z = 0.66; hem.position.set(0, -0.03, 0); av.torso.add(hem);   // 襯衫下擺露在外套下面
      for (const sx of [-1, 1]) { const ed = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.44, 0.014), std(0x0b0b0e, 0.5, 0.2)); ed.position.set(sx * 0.0625, 0.325, 0.137); ed.rotation.x = -0.06; av.torso.add(ed); }   // 外套前襟邊
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.44, 0.012), std(0x0a0a0c, 0.8)); strap.position.set(0.0, 0.32, 0.148); strap.rotation.z = -0.5; av.torso.add(strap);   // 斜背包帶（右肩到左腰）
    }
    if (who === "guest" || who === "hgf") {   // 女生的窄肩：肩線內縮、肩頭與上臂變細（同 ARIES）
      for (const arm of [av.armL, av.armR]) { const sd = Math.sign(arm.sh.position.x); arm.sh.position.set(sd * 0.185, 0.49, 0); arm.sh.children.slice(0, 3).forEach((m) => m.scale.multiplyScalar(0.8)); arm.sh.children.forEach((m) => { if (m.isMesh && m.geometry.type === "CylinderGeometry") m.scale.set(0.9, 1, 0.9); }); arm.el.children.forEach((m) => { if (m.isMesh && m.geometry.type === "CylinderGeometry") m.scale.set(0.9, 1, 0.9); }); }   // 肩比男生窄，但手臂要離開髖部，不穿進褲子
      av.root.scale.setScalar(0.95);
    }
    // （睡衣是長袖，不把前臂改成皮膚）
    av.faceDone = true; av.hairGroup = hair;
    return av;
  }
})();
