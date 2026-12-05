/* 快剪 QuickCut — 內建配樂
   全部由程式即時合成（沒有用任何現成音樂檔），所以沒有版權問題，可以放心商用。
   每首都是 8 小節、可以無縫循環的 loop。 */

export const BGM_PRESETS = {
  none:  { name: "不加配樂", bpm: 120 },
  lofi:  { name: "Lo-fi 輕鬆（84 BPM）", bpm: 84 },
  house: { name: "空間感 House（120 BPM，適合空間導覽）", bpm: 120 },
  pop:   { name: "明亮 Pop（116 BPM）", bpm: 116 },
  piano: { name: "溫暖鋼琴（72 BPM）", bpm: 72 },
};

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const BARS = 8;

export async function renderBgm(key) {
  const p = BGM_PRESETS[key];
  if (!p || key === "none") return null;
  const sr = 44100, beat = 60 / p.bpm, len = BARS * 4 * beat;
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const ctx = new Off(2, Math.ceil(len * sr), sr);
  const master = ctx.createGain(); master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 3;
  master.connect(comp).connect(ctx.destination);

  const noise = ctx.createBuffer(1, sr, sr);
  { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

  const S = { ctx, out: master, noise, beat, len };
  ({ lofi, house, pop, piano })[key](S);
  return await ctx.startRendering();
}

/* ---------- 樂器 ---------- */
function kick(S, t, vol = 0.9) {
  if (t >= S.len) return;
  const { ctx } = S, o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
  o.connect(g).connect(S.out); o.start(t); o.stop(t + 0.34);
}
function hit(S, t, { type = "highpass", freq = 7000, q = 0.8, dur = 0.05, vol = 0.2 } = {}) {
  if (t >= S.len) return;
  const { ctx } = S, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = S.noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(S.out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}
function tone(S, t, midi, dur, { type = "sine", vol = 0.08, attack = 0.01, release = 0.25, cutoff = 0, detune = 0 } = {}) {
  if (t >= S.len) return;
  const { ctx } = S, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = hz(midi); o.detune.value = detune;
  const end = Math.min(t + dur, S.len - 0.01), stop = Math.min(end + release, S.len);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.setValueAtTime(vol, Math.max(t + attack, end - 0.001));
  g.gain.exponentialRampToValueAtTime(0.0008, stop);
  let node = o;
  if (cutoff) { const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = cutoff; o.connect(f); node = f; }
  node.connect(g).connect(S.out); o.start(t); o.stop(stop + 0.01);
}
/* 有點像鋼琴的音色：幾個泛音＋指數衰減 */
function pianoNote(S, t, midi, vol = 0.09, decay = 1.6) {
  if (t >= S.len) return;
  const { ctx } = S, g = ctx.createGain(), stop = Math.min(t + decay, S.len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0008, stop);
  g.connect(S.out);
  [[1, 1], [2, 0.35], [3, 0.12], [4, 0.06]].forEach(([h, a]) => {
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.frequency.value = hz(midi) * h; og.gain.value = a;
    o.connect(og).connect(g); o.start(t); o.stop(stop + 0.01);
  });
}

/* ---------- 曲子 ---------- */
function lofi(S) {
  const b = S.beat, bar = 4 * b, swing = b * 0.08;
  const chords = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]];   // Fmaj7 Em7 Dm7 Cmaj7
  for (let i = 0; i < BARS; i++) {
    const t = i * bar, c = chords[i % 4];
    c.forEach((m, k) => { tone(S, t + k * 0.012, m + 12, bar * 0.9, { vol: 0.045, attack: 0.04, release: 0.4 }); tone(S, t + k * 0.012, m + 24, bar * 0.5, { vol: 0.012, attack: 0.02, release: 0.3 }); });
    tone(S, t, c[0] - 12, b * 1.5, { type: "triangle", vol: 0.12, release: 0.15 });
    tone(S, t + 2.5 * b, c[0] - 12, b, { type: "triangle", vol: 0.09, release: 0.15 });
    kick(S, t, 0.8); kick(S, t + 2.5 * b, 0.55);
    hit(S, t + b, { type: "bandpass", freq: 1800, q: 0.7, dur: 0.16, vol: 0.22 });
    hit(S, t + 3 * b, { type: "bandpass", freq: 1800, q: 0.7, dur: 0.16, vol: 0.22 });
    for (let k = 0; k < 8; k++) hit(S, t + k * b / 2 + (k % 2 ? swing : 0), { freq: 8000, dur: 0.035, vol: k % 2 ? 0.05 : 0.08 });
  }
  for (let k = 0; k < 40; k++) hit(S, Math.random() * S.len, { type: "bandpass", freq: 3000, q: 4, dur: 0.01, vol: 0.05 });   // 黑膠沙沙聲
}
function house(S) {
  const b = S.beat, bar = 4 * b;
  const chords = [[57, 60, 64, 67], [50, 53, 57, 60], [53, 57, 60, 64], [52, 55, 59, 62]];   // Am7 Dm7 Fmaj7 Em7
  for (let i = 0; i < BARS; i++) {
    const t = i * bar, c = chords[i % 4];
    c.forEach((m) => [-7, 7].forEach((d) => tone(S, t, m, bar * 0.95, { type: "sawtooth", vol: 0.016, attack: 0.3, release: 0.3, cutoff: 1200, detune: d })));
    for (let k = 0; k < 4; k++) {
      kick(S, t + k * b, 0.85);
      hit(S, t + k * b + b / 2, { freq: 7500, dur: 0.09, vol: 0.09 });
      tone(S, t + k * b + b / 2, c[0] - 24, b * 0.35, { type: "triangle", vol: 0.14, release: 0.08 });
    }
    hit(S, t + b, { type: "bandpass", freq: 1500, q: 0.6, dur: 0.12, vol: 0.12 });
    hit(S, t + 3 * b, { type: "bandpass", freq: 1500, q: 0.6, dur: 0.12, vol: 0.12 });
    for (let k = 0; k < 16; k++) hit(S, t + k * b / 4, { freq: 10000, dur: 0.02, vol: 0.025 });
  }
}
function pop(S) {
  const b = S.beat, bar = 4 * b;
  const chords = [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]];   // C G Am F
  for (let i = 0; i < BARS; i++) {
    const t = i * bar, c = chords[i % 4];
    for (let k = 0; k < 8; k++) {
      const tt = t + k * b / 2;
      if (k !== 3 && k !== 7) c.forEach((m) => tone(S, tt, m + 12, b * 0.3, { type: "square", vol: 0.018, release: 0.12, cutoff: 2400 }));
      tone(S, tt, c[0] - 24, b * 0.4, { type: "triangle", vol: 0.13, release: 0.06 });
      hit(S, tt + b / 4, { freq: 8000, dur: 0.03, vol: 0.05 });
    }
    for (let k = 0; k < 4; k++) kick(S, t + k * b, 0.75);
    [1, 3].forEach((k) => { hit(S, t + k * b, { type: "bandpass", freq: 1200, q: 0.5, dur: 0.12, vol: 0.2 }); hit(S, t + k * b + 0.012, { type: "bandpass", freq: 2200, q: 0.8, dur: 0.1, vol: 0.12 }); });
    tone(S, t, c[2] + 24, b * 0.8, { type: "triangle", vol: 0.03, attack: 0.02, release: 0.3 });
  }
}
function piano(S) {
  const b = S.beat, bar = 4 * b;
  const chords = [[48, 55, 60, 64], [47, 55, 59, 62], [45, 52, 57, 60], [41, 53, 57, 60]];   // C G/B Am F
  const pat = [0, 1, 2, 3, 2, 1, 2, 3];
  for (let i = 0; i < BARS; i++) {
    const t = i * bar, c = chords[i % 4];
    pianoNote(S, t, c[0] - 12, 0.1, bar);
    pat.forEach((n, k) => pianoNote(S, t + k * b / 2, c[n] + (n ? 0 : 12), 0.06, 1.4));
    if (i % 2 === 1) pianoNote(S, t + 3 * b, c[3] + 12, 0.05, 1.2);
    tone(S, t, c[1], bar * 0.95, { vol: 0.02, attack: 0.5, release: 0.5 });
  }
}
