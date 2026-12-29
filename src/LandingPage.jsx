import React, { useEffect, useLayoutEffect, useState } from 'react';
import { TrendingUp, BarChart3, Shield, ArrowRight, Check } from 'lucide-react';
import ProductTour from './ProductTour.jsx';
import { contactSource, isTourPath, startTourVisit } from './tourStats.js';
import LanguageMenu from './LanguageMenu.jsx';
import useTurnstile from './useTurnstile.js';
import { NOTICE_LINK, NOTICE_PATHS } from './PrivacyNotice.jsx';

const CONTACT_ENDPOINT = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/contact`;

const CONTACT_EMAIL = 'hello@talentinscope.com';

const translations = {
en: {
hero: {
title: 'Know Your Workforce',
subtitle: 'Before They Leave',
description: 'Track employee movement trends and compare your talent retention against industry standards. Make data-driven decisions to keep your best people.',
ctaPrimary: 'Access Dashboard Now',
ctaSecondary: 'Learn More'
},
features: {
title: 'Everything You Need to Retain Top Talent',
subtitle: 'Powerful insights updated monthly, with industry and job opening comparisons',
items: [
{
icon: 'TrendingUp',
title: 'Real-Time Workforce Intelligence',
description: 'View attrition risk statistics, fed by multiple data sources, through comprehensive monthly reports.'
},
{
icon: 'BarChart3',
title: 'Department-Level Insights',
description: 'Identify which teams have the highest turnover risk before it\'s too late. Focus retention efforts where they matter most.'
},
{
icon: 'Shield',
title: 'Industry Benchmarking',
description: 'Compare your retention rates against industry peers. Know if you\'re above or below market standards.'
}
]
},
benefits: {
title: 'Why Leading Companies Choose Talent In Scope',
items: [
'Reduce costly employee turnover by identifying flight risks early',
'Benchmark against competitors to stay competitive',
'Make proactive decisions instead of reactive firefighting',
'Simple monthly reports - no complex dashboards to learn',
'Private and secure - your data is never shared'
]
},
about: {
title: 'Nobody leaves overnight.',
description: 'First come the small signals. Most companies only notice them once the resignation letter lands. We wanted to change that. Talent In Scope shows you the signals in time, and keeps employee privacy protected.'
},
contact: {
title: 'Get Started',
subtitle: 'Request information to see how Talent In Scope can help your organization',
emailLabel: 'Corporate Email',
emailPlaceholder: 'you@company.com',
companyLabel: 'Company LinkedIn Page (optional)',
companyPlaceholder: 'https://linkedin.com/company/your-company',
profileLabel: 'Your LinkedIn Profile (optional)',
profilePlaceholder: 'https://linkedin.com/in/your-profile',
submitButton: 'Request Information',
submitting: 'Sending...',
successMessage: 'Thank you! We\'ll be in touch soon.',
errorMessage: 'Something went wrong. Please try again.',
rateLimitedMessage: 'Too many requests. Please try again a bit later.',
captchaLoading: 'Running a quick security check...',
captchaError: 'The security check could not load. Please disable ad or script blockers and refresh the page.',
privacyText: 'Talent In Scope uses this information to answer your request. Details:'
},
footer: {
tagline: 'Workforce Intelligence for Modern Companies',
copyright: '© 2025 Talent In Scope. All rights reserved.'
}
},
tr: {
hero: {
title: 'İşten Ayrılma Sinyallerini',
subtitle: 'Zamanında Alın',
description: 'Çalışan hareketlilik trendlerini takip edin ve yetenek tutma oranınızı sektör standartlarıyla karşılaştırın. En iyi çalışanlarınızı elde tutmak için veriye dayalı kararlar alın.',
ctaPrimary: 'Panele Erişin',
ctaSecondary: 'Daha Fazla Bilgi'
},
features: {
title: 'En İyi Yetenekleri Elde Tutmak İçin İhtiyacınız Olan Her Şey',
subtitle: 'Aylık olarak güncellenen güçlü içgörüler, sektör ve açık iş ilanı karşılaştırmaları',
items: [
{
icon: 'TrendingUp',
title: 'Gerçek Zamanlı İş Gücü İstihbaratı',
description: 'Kapsamlı aylık raporlarla farklı veri kaynaklarından beslenen ayrılma riski istatistiklerini görün.'
},
{
icon: 'BarChart3',
title: 'Departman Düzeyinde İçgörüler',
description: 'Çok geç olmadan hangi ekiplerin en yüksek işten ayrılma riskine sahip olduğunu belirleyin. Elde tutma çabalarınızı en önemli yerlere odaklayın.'
},
{
icon: 'Shield',
title: 'Sektör Kıyaslaması',
description: 'Elde tutma oranlarınızı sektördeki rakiplerinizle karşılaştırın. Pazar standartlarının üstünde mi altında mı olduğunuzu bilin.'
}
]
},
benefits: {
title: 'Önde Gelen Şirketler Neden Talent In Scope\'u Seçiyor',
items: [
'Kaçış risklerini erken belirleyerek maliyetli çalışan kaybını azaltın',
'Rekabetçi kalmak için rakiplerinizle kıyaslama yapın',
'Reaktif yangın söndürme yerine proaktif kararlar alın',
'Basit aylık raporlar - öğrenilecek karmaşık panel yok',
'Özel ve güvenli - verileriniz asla paylaşılmaz'
]
},
about: {
title: 'Kimse bir günde gitmez.',
description: 'Önce küçük sinyaller gelir. Çoğu şirket onları istifa mektubu masaya gelince fark eder. Biz daha erken fark edilsin istedik. Talent In Scope sinyalleri zamanında gösterir, çalışanların gizliliğini de korur.'
},
contact: {
title: 'Başlayın',
subtitle: 'Talent In Scope\'un organizasyonunuza nasıl yardımcı olabileceğini görmek için bilgi talep edin',
emailLabel: 'Kurumsal E-posta',
emailPlaceholder: 'siz@sirket.com',
companyLabel: 'Şirket LinkedIn Sayfası (isteğe bağlı)',
companyPlaceholder: 'https://linkedin.com/company/sirketiniz',
profileLabel: 'LinkedIn Profiliniz (isteğe bağlı)',
profilePlaceholder: 'https://linkedin.com/in/profiliniz',
submitButton: 'Bilgi Talep Et',
submitting: 'Gönderiliyor...',
successMessage: 'Teşekkürler! Kısa sürede sizinle iletişime geçeceğiz.',
errorMessage: 'Bir şeyler yanlış gitti. Lütfen tekrar deneyin.',
rateLimitedMessage: 'Çok fazla deneme yapıldı. Lütfen biraz sonra tekrar deneyin.',
captchaLoading: 'Kısa bir güvenlik kontrolü yapılıyor...',
captchaError: 'Güvenlik kontrolü yüklenemedi. Reklam veya script engelleyicinizi kapatıp sayfayı yenileyin.',
privacyText: 'Talent In Scope bu bilgileri talebinizi yanıtlamak için işler. Ayrıntılar:'
},
footer: {
tagline: 'Modern Şirketler İçin İş Gücü İstihbaratı',
copyright: '© 2025 Talent In Scope. Tüm hakları saklıdır.'
}
}
};

export default function LandingPage({ onAccessDashboard, language, setLanguage }) {
// Contact form state
const [email, setEmail] = useState('');
const [companyUrl, setCompanyUrl] = useState('');
const [profileUrl, setProfileUrl] = useState('');
const [isSubmitting, setIsSubmitting] = useState(false);
const [submitStatus, setSubmitStatus] = useState(''); // 'success' | 'error' | 'rate_limited'
const [honeypot, setHoneypot] = useState('');
const { containerRef: turnstileRef, token: turnstileToken, status: turnstileStatus, errorCode: turnstileError, reset: resetTurnstile } = useTurnstile(language);

const t = translations[language];

const handleContactSubmit = async (e) => {
e.preventDefault();

if (!email || !turnstileToken) {
return;
}

setIsSubmitting(true);
setSubmitStatus('');

try {
const res = await fetch(CONTACT_ENDPOINT, {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({
email,
companyUrl,
profileUrl,
language,
website: honeypot,
source: contactSource(),
turnstileToken
})
});
if (!res.ok) {
const data = await res.json().catch(() => ({}));
throw new Error(data.error || `HTTP ${res.status}`);
}

setSubmitStatus('success');
setEmail('');
setCompanyUrl('');
setProfileUrl('');

// Reset success message after 5 seconds
setTimeout(() => setSubmitStatus(''), 5000);
} catch (error) {
setSubmitStatus(error.message === 'rate_limited' ? 'rate_limited' : 'error');
} finally {
setIsSubmitting(false);
resetTurnstile();
}
};

const scrollToSection = (id) => {
document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
};

// Links from ads and posts can open the page at a section: /tur (short link
// to the product tour) or /#<section id>. React renders after the browser has
// already looked for the anchor, so the jump has to happen here.
useLayoutEffect(() => {
const id = window.location.hash.slice(1) || (isTourPath ? 'tour' : '');
if (id) document.getElementById(id)?.scrollIntoView({ behavior: 'instant' });
}, []);

// Ad visitors have no account, so on /tur the main button leads to the contact
// form instead of the dashboard login.
const primaryCta = isTourPath
? { label: t.contact.submitButton, onClick: () => scrollToSection('contact-form') }
: { label: t.hero.ctaPrimary, onClick: onAccessDashboard };

useEffect(() => startTourVisit(language), []); // eslint-disable-line react-hooks/exhaustive-deps

const iconComponents = {
TrendingUp,
BarChart3,
Shield
};

return (
<div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
{/* Header */}
<header className="bg-white/80 backdrop-blur-sm border-b border-slate-200 sticky top-0 z-50">
<div className={`max-w-7xl mx-auto md:px-6 md:py-5 ${isTourPath ? 'px-4 py-2' : 'px-6 py-5'}`}>
<div className="flex items-center justify-between">
<div className={`flex items-center md:gap-3 ${isTourPath ? 'gap-2' : 'gap-3'}`}>
<img src="/logo.png" alt="Talent In Scope" className={`md:w-12 md:h-12 rounded-xl ${isTourPath ? 'w-8 h-8' : 'w-12 h-12'}`} />
<span className={`md:text-2xl font-bold text-slate-900 ${isTourPath ? 'text-sm whitespace-nowrap' : 'text-2xl'}`}>Talent In Scope</span>
</div>
<div className={`flex items-center md:gap-4 ${isTourPath ? 'gap-1' : 'gap-4'}`}>
<LanguageMenu language={language} onChange={setLanguage} buttonClassName={`${isTourPath ? 'px-1 md:px-3' : 'px-3'} py-2 text-slate-600 hover:text-slate-900 transition-colors`} />
<button
onClick={primaryCta.onClick}
className={`md:px-6 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg font-medium hover:from-blue-700 hover:to-indigo-700 transition-all shadow-sm hover:shadow-md ${isTourPath ? 'px-3 text-xs md:text-base whitespace-nowrap' : 'px-6'}`}
>
{primaryCta.label}
</button>
</div>
</div>
</div>
</header>

{/* Hero Section */}
<section className="relative overflow-hidden">
<div className="absolute inset-0 bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 opacity-70" />
<div className="relative max-w-7xl mx-auto px-6 py-24 md:py-32">
<div className="text-center max-w-4xl mx-auto">
<div className="inline-flex items-center gap-2 px-4 py-2 bg-blue-100 text-blue-700 rounded-full text-sm font-medium mb-8">
<TrendingUp className="w-4 h-4" />
{t.features.subtitle}
</div>
<h1 className="text-5xl md:text-7xl font-bold text-slate-900 mb-6">
{t.hero.title}
<br />
<span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
{t.hero.subtitle}
</span>
</h1>
<p className="text-xl text-slate-600 mb-12 leading-relaxed">
{t.hero.description}
</p>
<div className="flex flex-col sm:flex-row gap-4 justify-center">
<button
onClick={primaryCta.onClick}
className="group px-8 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl font-semibold hover:from-blue-700 hover:to-indigo-700 transition-all shadow-lg hover:shadow-xl flex items-center justify-center gap-2"
>
{primaryCta.label}
<ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
</button>
<button
onClick={() => scrollToSection('features')}
className="px-8 py-4 bg-white text-slate-700 rounded-xl font-semibold hover:bg-slate-50 transition-all shadow-md hover:shadow-lg border border-slate-200"
>
{t.hero.ctaSecondary}
</button>
</div>
</div>
</div>
</section>

{/* Product Tour */}
<ProductTour language={language} onRequestInfo={() => scrollToSection('contact-form')} />

{/* Features Section */}
<section id="features" className="py-24 bg-white">
<div className="max-w-7xl mx-auto px-6">
<div className="text-center mb-16">
<h2 className="text-4xl font-bold text-slate-900 mb-4">
{t.features.title}
</h2>
<p className="text-xl text-slate-600">
{t.features.subtitle}
</p>
</div>
<div className="grid md:grid-cols-3 gap-8">
{t.features.items.map((feature, index) => {
const IconComponent = iconComponents[feature.icon];
return (
<div key={index} className="p-8 rounded-2xl bg-gradient-to-br from-slate-50 to-slate-100 hover:shadow-xl transition-all border border-slate-200">
<div className="w-14 h-14 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-xl flex items-center justify-center mb-6">
<IconComponent className="w-7 h-7 text-white" />
</div>
<h3 className="text-xl font-bold text-slate-900 mb-3">
{feature.title}
</h3>
<p className="text-slate-600 leading-relaxed">
{feature.description}
</p>
</div>
);
})}
</div>
</div>
</section>

{/* About Section */}
<section id="about" className="py-24 bg-slate-50 border-t border-slate-200">
<div className="max-w-3xl mx-auto px-6 text-center">
<h2 className="text-4xl font-bold text-slate-900 mb-6">
{t.about.title}
</h2>
<p className="text-xl text-slate-600 leading-relaxed mb-8">
{t.about.description}
</p>
<a href={`mailto:${CONTACT_EMAIL}`} className="text-lg font-semibold text-blue-600 hover:text-blue-700">
{CONTACT_EMAIL}
</a>
</div>
</section>

{/* Benefits Section */}
<section id="contact" className="py-24 bg-gradient-to-br from-blue-50 to-indigo-50">
<div className="max-w-7xl mx-auto px-6">
<div className="grid md:grid-cols-2 gap-12 items-center">
<div>
<h2 className="text-4xl font-bold text-slate-900 mb-6">
{t.benefits.title}
</h2>
<ul className="space-y-4">
{t.benefits.items.map((benefit, index) => (
<li key={index} className="flex items-start gap-3">
<div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
<Check className="w-4 h-4 text-white" />
</div>
<span className="text-lg text-slate-700">{benefit}</span>
</li>
))}
</ul>
</div>

{/* Contact Form */}
<div id="contact-form" className="scroll-mt-40 md:scroll-mt-28 bg-white rounded-2xl shadow-2xl p-8 border border-slate-200">
<div className="text-center mb-6">
<h3 className="text-2xl font-bold text-slate-900 mb-2">
{t.contact.title}
</h3>
<p className="text-slate-600">
{t.contact.subtitle}
</p>
</div>

{submitStatus === 'success' && (
<div className="mb-6 p-4 bg-green-50 border border-green-200 text-green-700 rounded-lg text-sm">
{t.contact.successMessage}
</div>
)}

{(submitStatus === 'error' || submitStatus === 'rate_limited') && (
<div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
{submitStatus === 'rate_limited' ? t.contact.rateLimitedMessage : t.contact.errorMessage}
</div>
)}

<form onSubmit={handleContactSubmit} className="space-y-4">
<div>
<label className="block text-sm font-medium text-slate-700 mb-2">
{t.contact.emailLabel} *
</label>
<input
type="email"
value={email}
onChange={(e) => setEmail(e.target.value)}
placeholder={t.contact.emailPlaceholder}
required
className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
/>
</div>

<div>
<label className="block text-sm font-medium text-slate-700 mb-2">
{t.contact.companyLabel}
</label>
<input
type="url"
value={companyUrl}
onChange={(e) => setCompanyUrl(e.target.value)}
placeholder={t.contact.companyPlaceholder}
className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
/>
</div>

<div>
<label className="block text-sm font-medium text-slate-700 mb-2">
{t.contact.profileLabel}
</label>
<input
type="url"
value={profileUrl}
onChange={(e) => setProfileUrl(e.target.value)}
placeholder={t.contact.profilePlaceholder}
className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
/>
</div>

{/* Honeypot: hidden from people, bots tend to fill it */}
<div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: '1px', height: '1px', overflow: 'hidden' }}>
<label>
Website
<input
type="text"
name="website"
tabIndex={-1}
autoComplete="off"
value={honeypot}
onChange={(e) => setHoneypot(e.target.value)}
/>
</label>
</div>

<div ref={turnstileRef} className="flex justify-center" />

{!turnstileToken && turnstileStatus === 'loading' && (
<p className="text-center text-sm text-slate-500">{t.contact.captchaLoading}</p>
)}
{!turnstileToken && turnstileStatus === 'error' && (
<p className="text-center text-sm text-red-600">
{t.contact.captchaError}{turnstileError ? ` (${turnstileError})` : ''}
</p>
)}

<p className="text-sm text-slate-600">
{t.contact.privacyText}{' '}
<a href={NOTICE_PATHS[language]} target="_blank" rel="noopener" className="font-medium text-blue-600 underline hover:text-blue-700">
{NOTICE_LINK[language]}
</a>
</p>

<button
type="submit"
disabled={isSubmitting || !email || !turnstileToken}
className="w-full py-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl font-semibold hover:from-blue-700 hover:to-indigo-700 transition-all shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
>
{isSubmitting ? t.contact.submitting : t.contact.submitButton}
</button>
</form>
</div>
</div>
</div>
</section>

{/* CTA Section */}
<section className="py-24 bg-gradient-to-r from-blue-600 to-indigo-600">
<div className="max-w-4xl mx-auto px-6 text-center">
<h2 className="text-4xl md:text-5xl font-bold text-white mb-6">
{language === 'en'
? 'Ready to Reduce Turnover?'
: 'İşten Ayrılmaları Azaltmaya Hazır mısınız?'}
</h2>
<p className="text-xl text-blue-100 mb-8">
{language === 'en'
? 'Join leading companies using data to retain their best talent.'
: 'En iyi yeteneklerini elde tutmak için veri kullanan önde gelen şirketlere katılın.'}
</p>
<div className="flex flex-col sm:flex-row gap-4 justify-center">
{!isTourPath && (
<button
onClick={onAccessDashboard}
className="px-8 py-4 bg-white text-blue-600 rounded-xl font-semibold hover:bg-blue-50 transition-all shadow-xl hover:shadow-2xl"
>
{t.hero.ctaPrimary}
</button>
)}
<button
onClick={() => scrollToSection('contact')}
className="px-8 py-4 bg-transparent text-white border-2 border-white rounded-xl font-semibold hover:bg-white/10 transition-all shadow-xl hover:shadow-2xl"
>
{t.contact.submitButton}
</button>
</div>
</div>
</section>

{/* Footer */}
<footer className="bg-slate-900 text-slate-300 py-12">
<div className="max-w-7xl mx-auto px-6">
<div className="flex flex-col md:flex-row justify-between items-center gap-6">
<div className="flex items-center gap-3">
<img src="/logo.png" alt="Talent In Scope" className="w-10 h-10 rounded-xl" />
<div>
<div className="font-bold text-white">Talent In Scope</div>
<div className="text-sm text-slate-400">{t.footer.tagline}</div>
</div>
</div>
<div className="text-sm text-slate-400 text-center md:text-right">
<a href={NOTICE_PATHS[language]} className="underline hover:text-white">{NOTICE_LINK[language]}</a>
<div className="mt-2">{t.footer.copyright}</div>
</div>
</div>
</div>
</footer>
</div>
);
}
