/*! Hear & Read, copyright (C) 2026 Sayan Maiti, https://sayanmaiti.com
 * GPL-3.0 with additional terms: keep this notice. See LICENSE and NOTICE. */
// Runs in the open tab, only after the person clicks the Hear & Read icon.
import { Readability } from '@mozilla/readability';
import { listen, SKIP, isNote } from './highlight.js';
export default (() => {
  const clean = (s) => s.replace(/\s+/g, ' ').trim();
  const words = (a) => a.join(' ').split(/\s+/).filter(Boolean).length;
  const url = location.href.split('#')[0];
  listen(url);
  const sel = clean(String(getSelection()));
  if (sel.split(' ').length >= 40) {
    const p = String(getSelection()).split(/\n+/).map(clean).filter(Boolean);
    return { url, title: document.title, paragraphs: p, words: words(p) };
  }
  const copy = document.cloneNode(true);
  copy.querySelectorAll(SKIP).forEach((e) => e.remove());
  copy.querySelectorAll('a[href*="#"]').forEach((e) => { if (isNote(e)) e.remove(); });
  copy.querySelectorAll('h2,h3,h4').forEach((e) => { // sites hide buttons in headings, and class names can make Readability drop them
    e.querySelectorAll('button,svg').forEach((b) => b.remove());
    [...e.attributes].forEach((x) => e.removeAttribute(x.name));
  });
  const a = new Readability(copy).parse();
  if (!a) return null;
  const doc = new DOMParser().parseFromString(a.content, 'text/html'), Q = 'p,h2,h3,h4,li,blockquote';
  doc.querySelectorAll('figure,figcaption,table,pre,sup,aside,footer,form,button,nav,style,script,math').forEach((e) => e.remove());
  const title = clean(a.title || document.title);
  const out = [/[.!?]$/.test(title) ? title : title + '.'];
  if (a.byline && a.byline.length < 60) { const b = clean(a.byline); out.push((/^by\b/i.test(b) ? b : 'By ' + b).replace(/\.?$/, '.')); }
  doc.querySelectorAll(Q).forEach((e) => {
    if (e.querySelector(Q)) return;
    let t = clean(e.textContent);
    if (!t || (t.length < 60 && /^(read more|see also|related|advertisement|share|subscribe|sign up)/i.test(t))) return;
    if (/^H\d$/.test(e.tagName) && clean(t.replace(/\.$/, '')) === title) return;
    out.push(/[.!?…:;"'”’)]$/.test(t) ? t : t + '.');
  });
  const n = words(out);
  return n < 120 ? null : { url, title, paragraphs: out, words: n };
})();
