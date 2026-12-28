/*! Hear & Read, copyright (C) 2026 Sayan Maiti, https://sayanmaiti.com
 * GPL-3.0 with additional terms: keep this notice. See LICENSE and NOTICE. */
// Marks the sentence being read. Uses Chrome's highlight feature, so the page's own content is never changed.
import { show } from './note.js';
export const SKIP = '.footnote,.footnotes,.footnote-anchor,.footnote-ref,[role=doc-endnotes],[role=doc-footnote],[role=doc-noteref],[role=dialog],form,[class*=subscription-widget],[class*=subscribe-widget],[class*=newsletter-signup]';
export const isNote = (e) => /^[\[(]?(\d{1,3}|[*†‡])[\])]?$/.test(e.textContent.trim()); // a footnote number
const OUT = SKIP + ',script,style,noscript,template,nav,button,sup,figcaption,textarea,svg';
let text = '', at = [], all = [], job = '', place = [], lastN = -1, touched = 0;
function index() { // the page's words as one string, with the place each letter came from
  text = ''; at = []; let space = true;
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeType === 1 ? (n.matches(OUT) || (n.matches('a[href*="#"]') && isNote(n)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP) : NodeFilter.FILTER_ACCEPT)
  });
  const buf = [];
  for (let n; (n = w.nextNode());) for (let i = 0; i < n.data.length; i++) {
    const sp = /\s/.test(n.data[i]);
    if (sp && space) continue;
    buf.push(sp ? ' ' : n.data[i]); at.push([n, i]); space = sp;
  }
  text = buf.join('');
}
function range([k, len]) {
  const [a, i] = at[k], [b, j] = at[k + len - 1], r = document.createRange();
  if (!a.isConnected || !b.isConnected) return null;
  r.setStart(a, i); r.setEnd(b, j + 1);
  return r;
}
// Finds a place for every sentence before the first is shown. Each must lie below the one before it, so the mark
// only ever moves from top to bottom, even if a menu, a summary or a comment repeats the same words.
function align() {
  index();
  const spots = all.map((s) => {
    for (const q of [s, s.replace(/\.$/, '')]) {
      const r = [];
      for (let k = text.indexOf(q); k >= 0 && r.length < 40; k = text.indexOf(q, k + 1)) if (range([k, q.length])?.getClientRects().length) r.push([k, q.length]);
      if (r.length) return r;
    }
    return [];
  });
  const tails = []; // the longest run of sentences that appear in reading order
  spots.forEach((list, n) => {
    for (const [k, len] of [...list].reverse()) {
      let lo = 0, hi = tails.length;
      while (lo < hi) { const m = (lo + hi) >> 1; if (tails[m].k < k) lo = m + 1; else hi = m; }
      tails[lo] = { n, k, len, before: tails[lo - 1] };
    }
  });
  place = [];
  for (let e = tails.at(-1), next = Infinity; e; e = e.before) { // of several copies, take the one nearest to the next sentence
    const best = spots[e.n].filter(([k, len]) => k + len <= next && k >= e.k).at(-1) || [e.k, e.len];
    place[e.n] = best; next = best[0];
  }
}
function mark(m) {
  if (!m.hearRead) { CSS.highlights.delete('hear-read'); lastN = -1; return {}; }
  if (m.all) { all = m.all; job = m.job; place = []; }
  if (m.job !== job) return { need: true };
  if (!place.length) align();
  let r = place[m.n] && range(place[m.n]);
  if (place[m.n] && !r) { align(); r = place[m.n] && range(place[m.n]); } // the page redrew itself
  const jumped = lastN < 0 || m.n < lastN || m.n > lastN + 1;
  lastN = m.n;
  if (!r) return {}; // words that aren't on the page, such as "By" before a name: leave the mark where it is
  CSS.highlights.set('hear-read', new Highlight(r));
  const b = r.getBoundingClientRect(), below = b.bottom > innerHeight * 0.8, above = b.top < 60;
  // Follow the voice down the page. Only a jump with the slider may scroll up. Wait while the reader is scrolling.
  if ((jumped && (above || below)) || (below && Date.now() - touched > 5000))
    scrollBy({ top: b.top - innerHeight * 0.25, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  return {};
}
export function listen(url) {
  if (globalThis.__hearRead) return;
  globalThis.__hearRead = true;
  for (const e of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(e, () => { touched = Date.now(); }, { passive: true });
  chrome.runtime.onMessage.addListener((m, _, reply) => {
    if (m.hearReadHere) return reply(location.href.split('#')[0]);
    if ('hearReadNote' in m) { if (m.url === location.href.split('#')[0]) show(m.hearReadNote); return; }
    if ('hearRead' in m && m.url === location.href.split('#')[0]) reply(mark(m));
  });
}
