/*! Hear & Read, copyright (C) 2026 Sayan Maiti, https://sayanmaiti.com
 * GPL-3.0 with additional terms: keep this notice. See LICENSE and NOTICE. */
import { Language } from '@met4citizen/headtts/modules/language-en-us.mjs';
import * as ort from './ort.mjs';
import vocab from '../vocab.json';
import { makeG2P } from './g2p.js';
const base = self.location.href.replace(/[^/]*$/, ''), RATE = 24000;
let ready;
async function load() {
  const hc = navigator.hardwareConcurrency || 4;
  ort.env.wasm.wasmPaths = base;
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(8, Math.max(2, Math.ceil(hc / 2))) : 1;
  const lang = new Language();
  const [session, voice] = await Promise.all([
    ort.InferenceSession.create(base + 'voice/kokoro.onnx', { executionProviders: ['wasm'] }),
    fetch(base + 'voice/af_heart.bin').then((r) => r.arrayBuffer()).then((b) => new Float32Array(b)),
    lang.loadDictionary(base + 'voice/en-us.txt')
  ]);
  return { session, voice, g2p: makeG2P(lang) };
}
async function say(text, pace) {
  const { session, voice, g2p } = await (ready ??= load());
  const ids = [...g2p(text)].map((c) => vocab[c]).filter((x) => x !== undefined);
  const parts = [];
  for (let i = 0; i < ids.length;) { // the model reads at most 510 sounds at a time
    let n = Math.min(500, ids.length - i);
    if (i + n < ids.length) { const k = ids.lastIndexOf(vocab[' '], i + n); if (k > i) n = k - i + 1; }
    const k = ids.slice(i, i + n); i += n;
    const { audio } = await session.run({
      tokens: new ort.Tensor('int64', BigInt64Array.from([0, ...k, 0].map(BigInt)), [1, k.length + 2]),
      style: new ort.Tensor('float32', voice.slice(k.length * 256, k.length * 256 + 256), [1, 256]),
      speed: new ort.Tensor('float32', [pace], [1])
    });
    parts.push(audio.data);
  }
  return parts;
}
// The model puts its own silence round every piece. Cut it off, so that only our pause is heard.
function trim(p) {
  const hop = 240, loud = (k) => { for (let i = k; i < Math.min(p.length, k + hop); i++) if (Math.abs(p[i]) > 0.012) return true; return false; };
  let a = 0, b = Math.floor(p.length / hop) * hop;
  while (a < b && !loud(a)) a += hop;
  while (b > a && !loud(b - hop)) b -= hop;
  return p.subarray(Math.max(0, a - 2 * hop), Math.min(p.length, b + 4 * hop));
}
function wav(all, pause) {
  const parts = all.map(trim);
  const n = parts.reduce((a, p) => a + p.length, 0) + Math.round(pause * RATE), tag = 'AI-generated speech. Hear & Read, Kokoro-82M.'.padEnd(48), b = new ArrayBuffer(44 + n * 2 + 68), v = new DataView(b);
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 2 + 68, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * 2, true);
  // Machine-readable mark that this sound is made by AI: a standard comment at the end of the file.
  const e = 44 + n * 2; str(e, 'LIST'); v.setUint32(e + 4, 60, true); str(e + 8, 'INFOICMT'); v.setUint32(e + 16, 48, true); str(e + 20, tag);
  const d = new Int16Array(b, 44, n); let o = 0;
  for (const p of parts) for (let i = 0; i < p.length; i++) d[o++] = Math.max(-1, Math.min(1, p[i])) * 32767;
  return { b, sec: n / RATE };
}
self.onmessage = async ({ data: { key, text, gap = 0.35, pace = 1 } }) => {
  try {
    await (ready ??= load()); // loading is not counted as speaking time
    const t = performance.now();
    const { b, sec } = wav(await say(text, pace), gap / pace);
    self.postMessage({ key, wav: b, sec, pace, took: (performance.now() - t) / 1000 }, [b]);
  } catch (e) { self.postMessage({ key, error: String((e && e.message) || e) }); }
};
