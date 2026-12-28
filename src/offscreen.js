/*! Hear & Read, copyright (C) 2026 Sayan Maiti, https://sayanmaiti.com
 * GPL-3.0 with additional terms: keep this notice. See LICENSE and NOTICE. */
import { split } from './normalize.js';
// Hidden page that owns the voice and the sound, so playback survives closing the popup or the tab.
// The model speaks at the chosen speed itself: faster speech is less sound to make, so 2x costs about half the work of 1x.
// REAL is how much faster each setting truly comes out; the player makes up the small difference.
const AHEAD = 40, BEHIND = 10, REFILL = 5, REAL = { 1: 1, 1.25: 1.18, 1.5: 1.52 };
const CAP = 1.5; // above this the words blur, so the player stretches the rest
let dry = false, fresh = true, recent = { audio: 0, took: 0 };
// If this computer makes speech more slowly than the chosen speed plays it, silence would follow. So play at the
// fastest speed that lasts to the end of the article: real is seconds of 1x listening ready, rest is still to be made.
function pace() {
  let k = i, real = 0;
  for (; cache.has(k); k++) real += cache.get(k).sec * (REAL[cache.get(k).pace] || 1);
  const rest = (job.chars - chars(k)) / 15;
  if (rest <= 0 || recent.took < 1) return speed;
  const can = 0.9 * (recent.audio / recent.took) * (real + rest) / rest;
  return can >= speed ? speed : Math.max(Math.min(speed, 1), Math.floor(can * 20) / 20);
}
let eased = 0; // the speed really used, when lower than the chosen one
function rate() {
  const v = pace(), e = v < speed ? v : 0;
  if (!!e !== !!eased) note(e ? `slowed to ${e}x` : `back to ${speed}x`, `voice makes ${(recent.audio / recent.took).toFixed(1)}x`);
  eased = e;
  return v / (REAL[cache.get(i)?.pace] || 1);
}
const slow = () => speed > 1.25 && recent.took > 2 && recent.audio / recent.took < speed * 1.15; // this computer only just keeps up
function prepared() { let s = 0; for (let k = i; cache.has(k); k++) s += (cache.get(k).sec * (REAL[cache.get(k).pace] || 1)) / speed; return s; }
function enough() { // after running dry, or on a slow computer, wait for a few seconds of listening
  if (!dry && !fresh) return cache.has(i); // mid-article: never hold back sound that is ready
  let s = 0, k = i;
  for (; cache.has(k); k++) { s += (cache.get(k).sec * (REAL[cache.get(k).pace] || 1)) / speed; if (s >= (slow() ? REFILL : 3)) return true; }
  return k > i && ((!dry && !slow()) || k >= job.chunks.length);
}
let idle;
// A short record of what happened, for feedback reports. It never holds article text or addresses.
const T0 = Date.now(), log = [];
const note = (e, x = '') => { log.push(`${Math.round((Date.now() - T0) / 1000)}s ${e}${x ? ' ' + String(x).slice(0, 120) : ''}`); if (log.length > 40) log.shift(); chrome.runtime.sendMessage({ to: 'sw', cmd: 'log', log }).catch(() => {}); };
let job = null, i = 0, status = 'idle', speed = 1, cache = new Map(), busy = null, worker = null, pend = 0, stats = { audio: 0, took: 0 };
const audio = new Audio();
audio.preservesPitch = true;
const chars = (k) => job.starts[k] ?? job.chars;
const inChunk = () => (audio.dataset.i === String(i) && audio.duration ? Math.min(1, audio.currentTime / audio.duration) : pend);
const frac = () => (!job ? 0 : status === 'done' ? 1 : (chars(i) + inChunk() * (chars(i + 1) - chars(i))) / job.chars);
const state = () => ({ status, speed, eased, by, frac: frac(), url: job?.url, title: job?.title, words: job?.words, error: job?.error, stats });
const save = () => chrome.runtime.sendMessage({ to: 'sw', cmd: 'snap', snap: { ...state(), stats: undefined } }).catch(() => {});
const mark = (clear) => job && chrome.runtime.sendMessage({ to: 'sw', cmd: 'mark', tab: job.tab, url: job.url, text: clear ? '' : job.chunks[i].t, n: i, job: job.id }).catch(() => {});
function drop(k) { URL.revokeObjectURL(cache.get(k).src); cache.delete(k); }
function pump() {
  if (busy || !job || status === 'stopped' || status === 'error') return;
  for (const k of [...cache.keys()]) if (k < i - BEHIND || k > i + AHEAD) drop(k);
  if (status === 'ready' && prepared() > 30) return; // enough to start well; no need to work on an article nobody plays
  for (let k = i; k < Math.min(job.chunks.length, i + AHEAD); k++) if (!cache.has(k)) {
    if (!worker) { worker = new Worker('tts-worker.js', { type: 'module' }); worker.onmessage = onVoice; worker.onerror = (e) => trouble(e.message || 'The voice could not start'); }
    asked = Date.now();
    busy = `${job.id}:${k}`;
    worker.postMessage({ key: busy, text: job.chunks[k].t, gap: job.chunks[k].gap, pace: Math.min(speed, CAP) });
    return;
  }
}
let by = ''; // set when a media key or headphones paused the sound
let asked = 0, bad = new Map(), row = 0;
// One failed sentence must not end the article: start the voice afresh, try again, then skip that sentence.
function trouble(m) {
  const k = busy ? Number(busy.split(':')[1]) : i, n = (bad.get(k) || 0) + 1;
  note('voice failed', `sentence ${k} try ${n}: ${m}`);
  worker?.terminate(); worker = null; busy = null; bad.set(k, n);
  if (n >= 2) { if (++row >= 3) return fail(m); cache.set(k, { src: silence(), sec: 0.3, pace: 1 }); }
  if (status === 'loading') start(); else pump();
}
function silence() { // 0.3 seconds
  const b = new ArrayBuffer(44 + 14400), v = new DataView(b), s = (o, t) => [...t].forEach((c, j) => v.setUint8(o + j, c.charCodeAt(0)));
  s(0, 'RIFF'); v.setUint32(4, 36 + 14400, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 24000, true); v.setUint32(28, 48000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, 14400, true);
  return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
}
function fail(m) { note('gave up', m); bad.clear(); row = 0; busy = null; status = 'error'; if (job) job.error = m; worker?.terminate(); worker = null; save(); }
function onVoice({ data }) {
  if (data.error) return trouble(data.error);
  busy = null; row = 0;
  const [id, k] = data.key.split(':');
  stats = { audio: stats.audio + data.sec * (REAL[data.pace] || 1), took: stats.took + data.took };
  recent = { audio: recent.audio * 0.9 + data.sec * (REAL[data.pace] || 1), took: recent.took * 0.9 + data.took };
  if (job && id === job.id) {
    cache.set(+k, { src: URL.createObjectURL(new Blob([data.wav], { type: 'audio/wav' })), sec: data.sec, pace: data.pace });
    if (status === 'loading') start();
  }
  pump();
}
async function start() {
  const c = cache.get(i);
  if (!c || !enough()) { status = 'loading'; pump(); return; }
  dry = fresh = false; by = '';
  if (audio.dataset.i !== String(i)) {
    const at = pend, me = i;
    audio.src = c.src; audio.dataset.i = i;
    await new Promise((r) => { audio.onloadedmetadata = r; audio.onerror = r; });
    if (me !== i || status === 'stopped') { if (status === 'stopped') audio.dataset.i = ''; return; }
    if (at) audio.currentTime = at * audio.duration;
    pend = 0;
  }
  audio.playbackRate = audio.defaultPlaybackRate = rate();
  status = 'playing'; mark();
  try { await audio.play(); } catch (e) { note('play refused', e.name); } // the check below tries again
  pump();
}
audio.onended = next;
function next() {
  if (!job || status !== 'playing') return;
  pend = 0;
  if (i + 1 >= job.chunks.length) { status = 'done'; mark(true); return save(); }
  i++; dry = !cache.has(i); if (dry) note('waiting for voice'); start();
}
function stop(who = '') {
  by = who;
  pend = inChunk(); audio.pause(); audio.dataset.i = '';
  if (job && status !== 'done') status = 'stopped';
  save();
}
function seek(f) {
  if (!job) return;
  dry = false; fresh = true;
  const was = status, c = Math.max(0, Math.min(0.999, f)) * job.chars;
  audio.pause(); audio.dataset.i = '';
  let k = 0; while (k + 1 < job.chunks.length && chars(k + 1) <= c) k++;
  i = k; pend = (c - chars(k)) / (chars(k + 1) - chars(k));
  mark();
  if (was === 'playing' || was === 'loading') { status = 'loading'; start(); } else { status = 'stopped'; save(); }
}
function open(a, f, sp) {
  if (job && status !== 'ready') mark(true);
  audio.pause(); audio.dataset.i = '';
  for (const k of [...cache.keys()]) drop(k);
  const chunks = split(a.paragraphs), starts = []; let n = 0;
  for (const c of chunks) { starts.push(n); n += c.t.length; }
  job = { id: Math.random().toString(36).slice(2), url: a.url, tab: a.tab, title: a.title, words: a.words, chunks, starts, chars: n };
  bad.clear(); row = 0; note('opened', chunks.length + ' sentences');
  if (navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({ title: a.title, artist: 'Hear & Read, AI voice' });
  speed = sp || speed; i = 0; pend = 0; dry = false; fresh = true; status = 'stopped';
  if (f) seek(f);
}
const play = () => { if (!job) return; if (status === 'done') { i = 0; pend = 0; audio.dataset.i = ''; } if (status !== 'playing') { fresh = true; status = 'loading'; start(); } save(); };
// Keyboard media keys and headphone buttons. Without these, Chrome would pause the sound behind our back.
if (navigator.mediaSession) {
  navigator.mediaSession.setActionHandler('play', () => { note('media key play'); play(); });
  for (const k of ['pause', 'stop']) navigator.mediaSession.setActionHandler(k, () => { note('media key ' + k); stop('key'); mark(); });
}
// Every second: if we should be playing but nothing moves, get going again.
let was = '', still = 0;
setInterval(() => {
  if (status === 'playing') {
    const now = i + ':' + audio.currentTime;
    still = now === was ? still + 1 : 0; was = now;
    if (still >= 2) {
      if (still === 2 || still % 15 === 0) note('stuck', `paused ${audio.paused} at ${audio.currentTime.toFixed(1)} of ${(audio.duration || 0).toFixed(1)}, ${still}s`);
      if (audio.ended || (audio.duration && audio.duration - audio.currentTime < 0.08)) next();
      else if (still < 5) audio.play().catch(() => {});
      else if (still < 60) { if (still % 5 === 0) { pend = inChunk(); audio.dataset.i = ''; start(); } } // for example while headphones reconnect
      else { still = 0; stop(); }
    }
  } else {
    still = 0;
    if (status === 'loading') {
      if (busy && Date.now() - asked > 90000) trouble('no answer for 90 seconds');
      else if (!busy) (cache.has(i) && enough() ? start : pump)();
    }
  }
}, 1000);
chrome.runtime.onMessage.addListener((m, _, reply) => {
  if (m.to !== 'off') return;
  if (m.cmd === 'warm') { open(m.article, 0, m.speed); status = 'ready'; pump(); }
  if (m.cmd === 'open' && !(status === 'ready' && job.url === m.article.url && job.words === m.article.words)) open(m.article, m.frac, m.speed);
  if (m.tab && job && m.url === job.url) job.tab = m.tab;
  if (m.cmd === 'sentences') return reply(job && job.id === m.job ? job.chunks.map((c) => c.t) : null);
  if (m.cmd === 'play') play();
  if (m.cmd === 'stop') stop();
  if (m.cmd === 'seek') seek(m.frac);
  if (m.cmd === 'speed') { speed = m.speed; audio.playbackRate = audio.defaultPlaybackRate = rate(); save(); }
  reply(job ? state() : null);
});
setInterval(() => {
  if (status === 'playing') save();
  if (status === 'playing' || status === 'loading') idle = 0;
  else if ((idle = (idle || 0) + 2) >= 300) chrome.runtime.sendMessage({ to: 'sw', cmd: 'close' }); // frees memory; Play picks up from the saved place
}, 2000);
