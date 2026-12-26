import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { pdfjs } from './pdf.js';
import { DECK_ENDPOINT } from './supabaseClient.js';
import { isOwnBrowser } from './deckOwner.js';

const PING_EVERY_MS = 15000;
const SWIPE_MIN_PX = 40;
const WHEEL_MIN_DELTA = 30;
const WHEEL_QUIET_MS = 200; // a trackpad gesture ends after this long without events
const INPUT_IGNORE_MS = 1000; // scanners fire synthetic input right after load
const MOUSE_MOVES_NEEDED = 8;

// Body is JSON sent as text/plain: a "simple" request, so no CORS preflight,
// and keepalive lets the last ping go out while the tab is closing.
function post(body, keepalive = false) {
  return fetch(DECK_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify(body),
    keepalive,
  });
}

function safeLink(url) {
  try {
    const u = new URL(url);
    return ['http:', 'https:', 'mailto:'].includes(u.protocol) ? u.toString() : null;
  } catch {
    return null;
  }
}

export default function DeckViewer({ token }) {
  const [status, setStatus] = useState('loading'); // loading | ready | notfound | error
  const [doc, setDoc] = useState(null);
  const [title, setTitle] = useState('');
  const [page, setPage] = useState(1);
  const [links, setLinks] = useState([]);
  const [size, setSize] = useState({ w: 0, h: 0 });

  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const viewIdRef = useRef(null);
  const pageRef = useRef(1);
  const secondsRef = useRef(0); // visible seconds on the current page not yet sent
  const lastTickRef = useRef(null);
  const humanRef = useRef(false); // real input seen, see the effect below

  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  // Open the link: record a view, get the signed PDF URL, load the PDF.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await post({ action: 'open', token, own: isOwnBrowser() });
        if (res.status === 404) { setStatus('notfound'); return; }
        if (!res.ok) throw new Error(`open ${res.status}`);
        const data = await res.json();
        viewIdRef.current = data.viewId;
        setTitle(data.title || 'Talent In Scope');
        document.title = data.title || 'Talent In Scope';
        const pdf = await pdfjs.getDocument({ url: data.url }).promise;
        if (cancelled) return;
        setDoc(pdf);
        setStatus('ready');
        lastTickRef.current = Date.now();
      } catch (e) {
        console.error(e);
        if (!cancelled) setStatus('error');
      }
    })();
    return () => { cancelled = true; };
  }, [token]);

  // Time tracking: count seconds only while the tab is visible.
  const tick = useCallback(() => {
    const now = Date.now();
    if (lastTickRef.current && document.visibilityState === 'visible') {
      secondsRef.current += (now - lastTickRef.current) / 1000;
    }
    lastTickRef.current = now;
  }, []);

  const flush = useCallback((keepalive = false) => {
    tick();
    const viewId = viewIdRef.current;
    const seconds = Math.round(secondsRef.current);
    if (!viewId) return;
    secondsRef.current -= seconds;
    // A page opened briefly still counts as seen, with 0 seconds.
    post({ action: 'ping', viewId, page: pageRef.current, seconds: Math.min(seconds, 60), human: humanRef.current }, keepalive)
      .catch(() => {});
  }, [tick]);

  useEffect(() => {
    if (status !== 'ready') return;
    const timer = setInterval(() => flush(), PING_EVERY_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush(true);
      else lastTickRef.current = Date.now();
    };
    const onHide = () => flush(true);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onHide);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onHide);
    };
  }, [status, flush]);

  const goTo = useCallback((n) => {
    if (!doc) return;
    const next = Math.max(1, Math.min(doc.numPages, n));
    if (next === pageRef.current) return;
    flush();
    pageRef.current = next;
    setPage(next);
  }, [doc, flush]);

  // First page counts as seen as soon as it shows.
  useEffect(() => {
    if (status === 'ready') flush();
  }, [status, flush]);

  // Keyboard navigation.
  useEffect(() => {
    const onKey = (e) => {
      if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); goTo(pageRef.current + 1); }
      if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); goTo(pageRef.current - 1); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goTo]);

  // Real mouse, touch, wheel or keyboard input tells a reader from an e-mail
  // security scanner.
  useEffect(() => {
    if (status !== 'ready') return;
    const readyAt = Date.now();
    let moves = 0;
    const events = ['mousemove', 'touchstart', 'wheel', 'keydown'];
    const stop = () => events.forEach((n) => window.removeEventListener(n, onInput));
    const onInput = (e) => {
      if (!e.isTrusted || Date.now() - readyAt < INPUT_IGNORE_MS) return;
      if (e.type === 'mousemove') {
        moves += 1;
        if (moves < MOUSE_MOVES_NEEDED) return;
      }
      humanRef.current = true;
      stop();
      flush();
    };
    events.forEach((n) => window.addEventListener(n, onInput, { passive: true }));
    return stop;
  }, [status, flush]);

  // While the reader has pinch-zoomed in, dragging pans the slide.
  const [zoomed, setZoomed] = useState(false);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => setZoomed(vv.scale > 1.05);
    vv.addEventListener('resize', onResize);
    return () => vv.removeEventListener('resize', onResize);
  }, []);

  // Swipe left or up for the next page, right or down for the previous one.
  const touchRef = useRef(null);
  const onTouchStart = (e) => {
    const t = e.touches[0];
    touchRef.current = e.touches.length === 1 && !zoomed ? { x: t.clientX, y: t.clientY } : null;
  };
  const onTouchEnd = (e) => {
    const start = touchRef.current;
    touchRef.current = null;
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    const d = Math.abs(dx) > Math.abs(dy) ? dx : dy;
    if (Math.abs(d) >= SWIPE_MIN_PX) goTo(pageRef.current + (d < 0 ? 1 : -1));
  };

  // Mouse wheel and trackpad: one page per gesture, however long it is.
  const wheelRef = useRef({ last: 0, sum: 0, turned: false });
  const onWheel = (e) => {
    if (e.ctrlKey) return; // browser zoom
    const w = wheelRef.current;
    const now = Date.now();
    if (now - w.last > WHEEL_QUIET_MS) { w.sum = 0; w.turned = false; }
    w.last = now;
    // Firefox reports mouse wheels in lines, not pixels.
    const unit = e.deltaMode === 0 ? 1 : 40;
    w.sum += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * unit;
    if (w.turned || Math.abs(w.sum) < WHEEL_MIN_DELTA) return;
    w.turned = true;
    goTo(pageRef.current + (w.sum > 0 ? 1 : -1));
  };

  // Re-render on resize.
  const [stageBox, setStageBox] = useState({ w: 0, h: 0 });
  useEffect(() => {
    if (!stageRef.current) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setStageBox({ w: width, h: height });
    });
    ro.observe(stageRef.current);
    return () => ro.disconnect();
  }, [status]);

  // Render the current page and its link areas.
  useEffect(() => {
    if (!doc || !stageBox.w || !stageBox.h) return;
    let cancelled = false;
    let task;
    (async () => {
      const p = await doc.getPage(page);
      const base = p.getViewport({ scale: 1 });
      const scale = Math.min(stageBox.w / base.width, stageBox.h / base.height);
      const viewport = p.getViewport({ scale });
      const dpr = window.devicePixelRatio || 1;
      const canvas = canvasRef.current;
      if (!canvas || cancelled) return;
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;
      task = p.render({
        canvasContext: canvas.getContext('2d'),
        viewport,
        transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null,
      });
      await task.promise.catch(() => {});
      if (cancelled) return;
      setSize({ w: Math.floor(viewport.width), h: Math.floor(viewport.height) });

      const annots = await p.getAnnotations();
      if (cancelled) return;
      setLinks(
        annots
          .filter((a) => a.subtype === 'Link' && a.url && safeLink(a.url))
          .map((a, i) => {
            const [x1, y1, x2, y2] = viewport.convertToViewportRectangle(a.rect);
            return {
              key: i,
              href: safeLink(a.url),
              left: Math.min(x1, x2),
              top: Math.min(y1, y2),
              width: Math.abs(x2 - x1),
              height: Math.abs(y2 - y1),
            };
          })
      );
    })();
    return () => { cancelled = true; task?.cancel(); };
  }, [doc, page, stageBox]);

  if (status === 'notfound' || status === 'error') {
    return (
      <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <img src="/logo.png" alt="Talent In Scope" className="w-14 h-14 rounded-xl" />
        <h1 className="text-xl font-semibold">
          {status === 'notfound' ? 'Bu bağlantı geçerli değil' : 'Sunum şu anda açılamadı'}
        </h1>
        <p className="text-slate-400 max-w-md">
          {status === 'notfound'
            ? 'Bağlantının süresi dolmuş ya da kapatılmış olabilir.'
            : 'Lütfen biraz sonra tekrar deneyin.'}{' '}
          Sorunuz için <a className="underline" href="mailto:hello@talentinscope.com">hello@talentinscope.com</a>
        </p>
      </div>
    );
  }

  const total = doc?.numPages ?? 0;

  return (
    <div className="h-screen supports-[height:100dvh]:h-[100dvh] overscroll-none bg-slate-900 text-slate-100 flex flex-col select-none">
      <header className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-slate-800">
        <a href="https://talentinscope.com" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2">
          <img src="/logo.png" alt="" className="w-8 h-8 rounded-lg" />
          <span className="font-semibold">Talent In Scope</span>
        </a>
        <span className="hidden sm:block text-sm text-slate-400 truncate max-w-[50%]">{title}</span>
      </header>

      <main
        ref={stageRef}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        onTouchCancel={() => { touchRef.current = null; }}
        onWheel={onWheel}
        style={{ touchAction: zoomed ? 'auto' : 'pinch-zoom' }}
        className="flex-1 min-h-0 flex items-center justify-center p-3 sm:p-6"
      >
        {status === 'loading' ? (
          <div className="text-slate-400">Sunum yükleniyor…</div>
        ) : (
          <div className="relative shadow-2xl" style={{ width: size.w || undefined, height: size.h || undefined }}>
            <canvas ref={canvasRef} className="block rounded" />
            {links.map((l) => (
              <a
                key={l.key}
                href={l.href}
                target="_blank"
                rel="noopener noreferrer"
                className="absolute cursor-pointer"
                style={{ left: l.left, top: l.top, width: l.width, height: l.height }}
                aria-label={l.href}
              />
            ))}
          </div>
        )}
      </main>

      <footer className="flex items-center justify-center gap-4 py-3 border-t border-slate-800">
        <button
          onClick={() => goTo(page - 1)}
          disabled={page <= 1 || status !== 'ready'}
          className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-30"
          aria-label="Önceki sayfa"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <span className="text-sm tabular-nums text-slate-300 min-w-[4rem] text-center">
          {total ? `${page} / ${total}` : ''}
        </span>
        <button
          onClick={() => goTo(page + 1)}
          disabled={page >= total || status !== 'ready'}
          className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-30"
          aria-label="Sonraki sayfa"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </footer>
    </div>
  );
}
