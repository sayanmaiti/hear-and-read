/*! Hear & Read, copyright (C) 2026 Sayan Maiti, https://sayanmaiti.com
 * GPL-3.0 with additional terms: keep this notice. See LICENSE and NOTICE. */
// The small note on the article's page that says why the voice is silent. It lives beside the page's own content, in its own shadow.
const TEXT = { start: 'Starting…', wait: 'Buffering…', paused: 'Paused', error: 'The sound stopped' };
const CSS = `:host{all:initial;position:fixed;left:0;right:0;bottom:24px;z-index:2147483647;display:flex;justify-content:center;pointer-events:none}
:host([hidden]){display:none}
div{pointer-events:auto;box-sizing:border-box;display:flex;align-items:center;gap:12px;min-height:48px;padding:6px 20px 6px 12px;border-radius:24px;background:#17181b;color:#fff;font:600 16px/1.2 system-ui,sans-serif;white-space:nowrap;box-shadow:0 0 0 1px rgba(255,255,255,.18),0 6px 20px rgba(0,0,0,.28)}
div.ask{padding-right:6px}svg{flex:none}[hidden]{display:none!important}
i{display:inline-flex;align-items:center;gap:3px}b{width:3px;height:16px;border-radius:2px;background:#fff;animation:b .9s ease-in-out infinite}b:nth-child(2){animation-delay:.15s}b:nth-child(3){animation-delay:.3s}
@keyframes b{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}
button{all:unset;box-sizing:border-box;min-height:36px;padding:0 16px;border-radius:18px;background:#fff;color:#17181b;font:700 16px/36px system-ui,sans-serif;cursor:pointer}button:focus-visible{outline:3px solid #ffe08a;outline-offset:2px}
@media(prefers-reduced-motion:reduce){b{animation:none}}@media print{:host{display:none}}`;
let host, box, bars, label, play;
function build() {
  host = document.createElement('hear-read-note'); host.hidden = true;
  const root = host.attachShadow({ mode: 'closed' }), sheet = new CSSStyleSheet();
  sheet.replaceSync(CSS); root.adoptedStyleSheets = [sheet];
  const el = (n) => document.createElement(n), svg = (n, a) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const icon = svg('svg', { width: 26, height: 26, viewBox: '0 0 48 48', 'aria-hidden': 'true' });
  icon.append(svg('rect', { width: 48, height: 48, rx: 11, fill: '#c9331c' }), svg('path', { d: 'M9 27V21a15 14 0 0 1 30 0V27', fill: 'none', stroke: '#fff', 'stroke-width': 3.3 }), svg('path', { d: 'M6 24H12V36H6ZM36 24H42V36H36ZM15 21L22.500 24V39L15 36ZM33 21L25.500 24V39L33 36Z', fill: '#fff' }));
  box = el('div'); bars = el('i'); bars.append(el('b'), el('b'), el('b')); bars.ariaHidden = 'true';
  label = el('span'); label.setAttribute('role', 'status');
  play = el('button'); play.type = 'button'; play.textContent = 'Play'; play.setAttribute('aria-label', 'Play the article');
  play.onclick = () => { show('start'); try { chrome.runtime.sendMessage({ to: 'sw', cmd: 'play' }).catch(() => show('')); } catch { show(''); } };
  box.append(icon, bars, label, play); root.append(box);
}
export function show(k) {
  if (!TEXT[k]) { if (host) { host.hidden = true; label.textContent = ''; } return; }
  if (!host) build();
  if (!host.isConnected) document.documentElement.append(host);
  const ask = k === 'paused' || k === 'error';
  box.className = ask ? 'ask' : ''; play.hidden = !ask; bars.hidden = ask;
  host.hidden = false; label.textContent = TEXT[k];
}
