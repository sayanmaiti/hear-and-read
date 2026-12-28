/*! Hear & Read, copyright (C) 2026 Sayan Maiti, https://sayanmaiti.com
 * GPL-3.0 with additional terms: keep this notice. See LICENSE and NOTICE. */
let making;
async function offscreen() {
  if (await chrome.offscreen.hasDocument()) return false;
  await (making ??= chrome.offscreen.createDocument({ url: 'offscreen.html', reasons: ['AUDIO_PLAYBACK', 'WORKERS'], justification: 'Reads the article aloud while the popup is closed.' }).finally(() => { making = null; }));
  return true;
}
const off = (m) => chrome.runtime.sendMessage({ to: 'off', ...m });
async function handle(m) {
  if (m.cmd === 'snap') {
    await chrome.storage.session.set({ snap: m.snap });
    const t = m.snap.status === 'playing' || m.snap.status === 'loading' ? Math.floor(m.snap.frac * 100) + '%' : m.snap.status === 'error' ? '!' : '';
    chrome.action.setBadgeBackgroundColor({ color: '#17181b' }); chrome.action.setBadgeTextColor?.({ color: '#ffffff' });
    return chrome.action.setBadgeText({ text: t });
  }
  if (m.cmd === 'log') return chrome.storage.session.set({ log: m.log });
  if (m.cmd === 'mark') return m.tab && chrome.tabs.sendMessage(m.tab, { hearRead: m.text, n: m.n, url: m.url }).catch(() => {});
  if (m.cmd === 'state') {
    if (await chrome.offscreen.hasDocument()) { const s = await off({ cmd: 'state' }); if (s) return s; }
    const { snap } = await chrome.storage.session.get('snap');
    return snap && snap.status !== 'ready' ? { ...snap, status: snap.status === 'done' ? 'done' : 'stopped' } : null;
  }
  if (m.cmd === 'close') return chrome.offscreen.closeDocument();
  if (m.cmd === 'warm') { // prepare the opening lines while the popup is being read
    const s = await handle({ cmd: 'state' });
    if (s && s.status !== 'done' && s.status !== 'ready') return s;
    if (s?.status === 'ready' && s.url === m.article.url) return s;
    await chrome.storage.session.set({ article: m.article });
    await offscreen();
    return off({ cmd: 'warm', article: m.article, speed: m.speed });
  }
  if (m.cmd === 'open') {
    await chrome.storage.session.set({ article: m.article });
    await offscreen();
    await off({ cmd: 'open', article: m.article, speed: m.speed });
    return off({ cmd: 'play' });
  }
  if (await offscreen()) { // Chrome closed the hidden page while stopped: put the article back first
    const { article, snap } = await chrome.storage.session.get(['article', 'snap']);
    if (!article) return null;
    await off({ cmd: 'open', article, frac: snap?.status === 'done' ? 0 : snap?.frac, speed: snap?.speed });
  }
  return off(m.cmd === 'play' ? { cmd: 'play', tab: m.tab, url: m.url } : { ...m, to: 'off' });
}
chrome.runtime.onMessage.addListener((m, _, reply) => {
  if (m.to !== 'sw') return;
  handle(m).then(reply, (e) => reply({ status: 'error', error: String(e.message || e) }));
  return true;
});
