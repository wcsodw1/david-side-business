/* 快剪 QuickCut — AI 字幕（Whisper 語音辨識，在瀏覽器裡跑，影片聲音不會上傳）
   第一次使用會從 Hugging Face 下載模型，之後瀏覽器會快取。 */
import { pipeline, env } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js";

env.allowLocalModels = false;

let asr = null, asrKey = "", toTW = null;
const post = (m) => self.postMessage(m);

/* Whisper 在中文常見的「幻覺」句子（影片裡其實沒講） */
const JUNK = /^(字幕|中文字幕|字幕由|請不吝|请不吝|點贊|点赞|訂閱|订阅|感謝觀看|感谢观看|謝謝觀看|谢谢观看|明鏡|明镜|by\s|優優獨播|优优独播)/i;

async function load(model, allowGpu) {
  if (asr && asrKey === model) return;
  asr = null;
  const progress_callback = (p) => {
    if (p.status === "progress_total") post({ type: "progress", progress: p.progress, loaded: p.loaded, total: p.total });
  };
  const gpu = allowGpu && self.navigator && self.navigator.gpu;
  if (gpu) {
    try {
      post({ type: "status", text: "下載 AI 模型中（用顯示卡加速）…" });
      asr = await pipeline("automatic-speech-recognition", model, { device: "webgpu", dtype: { encoder_model: "fp32", decoder_model_merged: "q4" }, progress_callback });
    } catch (e) { asr = null; }
  }
  if (!asr) {
    post({ type: "status", text: "下載 AI 模型中…" });
    asr = await pipeline("automatic-speech-recognition", model, { device: "wasm", dtype: "q8", progress_callback });
  }
  asrKey = model;
}

self.onmessage = async (e) => {
  const d = e.data || {};
  if (d.type !== "run") return;
  try {
    await load(d.model, d.allowGpu);
    post({ type: "status", text: "AI 聽打中…（影片越長越久）" });
    const sec = d.audio.length / 16000;
    const out = await asr(d.audio, {
      language: d.lang || "chinese", task: "transcribe",
      return_timestamps: true, chunk_length_s: 30, stride_length_s: 5,
    });
    let chunks = (out.chunks && out.chunks.length ? out.chunks : [{ text: out.text || "", timestamp: [0, sec] }])
      .map((c) => ({ text: (c.text || "").trim(), start: c.timestamp[0] ?? 0, end: c.timestamp[1] ?? Math.min(sec, (c.timestamp[0] ?? 0) + 3) }))
      .filter((c) => c.text && !JUNK.test(c.text));
    if ((d.lang || "chinese") === "chinese") {
      try {
        if (!toTW) { const m = await import("https://cdn.jsdelivr.net/npm/opencc-js@1.4.2/dist/esm/cn2t.js"); toTW = m.Converter({ from: "cn", to: "tw" }); }
        chunks = chunks.map((c) => ({ ...c, text: toTW(c.text) }));
      } catch (_) { /* 轉繁體失敗就保留原文 */ }
    }
    post({ type: "result", chunks });
  } catch (err) {
    post({ type: "error", message: String((err && err.message) || err) });
  }
};
