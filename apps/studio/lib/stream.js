'use client';
/**
 * The live connection to the Studio: one for the whole browser, shared by its tabs and by every component.
 * Browsers allow only 6 open connections to one host (HTTP/1.1), and each EventSource holds one. A page that was left can
 * keep its connection for a minute (Chrome), so a few fast page changes used them all up and the next page waited.
 * So: a page lets go when it is left, and of the tabs only the one that holds the lock connects. It passes everything on
 * to the others. When it goes away the browser gives the lock to the next one. Hidden tabs let go too.
 */
const LOCK = 'studio-live';
const TYPES = ['run', 'chat', 'log', 'approval'];
const HIDDEN_MS = 15000; // a hidden tab lets go after this
const QUIET_MS = 50000; // the Studio says something every 20 seconds. Silence for longer: the connection is dead, or the computer slept

/** `w` is the window (tests give their own). */
export function makeStream(w) {
  const subs = new Map(); let on = false; let es = null; let bus = null; let drop = null; let stop = null; let again = null; let watch = null; let hide = null;
  let heard = 0; let missed = false; const quiet = QUIET_MS + Math.random() * 5000; // missed: this tab was not listening for a while, so what it shows can be old
  const emit = (type, data) => { for (const fn of [...(subs.get(type) || [])]) { try { fn(data); } catch { /* one bad listener must not stop the rest */ } } };
  const wanted = () => [...subs.values()].some((s) => s.size);
  const tell = (type, data) => { bus?.postMessage({ type, data }); take(type, data); };
  function take(type, data) { heard = Date.now(); if (type === 'open') { if (data.again) emit('reconnect', {}); } else if (type !== 'ping') emit(type, data); }

  /** `back`: something was missed before this, so every tab loads again what it shows. */
  function connect(back) {
    disconnect(); let opened = back; heard = Date.now();
    const mine = es = new w.EventSource('/api/stream?logs=1');
    mine.onopen = () => { tell('open', { again: opened }); opened = true; };
    for (const t of TYPES) mine.addEventListener(t, (e) => tell(t, JSON.parse(e.data)));
    mine.addEventListener('ping', () => tell('ping'));
    mine.addEventListener('bye', () => { if (es === mine) { disconnect(); again = setTimeout(() => connect(true), 30000); } }); // the Studio closed it: this browser has newer ones
    // It connects again by itself, except after an answer that is not a stream (the Studio is just starting).
    mine.onerror = () => { if (es === mine && mine.readyState === 2) { disconnect(); again = setTimeout(() => connect(true), 3000); } };
  }
  function disconnect() { clearTimeout(again); again = null; if (es) { es.close(); es = null; } }

  /** Connect while this tab has the lock. When another tab has it, wait for it. */
  function lead(back, steal) {
    const locks = w.navigator?.locks; const ctl = new AbortController(); stop = () => ctl.abort(); const fine = () => on && !ctl.signal.aborted;
    if (!locks || !bus) { connect(back); return; }
    const hold = (b) => new Promise((r) => { drop = r; connect(b); });
    // Another tab took it because this one was silent: queue again.
    const lost = () => { if (fine()) { disconnect(); drop = null; lead(true); } };
    if (steal) { locks.request(LOCK, { steal: true }, () => (fine() ? hold(true) : undefined)).catch(lost); return; }
    locks.request(LOCK, { ifAvailable: true }, (lock) => {
      if (!fine()) return undefined; if (lock) return hold(back);
      if (back) emit('reconnect', {});
      locks.request(LOCK, { signal: ctl.signal }, () => (fine() ? hold(true) : undefined)).catch(lost); return undefined;
    }).catch(lost);
  }
  function start() {
    if (on || !wanted()) return; on = true; heard = Date.now(); clearTimeout(hide); if (w.document.hidden) hide = setTimeout(end, HIDDEN_MS);
    if (w.BroadcastChannel) { bus = new w.BroadcastChannel(LOCK); bus.onmessage = (e) => take(e.data.type, e.data.data); }
    lead(missed); missed = false;
    watch = setInterval(() => { if (Date.now() - heard < quiet) return; heard = Date.now(); if (es || again || !w.navigator?.locks || !bus) connect(true); else { stop(); lead(true, true); } }, 5000);
  }
  function end() {
    if (!on) return; on = false; missed = true; clearInterval(watch); clearTimeout(hide); disconnect(); stop?.(); drop?.(); drop = null; bus?.close(); bus = null;
  }
  if (w?.document) {
    w.document.addEventListener('visibilitychange', () => { clearTimeout(hide); if (w.document.hidden) hide = setTimeout(end, HIDDEN_MS); else start(); });
    w.addEventListener('pagehide', end); w.addEventListener('pageshow', (e) => { if (e.persisted) start(); }); // left, and back with the Back button
  }
  /** Listen for 'run', 'chat', 'log', 'approval' or 'reconnect' (the connection came back: reload what you show). Returns an unsubscribe function. */
  return function onStream(type, fn) {
    if (!subs.has(type)) subs.set(type, new Set());
    subs.get(type).add(fn); if (w?.document) start();
    return () => subs.get(type).delete(fn);
  };
}
export const onStream = makeStream(typeof window === 'undefined' ? null : window);
