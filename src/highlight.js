/*! Hear & Read, copyright (C) 2026 Sayan Maiti, https://sayanmaiti.com
 * GPL-3.0 with additional terms: keep this notice. See LICENSE and NOTICE. */
// Marks the sentence being read. Uses Chrome's highlight feature, so the page's own content is never changed.
export const SKIP = '.footnote,.footnotes,.footnote-anchor,.footnote-ref,[role=doc-endnotes],[role=doc-footnote],[role=doc-noteref],[role=dialog],form,[class*=subscription-widget],[class*=subscribe-widget],[class*=newsletter-signup]';
export const isNote = (e) => /^[\[(]?(\d{1,3}|[*†‡])[\])]?$/.test(e.textContent.trim()); // a footnote number
const OUT = SKIP + ',script,style,noscript,template,nav,button,sup,figcaption,textarea,svg';
let text = '', at = [], last = 0, lastN = -1, touched = 0;
function index() { // the page's visible words as one string, with the place each letter came from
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
function find(s) {
  for (const q of [s, s.replace(/\.$/, '')]) for (const from of [last, 0]) for (let k = text.indexOf(q, from); k >= 0; k = text.indexOf(q, k + 1)) {
    const [a, i] = at[k], [b, j] = at[k + q.length - 1], r = document.createRange();
    if (!a.isConnected || !b.isConnected) return null;
    r.setStart(a, i); r.setEnd(b, j + 1);
    if (r.getClientRects().length) { last = k; return r; } // skip hidden copies
  }
  return null;
}
function mark(s, n) {
  CSS.highlights.delete('hear-read');
  if (!s) { last = 0; lastN = -1; return; }
  if (n < lastN) last = 0; else if (n > lastN && lastN >= 0) last++; // the same sentence can appear twice
  lastN = n;
  if (!text) index();
  let r = find(s);
  if (!r) { index(); r = find(s); } // the page may have redrawn itself
  if (!r) return;
  CSS.highlights.set('hear-read', new Highlight(r));
  const b = r.getBoundingClientRect();
  if ((b.top < 80 || b.bottom > innerHeight - 80) && Date.now() - touched > 5000) // follow along, unless the reader is scrolling
    scrollBy({ top: b.top - innerHeight * 0.3, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
export function listen(url) {
  if (globalThis.__hearRead) return;
  globalThis.__hearRead = true;
  for (const e of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(e, () => { touched = Date.now(); }, { passive: true });
  chrome.runtime.onMessage.addListener((m) => { if ('hearRead' in m && m.url === location.href.split('#')[0]) mark(m.hearRead, m.n); });
}
