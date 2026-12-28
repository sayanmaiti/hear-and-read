/*! Hear & Read, copyright (C) 2026 Sayan Maiti, https://sayanmaiti.com
 * GPL-3.0 with additional terms: keep this notice. See LICENSE and NOTICE. */
// Turns written forms the pronunciation dictionary can't read into spoken words.
const ABBR = [[/\bDr\.(?=\s+[A-Z])/g, 'Doctor'], [/\bMr\.(?=\s)/g, 'Mister'], [/\bMrs\.(?=\s)/g, 'Missus'], [/\bMs\.(?=\s)/g, 'Miz'],
  [/\bProf\.(?=\s)/g, 'Professor'], [/\bSt\.(?=\s+[A-Z])/g, 'Saint'], [/\bvs\.?(?=\s)/g, 'versus'], [/\be\.g\.,?/gi, 'for example,'],
  [/\bi\.e\.,?/gi, 'that is,'], [/\betc\./g, 'et cetera.'], [/\bNo\.(?=\s*\d)/g, 'Number'], [/\bapprox\./gi, 'approximately']];
const CUR = { '$': ['dollar', 'cent'], '€': ['euro', 'cent'], '£': ['pound', 'pence'] };
const BIG = { k: 'thousand', K: 'thousand', m: 'million', M: 'million', mn: 'million', bn: 'billion', B: 'billion', b: 'billion', tn: 'trillion', T: 'trillion' };
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = '. . twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
function say(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '');
  if (n < 1000) return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + say(n % 100) : '');
  for (const [v, w] of [[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']]) if (n >= v) return say(Math.floor(n / v)) + ' ' + w + (n % v ? ' ' + say(n % v) : '');
}
const plural = (n, w) => (Number(String(n).replace(/,/g, '')) === 1 || w === 'pence' ? w : w + 's');
export function normalize(s) {
  s = s.replace(/[\u2018\u2019\u02BC]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\s*\u2013\s*(?=\d)/g, ' to ').replace(/\s*[\u2013\u2014]\s*/g, ' — ')
    .replace(/https?:\/\/\S+/g, 'link').replace(/\[\d+\]/g, '').replace(/\u00AD|\u200B/g, '');
  for (const [a, b] of ABBR) s = s.replace(a, b);
  s = s.replace(/([$€£])\s?(\d[\d,]*)(?:\.(\d+))?(?:\s?(k|K|mn|m|M|bn|b|B|tn|T|thousand|million|billion|trillion)\b)?/g, (m, c, a, d, x) => {
    const n = a;
    if (x) return `${n}${d ? '.' + d : ''} ${BIG[x] || x} ${CUR[c][0]}s`;
    if (d && d.length === 2 && Number(d)) return `${n} ${plural(n, CUR[c][0])} and ${Number(d)} ${plural(d, CUR[c][1])}`;
    return `${n}${d && Number(d) ? '.' + d : ''} ${plural(n, CUR[c][0])}`;
  });
  s = s.replace(/\b\d{1,3}(?:,\d{3})+\b|\b\d{5,15}\b/g, (n) => say(Number(n.replace(/,/g, ''))))
    .replace(/(\d)\s?%/g, '$1 percent').replace(/\s&\s/g, ' and ').replace(/(\d)\s?°\s?([CF])\b/g, (m, a, u) => `${a} degrees ${u === 'C' ? 'Celsius' : 'Fahrenheit'}`)
    .replace(/(\d)\s?km\/h\b/g, '$1 kilometers per hour').replace(/(\d)\s?km\b/g, '$1 kilometers').replace(/(\d)\s?kg\b/g, '$1 kilograms');
  s = s.replace(/\b[A-Z]\.(?:\s+[A-Z]\.)+(?=\s+[A-Z])/g, (m) => m.replace(/\./g, '')) // J. D. Vance
    .replace(/([A-Z][a-z]+ [A-Z])\.(?= [A-Z][a-z])/g, '$1'); // George W. Bush
  s = s.replace(/\b(?:[A-Z]\.){2,}/g, (m) => m.replace(/\./g, ' ').trim()); // U.S. -> U S
  return s.replace(/\s+/g, ' ').trim();
}
// One piece is one sentence, so a pause can only fall where a sentence ends. `gap` is the pause after it, in seconds.
const LONG = 380, SHORT = 25;
export function split(paragraphs) {
  const out = [], seg = new Intl.Segmenter('en', { granularity: 'sentence' });
  for (const p of paragraphs) {
    const parts = [...seg.segment(p)].map((x) => x.segment);
    for (let i = 0; i < parts.length - 1; i++) // the segmenter also breaks after "Dr." and initials; very short sentences join the next
      if (/\b(Dr|Mr|Mrs|Ms|Prof|St|vs|No|e\.g|i\.e|[A-Z])\.\s*$/.test(parts[i]) || parts[i].trim().length < SHORT) { parts[i] += parts[i + 1]; parts.splice(i + 1, 1); i--; }
    const first = out.length;
    for (let x of parts) {
      while (x.length > LONG) { // too long for the model: break where a reader would breathe
        const mid = x.length / 2, cuts = [/[;:]\s/g, /\s?\u2014\s?/g, /,\s(?=and|but|or|so|which|while|because|when)/g, /,\s/g, /\s/g];
        let k = 0;
        for (const re of cuts) { for (const m of x.matchAll(re)) { const at = m.index + m[0].length; if (at > 80 && at <= LONG && x.length - at > 40 && (!k || Math.abs(at - mid) < Math.abs(k - mid))) k = at; } if (k) break; }
        if (!k) k = LONG;
        out.push({ t: x.slice(0, k).trim(), gap: 0.15 }); x = x.slice(k);
      }
      if (/[\p{L}\p{N}]/u.test(x)) out.push({ t: x.trim(), gap: 0.35 });
    }
    if (out.length > first) out[out.length - 1].gap = 0.7;
  }
  return out;
}
