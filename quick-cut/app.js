/* 快剪 QuickCut — AI 自動剪短影音（純前端，影片不會上傳）
   流程：匯入影片 → 分析聲音找出講話／停頓 → 自動挑片段 → 疊標題、字幕、浮水印、配樂 → 用 canvas＋MediaRecorder 錄成影片 */
import { BGM_PRESETS, renderBgm } from "./music.js";

const $ = (s) => document.querySelector(s);
const SR = 16000, HOP = 0.02, HOPN = Math.round(SR * HOP);
const LS = "quickcut-opts-v1";

/* ---------------- 設定與狀態 ---------------- */
const DEF = { mode: "short", target: 20, sens: 0.5, ratio: "9:16", fit: "blur", brand: "", subStyle: "outline",
  model: "onnx-community/whisper-base", bgm: "lofi", voiceVol: 1, bgmVol: 0.15, quality: "1080" };
const opts = { ...DEF, ...readLS(), title: "" };
const S = { sources: [], segs: [], subs: [], bgmCache: {}, bgmUpload: null, bgmBuf: null, play: null, ac: null, nextId: 1, worker: null, out: null };

function readLS() { try { const o = JSON.parse(localStorage.getItem(LS) || "{}"); if (o.bgm === "upload") delete o.bgm; return o; } catch (_) { return {}; } }
function saveLS() { try { const { title, ...o } = opts; localStorage.setItem(LS, JSON.stringify(o)); } catch (_) {} }

const cv = $("#cv"), g = cv.getContext("2d");
const blurCv = document.createElement("canvas"), bg2 = blurCv.getContext("2d");
const srcById = (id) => S.sources.find((s) => s.id === id);
const fmt = (t, dec) => { t = Math.max(0, t || 0); const m = Math.floor(t / 60), s = t - m * 60; return m + ":" + (dec ? s.toFixed(1).padStart(4, "0") : String(Math.floor(s)).padStart(2, "0")); };
const vlen = (s) => { let n = 0; for (const ch of s) n += /[\u0000-ɏ]/.test(ch) ? 0.55 : 1; return n; };
const canRecord = !!(window.MediaRecorder && cv.captureStream);

/* ---------------- 狀態列 ---------------- */
function status(msg, frac) {
  const box = $("#status");
  if (msg == null) { box.hidden = true; return; }
  box.hidden = false; $("#statusMsg").textContent = msg;
  if (frac != null) $("#statusBar").style.width = Math.round(Math.max(0, Math.min(1, frac)) * 100) + "%";
}
let busy = false;
function setBusy(b) { busy = b; updateButtons(); }
function updateButtons() {
  const has = plan().length > 0, playing = !!S.play;
  $("#btnPreview").disabled = !has || busy || playing;
  $("#btnExport").disabled = !has || busy || playing || !canRecord;
  $("#btnStop").hidden = !playing;
  $("#btnAsr").disabled = !has || busy || playing;
  $("#btnScript").disabled = !has || busy || playing;
  $("#btnReauto").disabled = !S.sources.length || busy || playing;
  $("#file").disabled = busy || playing;
}

/* ---------------- 匯入 ---------------- */
$("#file").addEventListener("change", async (e) => { const files = [...e.target.files]; e.target.value = ""; if (files.length) await addFiles(files); });

async function addFiles(files) {
  setBusy(true);
  for (let i = 0; i < files.length; i++) {
    const f = files[i], src = { id: S.nextId++, name: f.name, file: f, url: URL.createObjectURL(f) };
    status(`讀取影片 ${i + 1}/${files.length}：${f.name}`, i / files.length);
    try { await loadVideo(src); }
    catch (err) { alert(`「${f.name}」無法開啟：${err.message}`); if (src.video) src.video.remove(); URL.revokeObjectURL(src.url); continue; }
    status(`分析聲音 ${i + 1}/${files.length}：${f.name}`, (i + 0.5) / files.length);
    const big = f.size > 700e6 && !confirm(`「${f.name}」有 ${(f.size / 1e9).toFixed(1)} GB，手機分析聲音可能會當掉。\n建議先在相簿裡裁短，或改用電腦。\n\n按「確定」繼續分析；按「取消」就不分析聲音（當成空景處理）。`);
    try { src.pcm = big ? null : await decodePcm(f); } catch (_) { src.pcm = null; }
    src.db = src.pcm ? frameDb(src.pcm) : null;
    src.kind = classify(src);
    S.sources.push(src);
  }
  status(null); setBusy(false);
  $("#empty").hidden = S.sources.length > 0;
  autoEdit();
}

function loadVideo(src) {
  return new Promise((resolve, reject) => {
    const v = document.createElement("video");
    v.playsInline = true; v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", "");
    v.preload = "auto"; v.muted = true;
    const to = setTimeout(() => reject(new Error("讀取逾時")), 30000);
    v.onerror = () => { clearTimeout(to); reject(new Error("這個瀏覽器不支援這種影片格式（例如 iPhone 的 HEVC），請改用 Safari，或先轉成 MP4")); };
    v.onloadedmetadata = async () => {
      if (!v.videoWidth) { clearTimeout(to); reject(new Error("這個檔案沒有畫面")); return; }
      src.duration = isFinite(v.duration) ? v.duration : 0; src.w = v.videoWidth; src.h = v.videoHeight;
      try { await v.play(); v.pause(); } catch (_) {}   // 讓手機先解碼出畫面，之後才能預覽
      v.currentTime = 0.01;
      clearTimeout(to); resolve();
    };
    src.video = v; v.src = src.url; $("#stash").appendChild(v);
  });
}

async function decodePcm(file) {
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  let ab;
  try { ab = await new Off(1, 1, SR).decodeAudioData(await file.arrayBuffer()); }
  catch (_) { ab = await new Off(1, 1, 44100).decodeAudioData(await file.arrayBuffer()); }
  const ch = ab.numberOfChannels, n = ab.length, mono = new Float32Array(n);
  for (let c = 0; c < ch; c++) { const d = ab.getChannelData(c); for (let i = 0; i < n; i++) mono[i] += d[i] / ch; }
  if (ab.sampleRate === SR) return mono;
  const r = ab.sampleRate / SR, m = Math.floor(n / r), out = new Float32Array(m);   // 降取樣（區間平均）
  for (let i = 0; i < m; i++) { const a = Math.floor(i * r), b = Math.max(a + 1, Math.floor((i + 1) * r)); let s = 0; for (let k = a; k < b; k++) s += mono[k]; out[i] = s / (b - a); }
  return out;
}

function frameDb(pcm) {
  const n = Math.floor(pcm.length / HOPN), out = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; const o = i * HOPN; for (let k = 0; k < HOPN; k++) { const x = pcm[o + k]; s += x * x; } out[i] = 10 * Math.log10(s / HOPN + 1e-10); }
  return out;
}
function pct(arr, p) { const s = Float32Array.from(arr).sort(); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; }

/* 找出「有在講話」的片段 */
function detectSpeech(db, sens) {
  const n = db.length; if (!n) return [];
  const floor = pct(db, 0.1), loud = pct(db, 0.97);
  const thr = floor + Math.max(4, (loud - floor) * (0.22 + 0.36 * sens));
  const minGap = Math.round((0.6 - 0.35 * sens) / HOP), minRun = Math.round(0.2 / HOP);
  let runs = [], s = -1;
  for (let i = 0; i <= n; i++) { const on = i < n && db[i] > thr; if (on && s < 0) s = i; if (!on && s >= 0) { runs.push([s, i]); s = -1; } }
  const merged = [];
  for (const r of runs) { const last = merged[merged.length - 1]; if (last && r[0] - last[1] < minGap) last[1] = r[1]; else merged.push([...r]); }
  const dur = n * HOP, pre = 0.12, post = 0.2, out = [];
  for (const [a, b] of merged) {
    if (b - a < minRun) continue;
    let e = 0; for (let i = a; i < b; i++) e += db[i]; e /= (b - a);
    const st = Math.max(0, a * HOP - pre), en = Math.min(dur, b * HOP + post), last = out[out.length - 1];
    if (last && st <= last.end) { last.end = en; last.score = Math.max(last.score, e); } else out.push({ start: st, end: en, score: e });
  }
  return out;
}
function classify(src) {
  if (!src.db || src.db.length < 20) return "broll";
  const segs = detectSpeech(src.db, 0.5), dur = src.db.length * HOP;
  const voiced = segs.reduce((a, s) => a + s.end - s.start, 0) / dur;
  const range = pct(src.db, 0.95) - pct(src.db, 0.1);
  if (range < 10 || voiced < 0.12 || (segs.length <= 1 && voiced > 0.9)) return "broll";
  return "talk";
}
function suggestVolumes() {
  const talk = S.sources.some((s) => s.kind === "talk");
  const v = talk ? [1, 0.15] : [0.3, 0.6];
  opts.voiceVol = v[0]; opts.bgmVol = v[1]; syncInputs();
}

/* ---------------- 自動剪輯 ---------------- */
const curBpm = () => (BGM_PRESETS[opts.bgm] || {}).bpm || 120;
function clipLen() { let c = 4 * 60 / curBpm(); while (c > 3.2) c /= 2; while (c < 1.4) c *= 2; return c; }

function autoEdit() {
  const hasTalk = S.sources.some((s) => s.kind === "talk");
  if (S.sources.length && hasTalk !== S.hadTalk) { S.hadTalk = hasTalk; suggestVolumes(); }   // 講話／空景切換時，自動調整原音與配樂音量
  const clip = clipLen();
  S.segs = [];
  for (const src of S.sources) {
    const dur = src.duration || (src.db ? src.db.length * HOP : 0);
    if (src.kind === "talk" && src.db) {
      detectSpeech(src.db, opts.sens).forEach((x) => { const end = Math.min(x.end, dur); if (end - x.start > 0.1) S.segs.push({ src: src.id, start: x.start, end, score: x.score, kind: "talk", on: true }); });
    } else if (dur <= 1.2) {
      S.segs.push({ src: src.id, start: 0, end: dur, kind: "broll", on: true, score: 0 });
    } else {
      for (let t = 0.15; t < dur - 0.3; t += clip) { const end = Math.min(t + clip, dur - 0.08); if (end - t >= 0.6) S.segs.push({ src: src.id, start: t, end, kind: "broll", on: true, score: 0 }); }
    }
  }
  if (opts.mode === "short") pickShort(opts.target, clip);
  refresh();
}
const sumDur = (a) => a.reduce((x, s) => x + s.end - s.start, 0);
function evenPick(list, n) { if (n >= list.length) { list.forEach((s) => (s.on = true)); return; } for (let k = 0; k < n; k++) list[Math.floor((k + 0.5) * list.length / n)].on = true; }
function pickShort(T, clip) {
  const talk = S.segs.filter((s) => s.kind === "talk"), broll = S.segs.filter((s) => s.kind === "broll");
  S.segs.forEach((s) => (s.on = false));
  if (talk.length) {
    if (sumDur(talk) <= T * 1.1) talk.forEach((s) => (s.on = true));
    else {
      const sc = talk.map((s) => s.score), lo = Math.min(...sc), hi = Math.max(...sc);
      const rank = talk.map((s) => { const d = s.end - s.start, e = (s.score - lo) / ((hi - lo) || 1);
        const len = d < 1 ? 0.3 : d < 1.5 ? 0.7 : d <= 7 ? 1 : Math.max(0.35, 1 - (d - 7) / 15);
        return { s, v: e * 0.55 + len * 0.45 }; }).sort((a, b) => b.v - a.v);
      let acc = 0;
      for (const { s } of rank) { if (acc >= T * 0.92) break; const d = s.end - s.start; if (acc + d <= T * 1.12) { s.on = true; acc += d; } }
      if (acc < T * 0.5) { const b = rank[0].s; b.on = true; if (b.end - b.start > T) b.end = b.start + T; }
    }
    const acc = sumDur(S.segs.filter((s) => s.on));
    if (acc < T * 0.8 && broll.length) evenPick(broll, Math.round((T - acc) / clip));
  } else if (broll.length) evenPick(broll, Math.max(1, Math.round(T / clip)));
}

/* 成片順序：依來源順序、時間先後；相連的片段合併成一段播放 */
function plan() {
  const out = []; let t = 0;
  for (const src of S.sources) {
    S.segs.filter((s) => s.src === src.id && s.on).sort((a, b) => a.start - b.start).forEach((s) => {
      const last = out[out.length - 1];
      if (last && last.src === s.src && s.start - last.end < 0.06) { const add = s.end - last.end; if (add > 0) { last.end = s.end; t += add; last.outEnd = t; } return; }
      const d = s.end - s.start; if (d < 0.08) return;
      out.push({ src: s.src, start: s.start, end: s.end, kind: s.kind, outStart: t, outEnd: t + d }); t += d;
    });
  }
  return out;
}

/* ---------------- 畫面 ---------------- */
function outSize() {
  const q = opts.quality === "720" ? 720 : 1080, ev = (x) => Math.round(x / 2) * 2;
  if (opts.ratio === "9:16") return [q, ev(q * 16 / 9)];
  if (opts.ratio === "4:5") return [q, ev(q * 5 / 4)];
  if (opts.ratio === "1:1") return [q, q];
  const s = S.sources[0], a = s && s.w ? s.w / s.h : 9 / 16;
  return a >= 1 ? [ev(q * a), q] : [q, ev(q / a)];
}
function applySize() {
  const [W, H] = outSize();
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  $("#canvasWrap").style.aspectRatio = W + " / " + H;
}
function cover(v, x, y, w, h, ctx = g) {
  const sa = v.videoWidth / v.videoHeight, da = w / h; let sw = v.videoWidth, sh = v.videoHeight, sx = 0, sy = 0;
  if (sa > da) { sw = sh * da; sx = (v.videoWidth - sw) / 2; } else { sh = sw / da; sy = (v.videoHeight - sh) / 2; }
  ctx.drawImage(v, sx, sy, sw, sh, x, y, w, h);
}
function wrapText(text, maxW, maxLines) {
  const lines = []; let cur = "";
  const tokens = text.match(/[A-Za-z0-9@#._'’-]+|\s+|./gu) || [];
  for (const tk of tokens) {
    const nxt = cur + tk;
    if (g.measureText(nxt).width > maxW && cur.trim()) { lines.push(cur.trim()); cur = tk.trim() ? tk : ""; }
    else cur = nxt;
  }
  if (cur.trim()) lines.push(cur.trim());
  if (lines.length > maxLines) { const keep = lines.slice(0, maxLines); keep[maxLines - 1] += "…"; return keep; }
  if (lines.length === 2) {   // 兩行時盡量平均，別留一個孤字；能在標點斷就在標點斷
    let best = null;
    for (let i = 1; i < tokens.length; i++) {
      const a = tokens.slice(0, i).join("").trim(), b = tokens.slice(i).join("").trim(); if (!a || !b) continue;
      const wa = g.measureText(a).width, wb = g.measureText(b).width; if (wa > maxW || wb > maxW) continue;
      const score = Math.abs(wa - wb) - (/[，,、：:！!？?]$/.test(a) ? maxW * 0.3 : 0);
      if (!best || score < best.score) best = { score, lines: [a, b] };
    }
    if (best) return best.lines;
  }
  return lines;
}
function roundRect(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
const FONT = '"PingFang TC","Noto Sans TC","Microsoft JhengHei","Heiti TC",sans-serif';

function drawFrame(v, srcId, srcT) {
  const W = cv.width, H = cv.height, M = Math.min(W, H);
  g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
  let box = { x: 0, y: 0, w: W, h: H };
  if (v && v.videoWidth) {
    const sa = v.videoWidth / v.videoHeight, da = W / H;
    if (opts.fit === "crop" || Math.abs(sa - da) / da < 0.12) cover(v, 0, 0, W, H);
    else {
      const bw = 36, bh = Math.max(8, Math.round(36 * H / W));
      if (blurCv.width !== bw || blurCv.height !== bh) { blurCv.width = bw; blurCv.height = bh; }
      cover(v, 0, 0, bw, bh, bg2);
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
      g.drawImage(blurCv, 0, 0, W, H); g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(0, 0, W, H);
      let w = W, h = W / sa; if (h > H) { h = H; w = H * sa; }
      box = { x: (W - w) / 2, y: (H - h) / 2, w, h };
      g.drawImage(v, box.x, box.y, w, h);
    }
  }
  g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
  // 開頭大標題
  if (opts.title.trim()) {
    const fs = Math.round(M * 0.068); g.font = `800 ${fs}px ${FONT}`;
    const lines = wrapText(opts.title.trim(), W * 0.84, 2), lh = fs * 1.32;
    let y = H * (W < H ? 0.1 : 0.08);
    for (const ln of lines) {
      const tw = g.measureText(ln).width + fs * 0.7;
      g.fillStyle = "#ffd166"; roundRect(W / 2 - tw / 2, y - lh / 2, tw, lh, fs * 0.22); g.fill();
      g.fillStyle = "#1a1206"; g.fillText(ln, W / 2, y + fs * 0.04); y += lh + fs * 0.12;
    }
  }
  // 字幕
  const sub = opts.subStyle !== "off" && srcId != null ? cueAt(srcId, srcT) : "";
  if (sub) {
    const fs = Math.round(M * 0.058); g.font = `700 ${fs}px ${FONT}`;
    const lines = wrapText(sub, W * 0.86, 2), lh = fs * 1.3;
    let y = W < H ? (box.y + box.h < H * 0.72 ? box.y + box.h + fs * 1.3 : H * 0.74) : H * 0.86;
    if (lines.length > 1 && W >= H) y -= lh;
    for (const ln of lines) {
      if (opts.subStyle === "box") {
        const tw = g.measureText(ln).width + fs * 0.6;
        g.fillStyle = "rgba(0,0,0,.72)"; roundRect(W / 2 - tw / 2, y - lh / 2, tw, lh, fs * 0.18); g.fill();
        g.fillStyle = "#fff"; g.fillText(ln, W / 2, y + fs * 0.04);
      } else {
        g.strokeStyle = "rgba(0,0,0,.92)"; g.lineWidth = fs * 0.17; g.strokeText(ln, W / 2, y);
        g.fillStyle = opts.subStyle === "yellow" ? "#ffe14d" : "#fff"; g.fillText(ln, W / 2, y);
      }
      y += lh;
    }
  }
  // 浮水印
  if (opts.brand.trim()) {
    const fs = Math.round(M * 0.032); g.font = `600 ${fs}px ${FONT}`; g.textAlign = "right";
    g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = fs * 0.4; g.fillStyle = "rgba(255,255,255,.88)";
    g.fillText(opts.brand.trim(), W - M * 0.04, M * 0.05); g.shadowBlur = 0; g.textAlign = "center";
  }
}

let stillTimer = 0;
function showStill() {
  clearTimeout(stillTimer);
  stillTimer = setTimeout(async () => {
    if (S.play) return;
    applySize();
    const p = plan()[0];
    if (!p) { g.fillStyle = "#000"; g.fillRect(0, 0, cv.width, cv.height); return; }
    const v = srcById(p.src).video, t = Math.min(p.end - 0.02, p.start + 0.05);
    await seek(v, t);
    if (!S.play) drawFrame(v, p.src, firstCueTime(p) ?? t);
  }, 80);
}
/* 靜態預覽時，盡量讓字幕也看得到（找第一段有字幕的時間點） */
function firstCueTime(p) {
  const hits = S.subs.flatMap((s) => s.parts).filter((q) => q.src === p.src && q.end > p.start && q.start < p.end).sort((a, b) => a.start - b.start);
  return hits.length ? Math.max(hits[0].start, p.start) + 0.01 : null;
}

function seek(v, t) {
  return new Promise((res) => {
    if (Math.abs(v.currentTime - t) < 0.005 && v.readyState >= 2) return res();
    let done = false; const fin = () => { if (done) return; done = true; v.removeEventListener("seeked", fin); clearTimeout(to); res(); };
    const to = setTimeout(fin, 4000); v.addEventListener("seeked", fin); v.currentTime = t;
  });
}

/* ---------------- 字幕 ---------------- */
function cueMax() { const [W, H] = outSize(); return W >= H ? 22 : 15; }
/* 一句字幕 = { text, parts:[{src,start,end}] }：一句話可以跨過剪接點，顯示時依「這句話的總時間」切成短句 */
const subDur = (s) => s.parts.reduce((a, p) => a + p.end - p.start, 0);
function splitSub(sub) {
  const MAX = cueMax(), D = subDur(sub), key = sub.text + "|" + MAX + "|" + D.toFixed(3);
  if (sub._k === key) return sub._cues;
  const phrases = []; let cur = "";
  for (const ch of sub.text) { if (/[，。！？、；：,.!?;:\s]/.test(ch)) { if (cur.trim()) phrases.push(cur.trim()); cur = ""; } else cur += ch; }
  if (cur.trim()) phrases.push(cur.trim());
  const pieces = []; let line = "";
  for (let p of phrases) {
    while (vlen(p) > MAX) { if (line) { pieces.push(line); line = ""; } const cut = [...p]; let k = 0, l = 0; while (k < cut.length && l + vlen(cut[k]) <= MAX) { l += vlen(cut[k]); k++; } pieces.push(cut.slice(0, k).join("")); p = cut.slice(k).join(""); }
    if (!p) continue;
    if (!line) line = p; else if (vlen(line) + 0.5 + vlen(p) <= MAX) line += " " + p; else { pieces.push(line); line = p; }
  }
  if (line) pieces.push(line);
  const tot = pieces.reduce((a, p) => a + vlen(p), 0) || 1; let t = 0;
  sub._cues = pieces.map((p) => { const d = D * vlen(p) / tot, c = { start: t, end: t + d, text: p }; t += d; return c; });
  sub._k = key; return sub._cues;
}
function cueAt(srcId, t) {
  for (const s of S.subs) {
    let acc = 0;
    for (const p of s.parts) {
      if (p.src === srcId && t >= p.start && t < p.end) { const v = acc + t - p.start; for (const c of splitSub(s)) if (v >= c.start && v < c.end) return c.text; return ""; }
      acc += p.end - p.start;
    }
  }
  return "";
}
/* 把一句話放到「成片時間 a~b」（table：成片時間 ↔ 原片時間的對照），可能跨好幾個片段 */
function placeText(text, a, b, table) {
  const parts = table.filter((e) => e.outB > a + 0.02 && e.outA < b - 0.02).map((e) => {
    const oa = Math.max(a, e.outA), ob = Math.min(b, e.outB);
    return { src: e.src, start: e.start + (oa - e.outA), end: e.start + (ob - e.outA) };
  }).filter((p) => p.end - p.start > 0.06);
  return parts.length && text.trim() ? { text: text.trim(), parts } : null;
}
const touches = (s, P) => s.parts.some((q) => P.some((p) => p.src === q.src && q.end > p.start && q.start < p.end));
function replaceSubs(P, add) {
  S.subs = S.subs.filter((s) => !touches(s, P)).concat(add.filter(Boolean));
  renderSubs(); showStill();
}
/* 講稿對時間：每行字數決定長度，並盡量讓換行落在剪接點上（動態規劃） */
function alignLines(weights, total, bounds) {
  const n = weights.length, W = weights.reduce((a, b) => a + b, 0) || 1, d = weights.map((w) => Math.max(0.3, total * w / W));
  const ideal = []; let acc = 0; for (let k = 0; k < n - 1; k++) { acc += total * weights[k] / W; ideal.push(acc); }
  const PEN = 0.35, MIN = 0.25;
  let layer = [{ x: 0, cost: 0, back: null }];
  for (let k = 0; k < n - 1; k++) {
    const cands = bounds.map((x) => ({ x, pen: 0 })).concat([{ x: ideal[k], pen: PEN }]), next = [];
    for (const c of cands) {
      let best = null;
      for (const p of layer) { if (c.x < p.x + MIN || c.x > total - MIN) continue; const cost = p.cost + (c.x - p.x - d[k]) ** 2 / d[k] + c.pen; if (!best || cost < best.cost) best = { x: c.x, cost, back: p }; }
      if (best) next.push(best);
    }
    if (!next.length) { const out = [0, ...ideal, total]; return out; }
    layer = next;
  }
  let best = null;
  for (const p of layer) { const cost = p.cost + (total - p.x - d[n - 1]) ** 2 / d[n - 1]; if (!best || cost < best.cost) best = { ...p, cost }; }
  const xs = [total]; for (let q = best; q; q = q.back) xs.push(q.x);
  return xs.reverse();
}

$("#btnAsr").addEventListener("click", runAsr);
async function runAsr() {
  const P = plan().filter((p) => srcById(p.src).pcm && p.kind === "talk");
  const use = P.length ? P : plan().filter((p) => srcById(p.src).pcm);
  if (!use.length) { alert("成片裡沒有可以聽打的聲音。"); return; }
  const total = use.reduce((a, p) => a + p.end - p.start, 0);
  if (total > 600 && !confirm(`要聽打的長度有 ${fmt(total)}，在手機上可能要很久，確定要繼續嗎？`)) return;
  const audio = new Float32Array(Math.ceil(total * SR) + 1), table = []; let o = 0, t = 0;
  for (const p of use) {
    const pcm = srcById(p.src).pcm, a = Math.floor(p.start * SR), b = Math.min(pcm.length, Math.floor(p.end * SR));
    audio.set(pcm.subarray(a, b), o); table.push({ src: p.src, start: p.start, outA: t, outB: t + (b - a) / SR });
    o += b - a; t += (b - a) / SR;
  }
  setBusy(true); status("準備 AI 字幕…", 0);
  try {
    if (!S.worker) S.worker = new Worker(new URL("./asr-worker.js", import.meta.url), { type: "module" });
    const chunks = await new Promise((resolve, reject) => {
      S.worker.onmessage = (e) => { const m = e.data;
        if (m.type === "progress") status(`下載 AI 模型 ${Math.round(m.progress)}%（${(m.loaded / 1e6).toFixed(0)} / ${(m.total / 1e6).toFixed(0)} MB）`, m.progress / 100);
        else if (m.type === "status") status(m.text, m.text.includes("聽打") ? 0.98 : null);
        else if (m.type === "result") resolve(m.chunks);
        else if (m.type === "error") reject(new Error(m.message)); };
      S.worker.onerror = (e) => { e.preventDefault && e.preventDefault(); reject(new Error(e.message || "AI 程式載入失敗。請確認網路正常（要能連到 cdn.jsdelivr.net 和 huggingface.co），或把 iOS／Chrome 更新到新版")); };
      S.worker.postMessage({ type: "run", audio: audio.subarray(0, o), model: opts.model, allowGpu: true, lang: "chinese" });
    });
    const add = chunks.map((c) => placeText(c.text, c.start, Math.max(c.end, c.start + 0.4), table)).filter(Boolean);
    replaceSubs(use, add);
    status(add.length ? `✅ 產生了 ${add.length} 句字幕，可以在下面直接改字` : "沒有聽到可以辨識的語音", 1);
    setTimeout(() => { if (!busy) status(null); }, 4000);
  } catch (err) {
    status(null);
    alert("AI 字幕失敗：" + err.message + "\n\n可以改用「貼上講稿自動對時間」。");
    try { S.worker && S.worker.terminate(); } catch (_) {} S.worker = null;
  }
  setBusy(false);
}

$("#btnScript").addEventListener("click", () => {
  const lines = $("#script").value.split(/\n+/).map((s) => s.trim()).filter(Boolean);
  if (!lines.length) { alert("請先貼上講稿（一行一句）"); return; }
  const P = plan(), talk = P.filter((p) => p.kind === "talk"), use = talk.length ? talk : P;
  let t = 0; const table = use.map((p) => { const e = { src: p.src, start: p.start, outA: t, outB: t + p.end - p.start }; t += p.end - p.start; return e; });
  const xs = alignLines(lines.map(vlen), t, table.slice(1).map((e) => e.outA));
  replaceSubs(use, lines.map((ln, i) => placeText(ln, xs[i], xs[i + 1], table)));
});

function renderSubs() {
  const box = $("#subs"); box.innerHTML = "";
  if (!S.subs.length) return;
  const P = plan(), outT = (s) => { for (const q of s.parts) { const p = P.find((p) => p.src === q.src && q.start < p.end && q.end > p.start); if (p) return p.outStart + Math.max(0, q.start - p.start); } return null; };
  const rows = S.subs.map((s) => ({ s, t: outT(s) })).sort((a, b) => (a.t ?? 1e9) - (b.t ?? 1e9));
  for (const { s, t } of rows) {
    const r = document.createElement("div"); r.className = "sub";
    r.innerHTML = `<span class="t ${t == null ? "off" : ""}">${t == null ? "未使用" : fmt(t, 1)}</span><input type="text"><button title="刪除">✕</button>`;
    const inp = r.querySelector("input"); inp.value = s.text;
    inp.addEventListener("input", () => { s.text = inp.value; showStill(); });
    r.querySelector("button").addEventListener("click", () => { S.subs = S.subs.filter((x) => x !== s); renderSubs(); showStill(); });
    box.appendChild(r);
  }
}

function srt() {
  const P = plan(), items = [];
  for (const s of S.subs) for (const c of splitSub(s)) {
    let acc = 0;
    for (const q of s.parts) {
      const va = Math.max(c.start, acc), vb = Math.min(c.end, acc + q.end - q.start);
      if (vb > va) { const sa = q.start + va - acc, sb = q.start + vb - acc;
        for (const p of P) if (p.src === q.src) { const a = Math.max(sa, p.start), b = Math.min(sb, p.end); if (b - a > 0.1) items.push({ a: p.outStart + a - p.start, b: p.outStart + b - p.start, text: c.text }); } }
      acc += q.end - q.start;
    }
  }
  items.sort((x, y) => x.a - y.a);
  const ts = (t) => { const ms = Math.round(t * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(ms % 1000).padStart(3, "0")}`; };
  return items.map((it, i) => `${i + 1}\n${ts(it.a)} --> ${ts(it.b)}\n${it.text}\n`).join("\n");
}
$("#btnSrt").addEventListener("click", () => {
  const text = srt(); if (!text) { alert("目前沒有字幕。"); return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" })); a.download = `quickcut-${stamp()}.srt`; a.click();
});

/* ---------------- 配樂 ---------------- */
async function loadBgm() {
  if (opts.bgm === "none") { S.bgmBuf = null; return; }
  if (opts.bgm === "upload") { S.bgmBuf = S.bgmUpload; return; }
  if (!S.bgmCache[opts.bgm]) S.bgmCache[opts.bgm] = await renderBgm(opts.bgm);
  S.bgmBuf = S.bgmCache[opts.bgm];
}
$("#bgmFile").addEventListener("change", async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    S.bgmUpload = await new Off(2, 1, 44100).decodeAudioData(await f.arrayBuffer());
    let o = $("#bgm").querySelector('option[value="upload"]');
    if (!o) { o = document.createElement("option"); o.value = "upload"; $("#bgm").appendChild(o); }
    o.textContent = "上傳：" + f.name; opts.bgm = "upload"; $("#bgm").value = "upload"; await loadBgm();
  } catch (_) { alert("這個音樂檔讀不出來，請換 MP3／M4A／WAV。"); }
});

/* ---------------- 播放／輸出 ---------------- */
function getAC() {
  if (!S.ac) S.ac = new (window.AudioContext || window.webkitAudioContext)();
  return S.ac;
}
function wire(src) {
  if (src.gain) return;
  src.node = S.ac.createMediaElementSource(src.video);
  src.gain = S.ac.createGain(); src.gain.gain.value = 0;
  src.node.connect(src.gain);
}
function pickMime() {
  const list = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1.4d0028,mp4a.40.2", "video/mp4;codecs=avc1,mp4a", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
  return list.find((m) => { try { return MediaRecorder.isTypeSupported(m); } catch (_) { return false; } }) || "";
}
const stamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`; };

$("#btnPreview").addEventListener("click", () => play(false));
$("#btnExport").addEventListener("click", () => play(true));
$("#btnStop").addEventListener("click", () => { if (S.play) S.play.stop = true; });

async function play(record) {
  if (S.play || busy) return;
  const P = plan(); if (!P.length) return;
  const total = P[P.length - 1].outEnd;
  // 這一段要在點擊當下同步執行，手機才允許出聲音
  const ac = getAC(); const resumed = ac.resume();
  for (const src of S.sources) { wire(src); src.video.muted = false; const pr = src.video.play(); if (pr) pr.catch(() => {}); src.video.pause(); }
  S.play = { stop: false, cur: null }; updateButtons();
  $("#result").hidden = record ? true : $("#result").hidden;
  let lock = null; try { lock = await navigator.wakeLock?.request("screen"); } catch (_) {}
  await resumed.catch(() => {});
  if (opts.bgm !== "none" && !S.bgmBuf) { status("產生配樂中…", 0); await loadBgm(); }
  applySize();

  const dest = ac.createMediaStreamDestination(), master = ac.createGain(), monitor = ac.createGain();
  master.connect(dest); master.connect(monitor); monitor.gain.value = record ? 0 : 1; monitor.connect(ac.destination);
  for (const src of S.sources) { src.gain.gain.value = 0; src.gain.connect(master); }
  let bgmSrc = null, bgmGain = null;
  if (S.bgmBuf && opts.bgmVol > 0) { bgmSrc = ac.createBufferSource(); bgmSrc.buffer = S.bgmBuf; bgmSrc.loop = true; bgmGain = ac.createGain(); bgmGain.gain.value = 0; bgmSrc.connect(bgmGain).connect(master); }

  let rec = null, chunks = [], mime = "";
  if (record) {
    mime = pickMime();
    const [W, H] = outSize(), vs = cv.captureStream(30);
    const ms = new MediaStream([...vs.getVideoTracks(), ...dest.stream.getAudioTracks()]);
    const o = { videoBitsPerSecond: W * H > 1.2e6 ? 9e6 : 5e6, audioBitsPerSecond: 160000 }; if (mime) o.mimeType = mime;
    rec = new MediaRecorder(ms, o); rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  }
  status(record ? "輸出中…（請不要切換 App）" : "預覽中…", 0);

  const loop = () => {
    if (!S.play) return;
    const c = S.play.cur;
    if (c) { const v = srcById(c.src).video, t = v.currentTime; drawFrame(v, c.src, t); const ot = c.outStart + Math.max(0, Math.min(t, c.end) - c.start); status((record ? "輸出中…（請不要切換 App） " : "預覽中… ") + fmt(ot) + " / " + fmt(total), ot / total); }
    requestAnimationFrame(loop);
  };

  let t0 = null;
  try {
    for (let i = 0; i < P.length && !S.play.stop; i++) {
      const p = P[i], src = srcById(p.src), v = src.video;
      S.play.cur = null;
      await seek(v, p.start);
      if (S.play.stop) break;
      drawFrame(v, p.src, p.start); S.play.cur = p;
      if (ac.state !== "running") await ac.resume();
      const now = ac.currentTime, gp = src.gain.gain, vol = opts.voiceVol;
      if (t0 === null) {
        t0 = now;
        if (bgmSrc) { const bg = bgmGain.gain, bv = opts.bgmVol, fi = Math.min(0.8, total / 4), fo = Math.min(1.5, total / 4);
          bg.setValueAtTime(0, t0); bg.linearRampToValueAtTime(bv, t0 + fi); bg.setValueAtTime(bv, t0 + total - fo); bg.linearRampToValueAtTime(0, t0 + total); bgmSrc.start(t0); }
        if (rec) rec.start(1000);
        requestAnimationFrame(loop);
      } else if (rec && rec.state === "paused") rec.resume();
      gp.cancelScheduledValues(now); gp.setValueAtTime(0, now); gp.linearRampToValueAtTime(vol, now + 0.03);
      try { await v.play(); } catch (err) { throw new Error("影片無法播放：" + err.message); }
      await untilEnd(v, p, gp, vol);
      if (rec && rec.state === "recording") { try { rec.pause(); } catch (_) {} }
      v.pause();
      if (i < P.length - 1 && !S.play.stop) await ac.suspend();
    }
  } catch (err) { alert(err.message); S.play.stop = true; }

  const stopped = S.play.stop; S.play.cur = null;
  try { bgmSrc && bgmSrc.stop(); } catch (_) {}
  for (const src of S.sources) { try { src.gain.disconnect(); } catch (_) {} src.video.pause(); }
  try { master.disconnect(); monitor.disconnect(); } catch (_) {}
  let blob = null;
  if (rec && rec.state !== "inactive") blob = await new Promise((res) => { rec.onstop = () => res(new Blob(chunks, { type: (mime || (chunks[0] && chunks[0].type) || "video/webm").split(";")[0] })); try { rec.stop(); } catch (_) { res(null); } });
  try { lock && lock.release(); } catch (_) {}
  S.play = null; status(null); updateButtons();
  try { await ac.suspend(); } catch (_) {}
  if (blob && !stopped) showResult(blob, total);
  showStill();
}

function untilEnd(v, p, gp, vol) {
  return new Promise((res) => {
    let faded = false;
    const tick = () => {
      if (!S.play || S.play.stop) return res();
      const t = v.currentTime;
      if (!faded && t >= p.end - 0.05) { faded = true; const n = S.ac.currentTime; gp.cancelScheduledValues(n); gp.setValueAtTime(vol, n); gp.linearRampToValueAtTime(0, n + 0.04); }
      if (t >= p.end - 0.012 || v.ended) return res();
      if (document.hidden) setTimeout(tick, 15); else requestAnimationFrame(tick);
    };
    tick();
  });
}

function showResult(blob, total) {
  if (S.out) URL.revokeObjectURL(S.out.url);
  const ext = /mp4/.test(blob.type) ? "mp4" : "webm", name = `quickcut-${stamp()}.${ext}`, url = URL.createObjectURL(blob);
  S.out = { url, blob, name };
  $("#outVideo").src = url;
  const a = $("#btnDownload"); a.href = url; a.download = name;
  const file = new File([blob], name, { type: blob.type });
  const canShare = navigator.canShare && navigator.canShare({ files: [file] });
  $("#btnShare").hidden = !canShare;
  $("#btnShare").onclick = () => navigator.share({ files: [file], title: "快剪 QuickCut" }).catch(() => {});
  $("#resultHint").textContent = `${fmt(total)}・${(blob.size / 1e6).toFixed(1)} MB・${ext.toUpperCase()}` +
    (ext === "webm" ? "。這個瀏覽器只能輸出 WebM，IG／Threads 可能不收，建議改用 Safari 或新版 Chrome（會輸出 MP4）。" : (canShare ? "。iPhone 按「分享／存到相簿」→「儲存影片」。" : ""));
  $("#result").hidden = false;
  $("#result").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

/* ---------------- 介面 ---------------- */
function renderSources() {
  const box = $("#sources"); box.innerHTML = "";
  S.sources.forEach((src, i) => {
    const r = document.createElement("div"); r.className = "src";
    r.innerHTML = `<span class="name"></span><span class="meta">${fmt(src.duration)}${src.pcm ? "" : "・無聲"}</span>
      <select title="內容類型"><option value="talk">🗣 講話</option><option value="broll">🏠 空景</option></select>
      <button class="x up" title="往前移" ${i ? "" : "disabled"}>↑</button><button class="x del" title="移除">✕</button>`;
    r.querySelector(".name").textContent = src.name;
    const sel = r.querySelector("select"); sel.value = src.kind;
    sel.addEventListener("change", () => { src.kind = sel.value; autoEdit(); });
    r.querySelector(".up").addEventListener("click", () => { S.sources.splice(i, 1); S.sources.splice(i - 1, 0, src); refresh(); });
    r.querySelector(".del").addEventListener("click", () => {
      S.sources = S.sources.filter((s) => s !== src); S.segs = S.segs.filter((s) => s.src !== src.id); S.subs = S.subs.map((s) => ({ text: s.text, parts: s.parts.filter((q) => q.src !== src.id) })).filter((s) => s.parts.length);
      try { src.gain && src.gain.disconnect(); } catch (_) {}
      src.video.remove(); URL.revokeObjectURL(src.url);
      $("#empty").hidden = S.sources.length > 0; refresh();
    });
    box.appendChild(r);
  });
}
function renderTimeline() {
  const el = $("#timeline"); el.innerHTML = "";
  if (!S.sources.length) { el.innerHTML = '<p class="hint">匯入影片後會出現。點色塊可以切換「用／不用」這一段。</p>'; return; }
  for (const src of S.sources) {
    const row = document.createElement("div"); row.className = "tl-row";
    const nm = document.createElement("div"); nm.className = "tl-name"; nm.textContent = `${src.name}（${src.kind === "talk" ? "講話：橘色＝講話片段" : "空景：藍色＝依節拍切的片段"}）`;
    const bar = document.createElement("div"); bar.className = "tl-bar";
    const dur = src.duration || 1;
    S.segs.filter((s) => s.src === src.id).forEach((s) => {
      const i = document.createElement("i");
      i.style.left = (s.start / dur * 100) + "%"; i.style.width = ((s.end - s.start) / dur * 100) + "%";
      i.className = (s.on ? "on " : "") + s.kind; i.title = `${fmt(s.start, 1)}–${fmt(s.end, 1)}（點一下切換）`;
      i.addEventListener("click", () => { s.on = !s.on; refresh(); });
      bar.appendChild(i);
    });
    row.append(nm, bar); el.appendChild(row);
  }
}
function refresh() {
  renderSources(); renderTimeline(); renderSubs();
  const P = plan(), total = P.length ? P[P.length - 1].outEnd : 0, src = S.sources.reduce((a, s) => a + (s.duration || 0), 0);
  $("#summary").textContent = S.sources.length ? `成片 ${fmt(total)}・${P.length} 段（原片 ${fmt(src)}）` : "";
  updateButtons(); showStill();
}

function bindSeg(id, key, after) {
  const box = $("#" + id);
  const sync = () => box.querySelectorAll("button").forEach((b) => b.classList.toggle("on", String(opts[key]) === b.dataset.v));
  box.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; opts[key] = typeof DEF[key] === "number" ? Number(b.dataset.v) : b.dataset.v; sync(); saveLS(); after && after(); });
  sync(); return sync;
}
const syncers = [
  bindSeg("mode", "mode", () => { $("#fieldLen").hidden = opts.mode !== "short"; autoEdit(); }),
  bindSeg("target", "target", autoEdit),
  bindSeg("ratio", "ratio", () => { applySize(); renderSubs(); showStill(); }),
  bindSeg("fit", "fit", showStill),
  bindSeg("subStyle", "subStyle", showStill),
  bindSeg("quality", "quality", () => { applySize(); showStill(); }),
];
$("#fieldLen").hidden = opts.mode !== "short";

const sensName = (v) => (v < 0.3 ? "保留多一點" : v > 0.7 ? "刪多一點" : "標準");
function syncInputs() {
  $("#sens").value = opts.sens; $("#sensLabel").textContent = sensName(opts.sens);
  $("#voiceVol").value = opts.voiceVol; $("#voiceVolLabel").textContent = Math.round(opts.voiceVol * 100) + "%";
  $("#bgmVol").value = opts.bgmVol; $("#bgmVolLabel").textContent = Math.round(opts.bgmVol * 100) + "%";
  $("#brand").value = opts.brand; $("#title").value = opts.title; $("#model").value = opts.model;
}
let sensTimer = 0;
$("#sens").addEventListener("input", (e) => { opts.sens = Number(e.target.value); $("#sensLabel").textContent = sensName(opts.sens); saveLS(); clearTimeout(sensTimer); sensTimer = setTimeout(autoEdit, 250); });
$("#voiceVol").addEventListener("input", (e) => { opts.voiceVol = Number(e.target.value); $("#voiceVolLabel").textContent = Math.round(opts.voiceVol * 100) + "%"; saveLS(); });
$("#bgmVol").addEventListener("input", (e) => { opts.bgmVol = Number(e.target.value); $("#bgmVolLabel").textContent = Math.round(opts.bgmVol * 100) + "%"; saveLS(); });
$("#title").addEventListener("input", (e) => { opts.title = e.target.value; showStill(); });
$("#brand").addEventListener("input", (e) => { opts.brand = e.target.value; saveLS(); showStill(); });
$("#model").addEventListener("change", (e) => { opts.model = e.target.value; saveLS(); });
$("#btnReauto").addEventListener("click", () => { if (confirm("重新自動剪會清掉你手動切換的片段，確定嗎？")) autoEdit(); });

const bgmSel = $("#bgm");
Object.entries(BGM_PRESETS).forEach(([k, p]) => { const o = document.createElement("option"); o.value = k; o.textContent = p.name; bgmSel.appendChild(o); });
bgmSel.value = BGM_PRESETS[opts.bgm] ? opts.bgm : "lofi"; opts.bgm = bgmSel.value;
bgmSel.addEventListener("change", async () => {
  opts.bgm = bgmSel.value; saveLS(); S.bgmBuf = null;
  if (S.segs.some((s) => s.kind === "broll")) autoEdit();   // 空景片段長度跟著節拍
  try { await loadBgm(); } catch (_) {}
});

syncInputs(); applySize(); updateButtons();
if (!canRecord) $("#btnExport").title = "這個瀏覽器不支援錄製影片，請更新 Safari／Chrome";
loadBgm().catch(() => {});

/* 方便測試／除錯 */
window.QuickCut = { S, opts, plan, autoEdit, srt, drawFrame };
