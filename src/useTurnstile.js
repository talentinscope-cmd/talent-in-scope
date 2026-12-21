import { useCallback, useEffect, useRef, useState } from 'react';

// Cloudflare Turnstile (invisible unless Cloudflare decides to show a check).
// The site key is public. On localhost we use Cloudflare's "always passes"
// test key, which the server rejects unless it also has the test secret.
const PROD_SITE_KEY = '0x4AAAAAAG7TzRmV_L8TuMRh';
const TEST_SITE_KEY = '1x00000000000000000000AA';
const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);
const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || (isLocal ? TEST_SITE_KEY : PROD_SITE_KEY);
const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let scriptPromise;
function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SCRIPT_SRC;
      s.async = true;
      s.defer = true;
      s.onload = () => resolve(window.turnstile);
      s.onerror = () => {
        scriptPromise = undefined;
        reject(new Error('turnstile_load_failed'));
      };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

export default function useTurnstile(language) {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const [token, setToken] = useState('');
  // 'loading' | 'ready' | 'error'; errorCode is Cloudflare's code (e.g. 110200 = hostname not allowed)
  const [status, setStatus] = useState('loading');
  const [errorCode, setErrorCode] = useState('');

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setErrorCode('');
    // If no token arrives in time, tell the user instead of leaving a dead button.
    const slowTimer = setTimeout(() => {
      if (!cancelled) setStatus((s) => (s === 'loading' ? 'error' : s));
    }, 15000);
    loadTurnstile()
      .then((turnstile) => {
        if (cancelled || !containerRef.current) return;
        widgetIdRef.current = turnstile.render(containerRef.current, {
          sitekey: SITE_KEY,
          action: 'contact',
          appearance: 'interaction-only',
          language: language === 'tr' ? 'tr' : 'en',
          callback: (t) => {
            setToken(t);
            setStatus('ready');
            setErrorCode('');
          },
          'expired-callback': () => {
            setToken('');
            setStatus('loading');
          },
          'error-callback': (code) => {
            console.warn('Turnstile error', code);
            setToken('');
            setStatus('error');
            setErrorCode(String(code ?? ''));
          },
        });
      })
      .catch(() => {
        if (cancelled) return;
        setToken('');
        setStatus('error');
        setErrorCode('script');
      });
    return () => {
      cancelled = true;
      clearTimeout(slowTimer);
      if (widgetIdRef.current !== null && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
      }
      widgetIdRef.current = null;
      setToken('');
    };
  }, [language]);

  const reset = useCallback(() => {
    setToken('');
    setStatus('loading');
    if (widgetIdRef.current !== null && window.turnstile) {
      window.turnstile.reset(widgetIdRef.current);
    }
  }, []);

  return { containerRef, token, status, errorCode, reset };
}
