/*! Hear & Read, copyright (C) 2026 Sayan Maiti, https://sayanmaiti.com
 * GPL-3.0 with additional terms: keep this notice. See LICENSE and NOTICE. */
const FORM = 'https://docs.google.com/forms/d/e/1FAIpQLSewA8Yt3zw7LGrBx1TZs7Znh1IjWKrSGIsteVUX80fwr1Kd4g/viewform';
const LINK = 'entry.78417060'; // the form's question for the article link
const $ = (id) => document.getElementById(id), WPM = 172, SPEEDS = [1, 1.25, 1.5, 1.75, 2];
const sw = (cmd, x) => chrome.runtime.sendMessage({ to: 'sw', cmd, ...x });
let page = null, address = '', why = '', st = null, speed = 1, dragging = false, hinted = false;
async function read() {
  const q = Number(new URLSearchParams(location.search).get('tab'));
  const tab = q ? await chrome.tabs.get(q) : (await chrome.tabs.query({ active: true, currentWindow: true }))[0], id = tab?.id;
  address = tab?.url || '';
  try {
    const [r] = await chrome.scripting.executeScript({ target: { tabId: id }, files: ['extract.js'] });
    const a = r?.result;
    if (!a) { why = 'none'; return; }
    const l = await chrome.i18n.detectLanguage(a.paragraphs.join(' ').slice(0, 3000));
    if (l.languages[0] && l.languages[0].language !== 'en' && l.languages[0].percentage > 60) { why = 'lang'; return; }
    page = { ...a, tab: id };
    chrome.scripting.insertCSS({ target: { tabId: id }, css: '::highlight(hear-read){background-color:#ffe08a;color:#17181b}' });
  } catch { why = 'none'; }
}
const MSG = {
  none: ['No article on this page', 'Open an article, or select the text you want to hear.'],
  lang: ['English only for now', 'This article seems to be in another language.'],
  error: ['The sound stopped', 'Press Play to carry on from here.']
};
const STATUS = { playing: 'Playing', stopped: 'Stopped', done: 'Finished', error: 'Stopped' };
function draw() {
  const live = st && (st.status === 'playing' || st.status === 'loading');
  const mine = st && st.status !== 'ready' && (live || (page ? st.url === page.url : st.status !== 'done')); // show the running article, else this page
  const a = mine ? st : page, s = mine ? st.status : a ? 'ready' : why;
  $('article').hidden = !a;
  $('go').hidden = !a;
  $('other').hidden = !(live && page && st.url !== page.url);
  const wait = mine && (a.note === 'wait' || (s === 'loading' && !a.begun));
  $('bars').hidden = !wait;
  const label = wait ? (a.begun ? 'Buffering…' : 'Starting…') : mine ? (s === 'stopped' && a.note === 'paused' ? 'Paused by media key' : s === 'loading' ? 'Playing' : STATUS[s]) : a ? 'Ready' : '';
  if ($('status').textContent !== label) $('status').textContent = label;
  const m = MSG[s]; $('message').hidden = !m; if (m) { $('mt').textContent = m[0]; $('mb').textContent = m[1]; }
  if (!a) return;
  if (st?.stats?.took) $('status').title = `Makes ${(st.stats.audio / st.stats.took).toFixed(1)} minutes of 1x listening per minute`;
  const f = mine && s !== 'done' ? (dragging ? $('pos').value / 1000 : a.frac) : mine ? 1 : 0;
  const total = Math.max(1, Math.round(a.words / WPM / speed)), on = mine && s !== 'done';
  $('title').textContent = a.title;
  $('link').hidden = !mine;
  $('min').textContent = on ? Math.floor(f * total) : total;
  $('minl').textContent = on ? `of ${total} minute${total === 1 ? '' : 's'}` : `minute${total === 1 ? '' : 's'}`;
  $('pctbox').hidden = !mine; $('pct').textContent = Math.floor(f * 100) + '%';
  $('slider').hidden = !on; $('hint').hidden = hinted;
  if (!dragging) $('pos').value = f * 1000;
  $('pos').style.setProperty('--f', `calc(17px + (100% - 34px) * ${$('pos').value / 1000})`);
  $('pos').setAttribute('aria-valuetext', Math.floor(f * 100) + ' percent');
  $('go').className = live ? 'stop' : ''; $('go').textContent = live ? 'Stop' : 'Play';
  [...$('speeds').children].forEach((b, i) => b.setAttribute('aria-pressed', SPEEDS[i] === speed));
}
let acting = 0;
async function act(p) { acting++; try { const r = await p; if (r) st = r; } finally { acting--; } draw(); }
async function poll() { if (acting || dragging) return; const r = await sw('state'); if (!acting && !dragging) { st = r; draw(); } } // empty once the article's page is closed
$('link').onclick = () => sw('show');
$('go').onclick = () => {
  const live = st && (st.status === 'playing' || st.status === 'loading');
  if (live) return act(sw('stop'));
  if (st && st.status !== 'ready' && (!page || st.url === page.url)) { st = { ...st, status: 'loading', begun: false, note: '' }; draw(); return act(sw('play', { tab: page?.tab, url: page?.url })); }
  st = { status: 'loading', frac: 0, url: page.url, title: page.title, words: page.words }; draw();
  act(sw('open', { article: page, speed }));
};
// The article's link for a feedback report. Everything after ? is dropped, because it can hold private keys, except plain page numbers and names.
function link(u) {
  try {
    const x = new URL(u); if (!/^https?:$/.test(x.protocol)) return '';
    const q = [...x.searchParams].filter(([k, v]) => /^(id|p|page|article|story|v)$/i.test(k) && v.length < 40);
    return x.origin + x.pathname + (q.length ? '?' + new URLSearchParams(q) : '');
  } catch { return ''; }
}
// Opens the feedback form in a new tab with the article's link and the technical record filled in. Nothing is sent until the person presses Submit.
$('feedback').onclick = async () => {
  const { log = [] } = await chrome.storage.session.get('log'), s = st || {};
  const chrome_ = navigator.userAgent.match(/Chrome\/(\d+)/)?.[1], os = navigator.userAgentData?.platform || '';
  const info = [`Hear & Read ${chrome.runtime.getManifest().version}, Chrome ${chrome_}, ${os}, ${navigator.hardwareConcurrency} cores`,
    `${s.status || why || 'ready'} at ${Math.floor((s.frac || 0) * 100)}%, ${speed}x, ${s.words || page?.words || 0} words` + (s.stats?.took ? `, voice ${(s.stats.audio / s.stats.took).toFixed(1)}x` : ''), ...log.slice(-15)].join('\n');
  chrome.tabs.create({ url: `${FORM}?usp=pp_url${LINK ? `&${LINK}=${encodeURIComponent(link(s.url && s.status !== 'ready' ? s.url : address).slice(0, 500))}` : ''}&entry.1930554141=${encodeURIComponent(info.slice(0, 1500))}` });
};
$('other').onclick = () => { act(sw('open', { article: page, speed })); };
SPEEDS.forEach((v) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = v + 'x'; b.onclick = () => { speed = v; chrome.storage.local.set({ speed }); draw(); if (st) act(sw('speed', { speed })); }; $('speeds').append(b); });
$('pos').oninput = () => { dragging = true; draw(); };
$('pos').onchange = async () => { const frac = $('pos').value / 1000; hinted = true; chrome.storage.local.set({ hinted }); st.frac = frac; await act(sw('seek', { frac })); dragging = false; };
({ speed = 1, hinted = false } = await chrome.storage.local.get(['speed', 'hinted']));
await read();
st = await sw('state', { fresh: true, url: page?.url });
draw();
if (page && (!st || st.status === 'done') && st?.url !== page.url) sw('warm', { article: page, speed }).then((r) => { if (!st || st.status === 'done') { st = r; draw(); } });
setInterval(poll, 500);
