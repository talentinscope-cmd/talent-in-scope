import React, { useEffect, useState } from 'react';
import LanguageMenu from './LanguageMenu.jsx';

// KVKK (Law No. 6698, art. 10) privacy notice: /aydinlatma-metni and
// /privacy-notice. It informs only. By the Board's decision 2026/347 it must not
// ask for consent or acceptance ("kabul ediyorum"), because no processing below
// relies on consent.
//
// Keep it in step with what the site really stores: supabase/functions/contact,
// supabase/functions/deck, supabase/functions/tour, src/main.jsx (Vercel).

export const NOTICE_PATHS = { tr: '/aydinlatma-metni', en: '/privacy-notice' };

const CONTACT_EMAIL = 'hello@talentinscope.com';

// TODO before publishing: legal name and postal address of the data controller.
// While empty, the page shows a highlighted placeholder.
const CONTROLLER = { name: '', address: '' };

const UPDATED = { tr: '26 Aralık 2026', en: '26 December 2026' };

const content = {
  tr: {
    title: 'Kişisel Verilerin Korunması Aydınlatma Metni',
    updatedLabel: 'Son güncelleme',
    back: 'Ana sayfaya dön',
    missingName: '[Veri sorumlusunun unvanı eklenecek]',
    missingAddress: '[Adres eklenecek]',
    intro:
      'Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) uyarınca, talentinscope.com üzerinden hangi kişisel verilerinizi neden işlediğimizi ve haklarınızı açıklar. Yalnızca bilgilendirme amaçlıdır, sizden onay istemez.',
    controllerTitle: 'Veri sorumlusu',
    controllerLabels: { name: 'Unvan', address: 'Adres', email: 'E-posta' },
    purposesTitle: 'Hangi verileri, neden işliyoruz?',
    labels: { data: 'Veriler', purpose: 'Amaç', method: 'Toplama yöntemi', basis: 'Hukuki sebep' },
    purposes: [
      {
        title: 'Bilgi talep formu',
        data: 'E-posta adresiniz, yazdığınız şirket veya kişisel LinkedIn adresi, form dili, talebin zamanı ve reklam sayfamızdan gelip gelmediği.',
        purpose: 'Talebinizi yanıtlamak ve Talent In Scope hakkında sizinle görüşmek.',
        method: 'Formu doldurduğunuzda elektronik ortamda, kısmen otomatik yolla.',
        basis: 'Talebinizi yanıtlamaya yönelik meşru menfaatimiz (KVKK m. 5/2-f).',
      },
      {
        title: 'Formun güvenliği',
        data: 'IP adresiniz, tarayıcı ve cihaz bilginiz. IP adresinizi veritabanımıza açık haliyle değil, şifreleme yöntemiyle üretilen bir koda (hash) çevirerek kaydederiz.',
        purpose: 'Otomatik (bot) gönderimleri ve formun kötüye kullanılmasını engellemek.',
        method: 'Formun bulunduğu sayfada ve form gönderilirken, otomatik yolla.',
        basis: 'Sitemizin güvenliğini sağlamaya yönelik meşru menfaatimiz (KVKK m. 5/2-f).',
      },
      {
        title: 'Size özel sunum bağlantıları',
        data: 'Bağlantıyı hazırlarken girdiğimiz adınız, şirketiniz ve notumuz; sunumun açılma zamanı, hangi sayfada ne kadar kalındığı, sayfada fare, dokunma veya klavye kullanılıp kullanılmadığı, tarayıcı bilgisi ve IP adresinden üretilen kod.',
        purpose: 'Gönderdiğimiz sunumun incelenip incelenmediğini anlamak, görüşmemizi buna göre hazırlamak ve bağlantının kötüye kullanılmasını engellemek.',
        method: 'Ad ve şirket bilgisi sizinle yaptığımız görüşmelerden veya herkese açık iş bilgilerinizden; diğerleri sunum açıldığında otomatik yolla.',
        basis: 'İş görüşmelerimizi yürütmeye yönelik meşru menfaatimiz (KVKK m. 5/2-f).',
      },
      {
        title: 'Site kullanım istatistikleri',
        data: 'Açılan sayfa, gelinen site, ülke ve şehir düzeyinde konum, cihaz ve tarayıcı türü, sayfa hızı, ürün turunda gelinen adım ve sayfada geçirilen süre.',
        purpose: 'Siteyi ve reklamlarımızı iyileştirmek. Bu istatistikler adınızla, e-postanızla veya formdaki talebinizle eşleştirilmez.',
        method: 'Siteyi ziyaret ettiğinizde otomatik yolla. İstatistik için çerez kullanmayız. Dil tercihiniz yalnızca kendi tarayıcınızda saklanır.',
        basis: 'Sitemizi geliştirmeye yönelik meşru menfaatimiz (KVKK m. 5/2-f).',
      },
    ],
    transferTitle: 'Verileriniz kimlere aktarılıyor?',
    transferIntro:
      'Verilerinizi satmayız. Yalnızca siteyi ve iletişimimizi çalıştırmak için kullandığımız hizmet sağlayıcılara aktarırız. Bu sağlayıcılar yurt dışında olduğu için verileriniz yurt dışına aktarılır:',
    providers: [
      ['Supabase', 'form talepleri ile sunum ve ziyaret kayıtlarının saklandığı veritabanı (sunucu: İrlanda)'],
      ['Google (Gmail / Google Workspace)', 'form talebinin bize e-posta ile iletilmesi ve sizinle yazışma'],
      ['Cloudflare (Turnstile)', 'formu gönderenin bot olup olmadığının kontrolü'],
      ['Vercel', 'sitenin barındırılması, kullanım ve hız istatistikleri'],
    ],
    transferOutro:
      'Kanunen yetkili bir kurum talep ederse, verilerinizi hukuki yükümlülüğümüzü yerine getirmek için bu kurumla da paylaşabiliriz.',
    retentionTitle: 'Ne kadar saklıyoruz?',
    retention:
      'Form ve sunum kayıtlarını, talebinizi sonuçlandırmak ve sizinle görüşmeyi sürdürmek için gerekli olduğu sürece saklarız. Gerek kalmadığında veya haklı bir silme talebiniz olduğunda sileriz.',
    rightsTitle: 'Haklarınız',
    rights:
      'KVKK’nın 11. maddesi uyarınca verilerinizin işlenip işlenmediğini ve kimlere aktarıldığını öğrenebilir, bilgi isteyebilir, yanlış verilerin düzeltilmesini, verilerinizin silinmesini ve bunların aktarılan kişilere bildirilmesini talep edebilirsiniz. Yalnızca otomatik analizle aleyhinize çıkan bir sonuca itiraz edebilir, hukuka aykırı işleme nedeniyle uğradığınız zararın giderilmesini isteyebilirsiniz.',
    applyBefore: 'Talebinizi formda kullandığınız e-posta adresinden ',
    applyAfter:
      ' adresine veya yazılı olarak yukarıdaki adrese iletebilirsiniz. En geç 30 gün içinde ücretsiz yanıtlarız. İşlemin ayrıca bir maliyeti olursa Kurul’un belirlediği tarifedeki ücret istenebilir. Yanıtımız sizi tatmin etmezse Kişisel Verileri Koruma Kurulu’na şikâyette bulunabilirsiniz.',
  },
  en: {
    title: 'Privacy Notice',
    updatedLabel: 'Last updated',
    back: 'Back to home page',
    missingName: '[Legal name of the data controller to be added]',
    missingAddress: '[Address to be added]',
    intro:
      'This notice explains, under the Turkish Personal Data Protection Law No. 6698 (KVKK), which personal data we process through talentinscope.com, why we do so, and what your rights are. It is for information only and does not ask for your consent.',
    controllerTitle: 'Data controller',
    controllerLabels: { name: 'Name', address: 'Address', email: 'Email' },
    purposesTitle: 'What data do we process, and why?',
    labels: { data: 'Data', purpose: 'Purpose', method: 'How we collect it', basis: 'Legal basis' },
    purposes: [
      {
        title: 'Information request form',
        data: 'Your email address, the company or personal LinkedIn address you enter, the form language, the time of the request, and whether it came from our ad page.',
        purpose: 'To answer your request and talk with you about Talent In Scope.',
        method: 'Electronically and by partly automated means, when you fill in the form.',
        basis: 'Our legitimate interest in answering your request (KVKK art. 5/2-f).',
      },
      {
        title: 'Form security',
        data: 'Your IP address, and browser and device information. Our database stores your IP address only as a code produced by a cryptographic method (a hash), not in readable form.',
        purpose: 'To stop automated (bot) submissions and misuse of the form.',
        method: 'Automatically, on the page with the form and when the form is sent.',
        basis: 'Our legitimate interest in keeping our site secure (KVKK art. 5/2-f).',
      },
      {
        title: 'Presentation links made for you',
        data: 'Your name, your company and our note, which we enter when preparing the link; when the presentation was opened, how long each page was viewed, whether a mouse, touch or keyboard was used on the page, browser information, and a code produced from the IP address.',
        purpose: 'To understand whether the presentation we sent was viewed, prepare our conversation accordingly, and prevent misuse of the link.',
        method: 'Name and company from our conversations with you or your publicly available business information; the rest automatically when the presentation is opened.',
        basis: 'Our legitimate interest in conducting business discussions (KVKK art. 5/2-f).',
      },
      {
        title: 'Site usage statistics',
        data: 'Page opened, referring site, location at country and city level, device and browser type, page speed, the step reached in the product tour, and time spent on the page.',
        purpose: 'To improve the site and our ads. These statistics are not matched with your name, your email or your form request.',
        method: 'Automatically when you visit the site. We do not use cookies for statistics. Your language choice is stored only in your own browser.',
        basis: 'Our legitimate interest in improving our site (KVKK art. 5/2-f).',
      },
    ],
    transferTitle: 'Who receives your data?',
    transferIntro:
      'We do not sell your data. We transfer it only to the service providers we use to run the site and our communication. These providers are outside Türkiye, so your data is transferred abroad:',
    providers: [
      ['Supabase', 'the database that holds form requests, presentation records and visit records (server: Ireland)'],
      ['Google (Gmail / Google Workspace)', 'delivering form requests to us by email and corresponding with you'],
      ['Cloudflare (Turnstile)', 'checking whether the form is being sent by a bot'],
      ['Vercel', 'hosting the site, usage and speed statistics'],
    ],
    transferOutro:
      'If a legally authorised public body requests it, we may also share your data with that body to meet our legal obligations.',
    retentionTitle: 'How long do we keep it?',
    retention:
      'We keep form and presentation records for as long as needed to complete your request and continue our conversation with you. We delete them when they are no longer needed or when you make a justified deletion request.',
    rightsTitle: 'Your rights',
    rights:
      'Under article 11 of the KVKK, you can learn whether your data is processed and to whom it is transferred, request information, and ask for incorrect data to be corrected, for your data to be deleted, and for the recipients to be told about this. You can object to a result against you that comes solely from automated analysis, and claim compensation for damage caused by unlawful processing.',
    applyBefore: 'You can send your request from the email address you used in the form to ',
    applyAfter:
      ', or in writing to the address above. We answer free of charge within 30 days at the latest. If the request involves an additional cost, the fee in the tariff set by the Board may be charged. If you are not satisfied with our answer, you can complain to the Turkish Personal Data Protection Board.',
  },
};

function Value({ value, missing }) {
  return value || <mark className="bg-amber-200 px-1">{missing}</mark>;
}

function Section({ title, children }) {
  return (
    <section className="mt-10">
      <h2 className="text-2xl font-bold text-slate-900 mb-4">{title}</h2>
      {children}
    </section>
  );
}

export default function PrivacyNotice({ initialLanguage }) {
  const [language, setLanguage] = useState(initialLanguage);
  const t = content[language];

  useEffect(() => {
    document.title = `${t.title} | Talent In Scope`;
    document.documentElement.lang = language;
  }, [language, t.title]);

  // Each language has its own address, so a copied link opens the same text.
  const changeLanguage = (code) => {
    window.history.replaceState(null, '', NOTICE_PATHS[code]);
    try { localStorage.setItem('language', code); } catch { /* storage blocked */ }
    setLanguage(code);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center justify-between">
          <a href="/" className="flex items-center gap-3" aria-label={t.back}>
            <img src="/logo.png" alt="" className="w-10 h-10 rounded-xl" />
            <span className="text-lg font-bold text-slate-900">Talent In Scope</span>
          </a>
          <LanguageMenu language={language} onChange={changeLanguage} buttonClassName="px-3 py-2 text-slate-600 hover:text-slate-900" />
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-10 text-slate-700 leading-relaxed">
        <h1 className="text-3xl md:text-4xl font-bold text-slate-900">{t.title}</h1>
        <p className="mt-2 text-sm text-slate-500">{t.updatedLabel}: {UPDATED[language]}</p>
        <p className="mt-6">{t.intro}</p>

        <Section title={t.controllerTitle}>
          <p><strong>{t.controllerLabels.name}:</strong> <Value value={CONTROLLER.name} missing={t.missingName} /></p>
          <p><strong>{t.controllerLabels.address}:</strong> <Value value={CONTROLLER.address} missing={t.missingAddress} /></p>
          <p>
            <strong>{t.controllerLabels.email}:</strong>{' '}
            <a href={`mailto:${CONTACT_EMAIL}`} className="text-blue-600 hover:text-blue-700">{CONTACT_EMAIL}</a>
          </p>
        </Section>

        <Section title={t.purposesTitle}>
          <div className="space-y-6">
            {t.purposes.map((p) => (
              <div key={p.title} className="bg-white border border-slate-200 rounded-xl p-5">
                <h3 className="text-lg font-semibold text-slate-900 mb-3">{p.title}</h3>
                <dl className="space-y-2">
                  {['data', 'purpose', 'method', 'basis'].map((k) => (
                    <div key={k} className="sm:flex sm:gap-4">
                      <dt className="font-medium text-slate-900 sm:w-36 sm:shrink-0">{t.labels[k]}</dt>
                      <dd>{p[k]}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </Section>

        <Section title={t.transferTitle}>
          <p>{t.transferIntro}</p>
          <ul className="mt-3 list-disc pl-6 space-y-1">
            {t.providers.map(([name, use]) => (
              <li key={name}><strong>{name}:</strong> {use}</li>
            ))}
          </ul>
          <p className="mt-3">{t.transferOutro}</p>
        </Section>

        <Section title={t.retentionTitle}><p>{t.retention}</p></Section>

        <Section title={t.rightsTitle}>
          <p>{t.rights}</p>
          <p className="mt-3">
            {t.applyBefore}
            <a href={`mailto:${CONTACT_EMAIL}`} className="text-blue-600 hover:text-blue-700">{CONTACT_EMAIL}</a>
            {t.applyAfter}
          </p>
        </Section>

        <p className="mt-12">
          <a href="/" className="font-medium text-blue-600 hover:text-blue-700">{t.back}</a>
        </p>
      </main>
    </div>
  );
}
