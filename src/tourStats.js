// Anonymous visit counter for the ad link /tur (see supabase/functions/tour).
// The visit id lives only in memory: nothing is written to the visitor's
// device, and a reload counts as a new visit.
import { isOwnBrowser } from './deckOwner.js';

const ENDPOINT = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/tour`;
const REPORT_EVERY_MS = 15000;
// The LinkedIn app can close the page without a closing event, so short visits
// also report early instead of staying at 0 seconds.
const EARLY_REPORTS_MS = [2000, 4000, 7000, 11000];
const INPUT_IGNORE_MS = 1000; // scanners fire synthetic input right after load
const MOUSE_MOVES_NEEDED = 8;

export const isTourPath = window.location.pathname.replace(/\/+$/, '') === '/tur';
// Local and preview builds share the live database, so they are not counted.
const isLiveSite = /(^|\.)talentinscope\.com$/.test(window.location.hostname);

let visit = null;
let lastTick = 0;
let lastSent = '';

function newId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function referrerKind() {
  if (!document.referrer) return '';
  return /^[a-z-]+:\/\/([^/]*\.)?(linkedin\.|lnkd\.in)/i.test(document.referrer) ? 'linkedin' : 'other';
}

function tick() {
  const now = Date.now();
  if (document.visibilityState === 'visible') visit.seconds += (now - lastTick) / 1000;
  lastTick = now;
}

function report() {
  const body = JSON.stringify({ ...visit, seconds: Math.min(Math.round(visit.seconds), 3600) });
  if (body === lastSent) return;
  lastSent = body;
  // keepalive lets the last report go out while the page closes.
  fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body, keepalive: true })
    .catch(() => {});
}

function watchHumanInput() {
  const startedAt = Date.now();
  let moves = 0;
  const events = ['mousemove', 'touchstart', 'wheel', 'keydown'];
  const onInput = (e) => {
    if (!e.isTrusted || Date.now() - startedAt < INPUT_IGNORE_MS) return;
    if (e.type === 'mousemove') {
      moves += 1;
      if (moves < MOUSE_MOVES_NEEDED) return;
    }
    events.forEach((n) => window.removeEventListener(n, onInput));
    updateTourVisit({ human: true });
  };
  events.forEach((n) => window.addEventListener(n, onInput, { passive: true }));
}

function watchForm() {
  const form = document.getElementById('contact-form');
  if (!form || typeof IntersectionObserver === 'undefined') return;
  const obs = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    obs.disconnect();
    updateTourVisit({ form: true });
  }, { threshold: 0.4 });
  obs.observe(form);
}

// Call once the landing page is on screen. Does nothing on other pages.
export function startTourVisit(language) {
  if (visit || !isTourPath || !isLiveSite) return;
  try {
    visit = {
      id: newId(), language, ref: referrerKind(), own: isOwnBrowser(),
      human: false, seconds: 0, step: 1, cta: false, form: false,
    };
    lastTick = Date.now();
    report();
    watchHumanInput();
    watchForm();
    const reportIfVisible = () => {
      tick();
      if (document.visibilityState === 'visible') report();
    };
    EARLY_REPORTS_MS.forEach((ms) => setTimeout(reportIfVisible, ms));
    setInterval(reportIfVisible, REPORT_EVERY_MS);
    document.addEventListener('visibilitychange', () => {
      // On hide the elapsed time still belongs to the visible page.
      if (document.visibilityState === 'hidden') {
        visit.seconds += (Date.now() - lastTick) / 1000;
        report();
      }
      lastTick = Date.now();
    });
    window.addEventListener('pagehide', () => { tick(); report(); });
  } catch {
    // counting must never break the page
  }
}

export function updateTourVisit(changes) {
  if (!visit) return;
  tick();
  Object.assign(visit, changes, { step: Math.max(visit.step, changes.step ?? 1) });
  report();
}

// Marks a contact request as sent from the ad page.
export function contactSource() {
  return isTourPath && !isOwnBrowser() ? 'tur' : undefined;
}
