/*! Hear & Read, copyright (C) 2026 Sayan Maiti, https://sayanmaiti.com
 * GPL-3.0 with additional terms: keep this notice. See LICENSE and NOTICE. */
import { normalize } from './normalize.js';
// Adds what the dictionary lacks: initials, possessives, hyphenated words and newer compound words.
const LET = { A: 'ˈA', B: 'bˈi', C: 'sˈi', D: 'dˈi', E: 'ˈi', F: 'ˈɛf', G: 'ʤˈi', H: 'ˈAʧ', I: 'ˈI', J: 'ʤˈA', K: 'kˈA', L: 'ˈɛl', M: 'ˈɛm', N: 'ˈɛn', O: 'ˈO', P: 'pˈi', Q: 'kjˈu', R: 'ˈɑɹ', S: 'ˈɛs', T: 'tˈi', U: 'jˈu', V: 'vˈi', W: 'dˈʌbᵊljˌu', X: 'ˈɛks', Y: 'wˈI', Z: 'zˈi' };
const AS_WORD = new Set('NASA NATO COVID AIDS OPEC UNESCO UNICEF NASDAQ SARS FIFA LIDAR RADAR LASER JPEG YOLO FOMO OK'.split(' '));
const LEX = { REVOLUT: 'ɹˈɛvəlˌut', SUBSTACK: 'sˈʌbstˌæk', ACEMOGLU: 'ˌɑʤəmˈOɡlu', COVID: 'kˈOvˌɪd', OK: 'ˌOkˈA', YOUTUBE: 'jˈutˌub', OPENAI: 'ˈOpən ˌAˈI', CHATGPT: 'ʧˈæt ʤˌipˌitˈi', IPHONE: 'ˈIfˌOn', IPHONES: 'ˈIfˌOnz', IPAD: 'ˈIpˌæd', EURO: 'jˈʊɹO', EUROS: 'jˈʊɹOz' };
const VOW = /[AIOQWYaeiouæɑɐɔəɚɛɜɪʊʌᵊ]/;
const s = (ph) => ph + (/[szʃʒʧʤ]$/.test(ph) ? 'ɪz' : /[ptkfθ]$/.test(ph) ? 's' : 'z');
const spell = (w) => [...w].map((c, i) => (i < w.length - 1 ? LET[c].replace('ˈ', 'ˌ') : LET[c])).join('');
export function makeG2P(lang) {
  const dict = lang.dictionary, has = (w) => Object.hasOwn(dict, w), get = (w) => (Array.isArray(dict[w]) ? dict[w].join('') : dict[w]);
  const raw = (t) => lang.generate(t).phonemes.join('');
  function word(w) { // null means the dictionary already does this well
    const U = w.toUpperCase(), caps = /^[A-Z]{2,5}$/;
    let m;
    if (LEX[U]) return LEX[U];
    if ((m = w.match(/^([A-Z]{2,5})('?s)$/)) && !AS_WORD.has(m[1])) return s(spell(m[1]));
    if (caps.test(w) && !AS_WORD.has(w) && (w.length <= 3 || !has(w))) return spell(w);
    if (/^\d/.test(w) || has(U) || w.length < 3) return null;
    if ((m = w.match(/^(.+)'s$/i))) return s(word(m[1]) ?? raw(m[1]));
    if (/^[A-Za-z]+$/.test(w)) {
      let best = null;
      for (let k = 3; k <= U.length - 3; k++) { // smartphone = smart + phone
        const a = U.slice(0, k), b = U.slice(k);
        if (has(a) && has(b) && (!best || Math.min(a.length, b.length) > Math.min(best[0].length, best[1].length))) best = [a, b];
      }
      if (best && w === w.toLowerCase()) return get(best[0]) + get(best[1]).replace(/ˌ/g, '').replace('ˈ', 'ˌ');
      const p = raw(w);
      return /ˈ/.test(p) ? p : p.replace(VOW, 'ˈ$&'); // unknown names still need one stressed syllable
    }
    return null;
  }
  return (text) => {
    let t = normalize(text);
    const letters = t.replace(/[^A-Za-z]/g, '');
    if (letters.length > 12 && letters === letters.toUpperCase()) t = t.toLowerCase(); // a heading typed in capitals
    t = t.replace(/[A-Za-z0-9']+(?:-[A-Za-z0-9']+)+/g, (w) => (has(w.toUpperCase()) ? w : w.replace(/-/g, ' ')));
    let out = '', last = 0;
    for (const m of t.matchAll(/[A-Za-z][A-Za-z']*/g)) {
      if (/[\d.]/.test(t[m.index - 1] || '') || (m[0].length === 1)) continue;
      const w = m[0].replace(/'+$/, ''), p = word(w);
      if (p == null) continue;
      if (m.index > last) out += raw(t.slice(last, m.index));
      out += p; last = m.index + m[0].length;
    }
    if (last < t.length) out += raw(t.slice(last));
    return out;
  };
}
