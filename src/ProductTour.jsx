import React, { useState, useEffect, useRef, useCallback } from 'react';
import { track } from '@vercel/analytics';
import { ChevronLeft, ChevronRight, RotateCcw, ArrowRight, PlayCircle } from 'lucide-react';
import { isTourPath, updateTourVisit } from './tourStats.js';

// Screenshot aspect ratio (height / width) and frame aspect ratio (width / height).
const IMG_RATIO = 1418 / 1600;
const FRAME_RATIO = 16 / 10;

const IMAGES = {
  overview: '/tour/overview.webp',
  detail: '/tour/function-detail.webp'
};

// Focus boxes are fractions of the screenshot (x, y, w, h).
// zoom = how many times wider than the frame the screenshot is drawn.
const STEPS = [
  { image: 'overview', box: [0.04, 0.108, 0.415, 0.035], zoom: 1.6, mobileZoom: 2.2 },
  { image: 'overview', box: [0.04, 0.159, 0.893, 0.117], zoom: 1, mobileZoom: 1.15 },
  { image: 'overview', box: [0.04, 0.297, 0.893, 0.325], zoom: 1 },
  { image: 'overview', box: [0.04, 0.643, 0.893, 0.357], zoom: 1 },
  { image: 'detail', box: [0.04, 0.155, 0.893, 0.14], zoom: 1, mobileZoom: 1.15 },
  { image: 'detail', box: [0.645, 0.311, 0.287, 0.399], zoom: 1.5, mobileZoom: 1.6 }
];

// The ad link /tur opens on the at-risk teams; the home page keeps the order above.
const STEP_ORDER = isTourPath ? [3, 4, 5, 1, 0, 2] : [0, 1, 2, 3, 4, 5];

// On a phone, /tur zooms in on the team names and risk levels so they can be read.
const AD_PHONE_STEPS = {
  3: { image: 'overview', box: [0.04, 0.665, 0.44, 0.335], zoom: 2 }
};

const COPY = {
  tr: {
    badge: 'Ürün Turu',
    title: 'Paneli 1 dakikada keşfedin',
    intro: ', hangi ekiplerinizde ayrılma riskinin arttığını istifa gelmeden önce gösterir.',
    subtitle: 'Talent In Scope panelinin öne çıkan bölümlerini adım adım inceleyin.',
    step: 'Adım',
    of: '/',
    prev: 'Geri',
    next: 'İleri',
    restart: 'Baştan izle',
    finishCta: 'Bilgi talep edin',
    hotspot: 'Sonraki adıma geç',
    steps: [
      {
        title: 'Dönem seçin ve karşılaştırın',
        text: 'İncelemek istediğiniz ayı seçin, herhangi bir önceki ayla yan yana karşılaştırın. Veriler her ay güncellenir.'
      },
      {
        title: 'Temel göstergeler tek bakışta',
        text: 'Toplam çalışan sayınızı, ayrılma riski oranınızı ve sektör ortalamasını, önceki aya göre değişimiyle birlikte görün.'
      },
      {
        title: 'Trendi sektörle kıyaslayın',
        text: 'Şirketinizin ayrılma riski oranı ile sektör ortalamasını aylar boyunca aynı grafikte takip edin. Sapmaları erken fark edin.'
      },
      {
        title: 'Riskli fonksiyonları belirleyin',
        text: 'Mühendislik, satış, destek gibi fonksiyonlar risk seviyesine göre sıralanır. Elde tutma çabalarınızı en çok gereken yere odaklayın.'
      },
      {
        title: 'Fonksiyon detayına inin',
        text: 'Bir fonksiyonu seçtiğinizde oranı, sektörden farkı, ekip büyüklüğünü ve güncel risk seviyesini ayrı ayrı görürsünüz.'
      },
      {
        title: 'Risk geçmişini izleyin',
        text: 'Her ayın risk sınıflandırması tek listede. Orta riskten yüksek riske geçişi ne zaman başladığını hemen görün.'
      }
    ]
  },
  en: {
    badge: 'Product Tour',
    title: 'Explore the dashboard in 1 minute',
    intro: ' shows you which teams have a rising attrition risk before anyone resigns.',
    subtitle: 'Walk through the key parts of the Talent In Scope dashboard step by step.',
    step: 'Step',
    of: '/',
    prev: 'Back',
    next: 'Next',
    restart: 'Watch again',
    finishCta: 'Request information',
    hotspot: 'Go to next step',
    steps: [
      {
        title: 'Pick a period and compare',
        text: 'Choose the month you want to review and compare it side by side with any earlier month. Data is refreshed monthly.'
      },
      {
        title: 'Key metrics at a glance',
        text: 'See your total headcount, your attrition risk rate and the industry average, each with its change from last month.'
      },
      {
        title: 'Benchmark the trend',
        text: 'Track your company\'s attrition risk rate against the industry average month by month on one chart. Spot deviations early.'
      },
      {
        title: 'Find at-risk functions',
        text: 'Functions such as engineering, sales and support are ranked by risk level, so you can focus retention where it matters most.'
      },
      {
        title: 'Drill into a function',
        text: 'Select a function to see its rate, gap to industry, team size and current risk level on their own.'
      },
      {
        title: 'Follow the risk history',
        text: 'Every month\'s risk classification in one list. See exactly when a team moved from medium to high risk.'
      }
    ]
  }
};

const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

// Position (in % of the frame) of the screenshot so the focus box is centered.
function layoutFor(step, isSmall) {
  const [x, y, w, h] = step.box;
  const z = (isSmall && step.mobileZoom) || step.zoom;
  const heightRatio = z * IMG_RATIO * FRAME_RATIO; // image height / frame height
  const cx = x + w / 2;
  const cy = y + h / 2;
  const left = clamp(50 - cx * z * 100, 100 - z * 100, 0);
  const top = clamp(50 - cy * heightRatio * 100, 100 - heightRatio * 100, 0);
  return { width: `${z * 100}%`, left: `${left}%`, top: `${top}%` };
}

function safeTrack(name, props) {
  try {
    track(name, props);
  } catch (e) {
    // analytics must never break the page
  }
}

export default function ProductTour({ language = 'tr', onRequestInfo }) {
  const t = COPY[language] || COPY.tr;
  const [index, setIndex] = useState(0);
  const sectionRef = useRef(null);
  const startedRef = useRef(false);
  const seenRef = useRef(new Set([0]));
  const [isSmall, setIsSmall] = useState(false);
  const touchRef = useRef(null);
  const stepId = STEP_ORDER[index];
  const step = (isTourPath && isSmall && AD_PHONE_STEPS[stepId]) || STEPS[stepId];
  const copy = t.steps[stepId];
  const isLast = index === STEPS.length - 1;

  // Preload the second screenshot so switching is instant.
  useEffect(() => {
    Object.values(IMAGES).forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setIsSmall(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  // Count a tour view once the section is actually on screen.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          safeTrack('Product Tour Viewed', { lang: language });
          obs.disconnect();
        }
      },
      { threshold: 0.4 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const goTo = useCallback(
    (next, source) => {
      const target = clamp(next, 0, STEPS.length - 1);
      if (target === index) return;
      if (!startedRef.current) {
        startedRef.current = true;
        safeTrack('Product Tour Started', { lang: language });
      }
      if (!seenRef.current.has(target)) {
        seenRef.current.add(target);
        updateTourVisit({ step: target + 1 });
        safeTrack('Product Tour Step', { step: target + 1, lang: language, source });
        if (target === STEPS.length - 1) {
          safeTrack('Product Tour Completed', { lang: language });
        }
      }
      setIndex(target);
    },
    [index, language]
  );

  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goTo(index + 1, 'keyboard');
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goTo(index - 1, 'keyboard');
    }
  };

  const onTouchStart = (e) => {
    touchRef.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e) => {
    if (touchRef.current == null) return;
    const dx = e.changedTouches[0].clientX - touchRef.current;
    touchRef.current = null;
    if (Math.abs(dx) > 40) goTo(index + (dx < 0 ? 1 : -1), 'swipe');
  };

  const intro = (
    <>
      <strong className="font-semibold text-slate-900">Talent In Scope</strong>
      {t.intro}
    </>
  );
  const layout = layoutFor(step, isSmall);
  const [bx, by, bw, bh] = step.box;

  return (
    <section id="tour" ref={sectionRef} className={`bg-white border-t border-slate-200 md:scroll-mt-6 md:py-24 ${
        isTourPath ? 'scroll-mt-[52px] pt-5 pb-16' : 'scroll-mt-6 py-20'
      }`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className={`text-center md:mb-12 ${isTourPath ? 'mb-4' : 'mb-10'}`}>
          <div className={`items-center gap-2 px-4 py-2 bg-blue-100 text-blue-700 rounded-full text-sm font-medium mb-5 ${isTourPath ? 'hidden md:inline-flex' : 'inline-flex'}`}>
            <PlayCircle className="w-4 h-4" />
            {t.badge}
          </div>
          <h2 className={`md:text-4xl font-bold text-slate-900 md:mb-3 ${isTourPath ? 'text-2xl mb-1.5' : 'text-3xl mb-3'}`}>{t.title}</h2>
          {/* Below lg the step panel sits under the screenshot, so the intro goes here to be seen first. */}
          <p className={`lg:hidden md:text-xl text-slate-600 ${isTourPath ? 'text-base leading-snug' : 'text-lg'}`}>{intro}</p>
          <p className="hidden lg:block text-xl text-slate-600">{t.subtitle}</p>
        </div>

        <div
          className={`grid lg:grid-cols-[minmax(0,1fr)_360px] md:gap-6 lg:gap-8 items-stretch outline-none ${isTourPath ? 'gap-3' : 'gap-6'}`}
          tabIndex={0}
          onKeyDown={onKeyDown}
          aria-roledescription="carousel"
          aria-label={t.badge}
        >
          {/* Screenshot frame */}
          <div className="self-start rounded-2xl border border-slate-200 shadow-2xl overflow-hidden bg-slate-100">
            <div className={`items-center gap-1.5 px-4 py-2.5 bg-slate-50 border-b border-slate-200 ${isTourPath ? 'hidden md:flex' : 'flex'}`}>
              <span className="w-3 h-3 rounded-full bg-red-300" />
              <span className="w-3 h-3 rounded-full bg-amber-300" />
              <span className="w-3 h-3 rounded-full bg-green-300" />
              <span className="ml-3 flex-1 max-w-xs h-6 rounded-md bg-white border border-slate-200 text-[11px] text-slate-400 flex items-center px-3 truncate">
                Talent In Scope · Demo Company
              </span>
            </div>
            <div
              className="relative w-full overflow-hidden"
              style={{ aspectRatio: `${FRAME_RATIO}` }}
              onTouchStart={onTouchStart}
              onTouchEnd={onTouchEnd}
            >
              <div
                className="absolute transition-all duration-700 ease-in-out"
                style={{ ...layout, aspectRatio: `${1 / IMG_RATIO}` }}
              >
                {Object.entries(IMAGES).map(([key, src]) => (
                  <img
                    key={key}
                    src={src}
                    alt=""
                    draggable={false}
                    loading="lazy"
                    className={`absolute inset-0 w-full h-full select-none transition-opacity duration-500 ${
                      step.image === key ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                ))}
                {/* Spotlight */}
                <div
                  className="absolute rounded-xl ring-2 ring-blue-500 transition-all duration-700 ease-in-out pointer-events-none"
                  style={{
                    left: `${bx * 100}%`,
                    top: `${by * 100}%`,
                    width: `${bw * 100}%`,
                    height: `${bh * 100}%`,
                    boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.45)'
                  }}
                />
                {/* Hotspot */}
                <button
                  type="button"
                  onClick={() => (isLast ? goTo(0, 'hotspot') : goTo(index + 1, 'hotspot'))}
                  aria-label={t.hotspot}
                  className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-700 ease-in-out"
                  style={{ left: `${(bx + bw) * 100}%`, top: `${by * 100}%` }}
                >
                  <span className="relative flex w-5 h-5 md:w-6 md:h-6">
                    <span className="absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75 animate-ping" />
                    <span className="relative inline-flex w-full h-full rounded-full bg-blue-600 border-2 border-white shadow-lg" />
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Step panel */}
          {/* On /tur the buttons come before the text on a phone, so "next" is on the first screen. */}
          <div className={`flex flex-col rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-slate-100 md:p-8 ${isTourPath ? 'p-4' : 'p-6'}`}>
            <div className={`text-sm font-semibold text-blue-600 md:mb-3 ${isTourPath ? 'mb-1' : 'mb-3'}`}>
              {t.step} {index + 1} {t.of} {STEPS.length}
            </div>
            <div aria-live="polite" className={isTourPath ? 'contents md:block md:flex-1' : 'flex-1'}>
              {index === 0 && (
                <p className="hidden lg:block mb-5 pb-5 border-b border-slate-200 text-slate-700 leading-relaxed">{intro}</p>
              )}
              <h3 className={`md:text-2xl font-bold text-slate-900 mb-3 ${isTourPath ? 'text-lg' : 'text-xl'}`}>{copy.title}</h3>
              <p className={`text-slate-600 leading-relaxed ${isTourPath ? 'order-3 mt-4 md:mt-0' : ''}`}>{copy.text}</p>
            </div>

            <div className={`flex items-center gap-2 md:mt-6 md:mb-6 ${isTourPath ? 'order-4 md:order-none mt-4' : 'mt-6 mb-6'}`}>
              {STEPS.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => goTo(i, 'dot')}
                  aria-label={`${t.step} ${i + 1}`}
                  aria-current={i === index ? 'step' : undefined}
                  className={`h-2 rounded-full transition-all ${
                    i === index ? 'w-8 bg-blue-600' : 'w-2 bg-slate-300 hover:bg-slate-400'
                  }`}
                />
              ))}
            </div>

            <div className={`flex gap-3 ${isTourPath ? 'order-2 md:order-none' : ''}`}>
              <button
                type="button"
                onClick={() => goTo(index - 1, 'button')}
                disabled={index === 0}
                className="flex items-center justify-center gap-1 px-4 py-3 bg-white text-slate-700 rounded-xl font-semibold border border-slate-200 hover:bg-slate-50 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-5 h-5" />
                {t.prev}
              </button>
              {isLast ? (
                <button
                  type="button"
                  onClick={() => {
                    safeTrack('Product Tour CTA', { lang: language });
                    updateTourVisit({ cta: true });
                    onRequestInfo?.();
                  }}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-3 whitespace-nowrap bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl font-semibold hover:from-blue-700 hover:to-indigo-700 transition-all shadow-md"
                >
                  {t.finishCta}
                  <ArrowRight className="w-5 h-5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => goTo(index + 1, 'button')}
                  className="flex-1 flex items-center justify-center gap-1 px-4 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl font-semibold hover:from-blue-700 hover:to-indigo-700 transition-all shadow-md"
                >
                  {t.next}
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>
            {isLast && (
              <button
                type="button"
                onClick={() => goTo(0, 'restart')}
                className={`mt-3 flex items-center justify-center gap-2 text-sm text-slate-500 hover:text-slate-700 ${isTourPath ? 'order-5 md:order-none' : ''}`}
              >
                <RotateCcw className="w-4 h-4" />
                {t.restart}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
