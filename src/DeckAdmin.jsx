import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Copy, Check, Upload, LogOut, ChevronDown, ChevronRight } from 'lucide-react';
import { supabase, openedFromRecoveryLink } from './supabaseClient.js';
import { pdfjs } from './pdf.js';
import { classifyViews } from './deckViews.js';
import { markOwnBrowser } from './deckOwner.js';

const input = 'w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500';
const button = 'px-4 py-2 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 disabled:opacity-50';

function fmtDate(iso) {
  if (!iso) return '–';
  return new Date(iso).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' });
}

function fmtDuration(sec) {
  if (!sec) return '0 sn';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m ? `${m} dk ${s} sn` : `${s} sn`;
}

function linkUrl(token) {
  return `${window.location.origin}/sunum/${token}`;
}

function ForgotPassword({ onBack }) {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/sunum-yonetim`,
    });
    setBusy(false);
    if (err) setError('E-posta gönderilemedi. Biraz sonra tekrar deneyin.');
    else setSent(true);
  };

  return (
    <form onSubmit={submit} className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-sm space-y-4">
      <h1 className="text-lg font-semibold text-slate-900">Şifre sıfırlama</h1>
      {sent ? (
        <p className="text-sm text-slate-700">
          Bu adres kayıtlıysa şifre sıfırlama bağlantısı gönderildi. E-postadaki bağlantıya tıklayınca bu sayfada yeni şifreni belirleyebilirsin.
        </p>
      ) : (
        <>
          {error && <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-sm">{error}</div>}
          <input className={input} type="email" placeholder="E-posta" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <button className={`${button} w-full`} disabled={busy}>{busy ? 'Gönderiliyor…' : 'Sıfırlama bağlantısı gönder'}</button>
        </>
      )}
      <button type="button" onClick={onBack} className="text-sm text-blue-600 hover:text-blue-800">Girişe dön</button>
    </form>
  );
}

function SetPassword({ onDone, onCancel }) {
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (password.length < 8) { setError('Şifre en az 8 karakter olmalı.'); return; }
    if (password !== repeat) { setError('Şifreler aynı değil.'); return; }
    setBusy(true);
    setError('');
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) setError('Şifre kaydedilemedi. Sıfırlama bağlantısını yeniden isteyip tekrar deneyin.');
    else onDone();
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <form onSubmit={submit} className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-sm space-y-4">
        <h1 className="text-lg font-semibold text-slate-900">Yeni şifre belirle</h1>
        {error && <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-sm">{error}</div>}
        <input className={input} type="password" placeholder="Yeni şifre (en az 8 karakter)" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
        <input className={input} type="password" placeholder="Yeni şifre (tekrar)" value={repeat} onChange={(e) => setRepeat(e.target.value)} autoComplete="new-password" required />
        <button className={`${button} w-full`} disabled={busy}>{busy ? 'Kaydediliyor…' : 'Şifreyi kaydet'}</button>
        {onCancel && <button type="button" onClick={onCancel} className="text-sm text-slate-600 hover:text-slate-900">Vazgeç</button>}
      </form>
    </div>
  );
}

function Login({ onDone }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (err) setError('Giriş yapılamadı. E-posta ve şifreyi kontrol edin.');
    else onDone();
  };

  if (forgot) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <ForgotPassword onBack={() => setForgot(false)} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <form onSubmit={submit} className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-sm space-y-4">
        <div className="flex items-center gap-3 mb-2">
          <img src="/logo.png" alt="" className="w-10 h-10 rounded-xl" />
          <h1 className="text-lg font-semibold text-slate-900">Sunum yönetimi</h1>
        </div>
        {error && <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-sm">{error}</div>}
        <input className={input} type="email" placeholder="E-posta" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className={input} type="password" placeholder="Şifre" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <button className={`${button} w-full`} disabled={busy}>{busy ? 'Giriş yapılıyor…' : 'Giriş yap'}</button>
        <button type="button" onClick={() => setForgot(true)} className="text-sm text-blue-600 hover:text-blue-800">Şifremi unuttum</button>
      </form>
    </div>
  );
}

function CopyButton({ text }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }}
      className="inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800"
    >
      {done ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
      {done ? 'Kopyalandı' : 'Kopyala'}
    </button>
  );
}

function UploadForm({ onUploaded }) {
  const [title, setTitle] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const pdf = await pdfjs.getDocument({ data: bytes.slice() }).promise;
      const path = `${crypto.randomUUID()}.pdf`;
      const { error: upErr } = await supabase.storage
        .from('decks')
        .upload(path, file, { contentType: 'application/pdf' });
      if (upErr) throw upErr;
      const { error: insErr } = await supabase
        .from('deck_documents')
        .insert({ title: title.trim() || file.name, storage_path: path, page_count: pdf.numPages });
      if (insErr) throw insErr;
      setTitle('');
      setFile(null);
      e.target.reset();
      onUploaded();
    } catch (err) {
      console.error(err);
      setError('Yükleme başarısız oldu. Dosyanın PDF olduğundan emin olun.');
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
      <h2 className="font-semibold text-slate-900">Sunum yükle</h2>
      {error && <div className="text-sm text-red-700">{error}</div>}
      <input className={input} placeholder="Başlık (ör. Müşteri Sunumu TR - Fiyatsız)" value={title} onChange={(e) => setTitle(e.target.value)} />
      <input type="file" accept="application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block text-sm" required />
      <button className={`${button} inline-flex items-center gap-2`} disabled={busy || !file}>
        <Upload className="w-4 h-4" />{busy ? 'Yükleniyor…' : 'Yükle'}
      </button>
    </form>
  );
}

function NewLinkForm({ documents, onCreated }) {
  const [documentId, setDocumentId] = useState('');
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!documentId && documents.length) setDocumentId(documents[0].id);
  }, [documents, documentId]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { data, error: err } = await supabase
      .from('deck_links')
      .insert({
        document_id: documentId,
        recipient_name: name.trim() || null,
        recipient_company: company.trim() || null,
        note: note.trim() || null,
      })
      .select('token')
      .single();
    setBusy(false);
    if (err) { setError('Link oluşturulamadı.'); return; }
    setCreated(linkUrl(data.token));
    setName(''); setCompany(''); setNote('');
    onCreated();
  };

  return (
    <form onSubmit={submit} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
      <h2 className="font-semibold text-slate-900">Yeni link</h2>
      {!documents.length ? (
        <p className="text-sm text-slate-500">Önce bir sunum yükleyin.</p>
      ) : (
        <>
          {error && <div className="text-sm text-red-700">{error}</div>}
          <select className={input} value={documentId} onChange={(e) => setDocumentId(e.target.value)}>
            {documents.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
          </select>
          <div className="grid sm:grid-cols-2 gap-3">
            <input className={input} placeholder="Kişi (ör. Ayşe Yılmaz)" value={name} onChange={(e) => setName(e.target.value)} />
            <input className={input} placeholder="Şirket" value={company} onChange={(e) => setCompany(e.target.value)} />
          </div>
          <input className={input} placeholder="Not (ör. LinkedIn, 23 Aralık)" value={note} onChange={(e) => setNote(e.target.value)} />
          <button className={button} disabled={busy}>{busy ? 'Oluşturuluyor…' : 'Link oluştur'}</button>
          {created && (
            <div className="flex flex-wrap items-center gap-3 bg-green-50 border border-green-200 rounded-lg px-3 py-2 text-sm">
              <span className="font-mono break-all">{created}</span>
              <CopyButton text={created} />
            </div>
          )}
        </>
      )}
    </form>
  );
}

function ViewDetails({ view, pageCount }) {
  const pages = [...(view.deck_view_pages || [])].sort((a, b) => a.page - b.page);
  const max = Math.max(1, ...pages.map((p) => p.seconds));
  return (
    <div className="pl-4 py-2 space-y-1">
      <div className="text-xs text-slate-500">
        {fmtDate(view.started_at)} · {fmtDuration(view.total_seconds)} · {view.max_page}/{pageCount ?? '?'} sayfa
      </div>
      {pages.map((p) => (
        <div key={p.page} className="flex items-center gap-2 text-xs">
          <span className="w-14 text-slate-500">Sayfa {p.page}</span>
          <div className="h-2 bg-blue-500 rounded" style={{ width: `${Math.max(2, (p.seconds / max) * 200)}px` }} />
          <span className="text-slate-600">{fmtDuration(p.seconds)}</span>
        </div>
      ))}
    </div>
  );
}

function ViewGroup({ title, views, pageCount }) {
  if (!views.length) return null;
  return (
    <div className="pl-4 pt-2">
      <div className="text-xs font-semibold text-slate-700">{title}</div>
      {views.map((v) => <ViewDetails key={v.id} view={v} pageCount={pageCount} />)}
    </div>
  );
}

function LinkRow({ link, kinds, onToggle }) {
  const [open, setOpen] = useState(false);
  const views = [...(link.deck_views || [])].sort((a, b) => b.started_at.localeCompare(a.started_at));
  const readers = views.filter((v) => kinds.get(v.id) === 'person');
  const auto = views.filter((v) => kinds.get(v.id) === 'auto');
  const own = views.filter((v) => kinds.get(v.id) === 'own');
  const totalSec = readers.reduce((s, v) => s + v.total_seconds, 0);
  const last = readers[0]?.started_at;
  const pageCount = link.deck_documents?.page_count;
  const url = linkUrl(link.token);

  return (
    <>
      <tr className="border-t border-slate-100 align-top">
        <td className="py-3 pr-3">
          <button type="button" onClick={() => setOpen(!open)} className="flex items-start gap-1 text-left" disabled={!views.length}>
            {views.length ? (open ? <ChevronDown className="w-4 h-4 mt-0.5" /> : <ChevronRight className="w-4 h-4 mt-0.5" />) : <span className="w-4" />}
            <span>
              <span className="font-medium text-slate-900">{link.recipient_name || '—'}</span>
              <span className="block text-xs text-slate-500">{link.recipient_company}</span>
              {link.note && <span className="block text-xs text-slate-400">{link.note}</span>}
            </span>
          </button>
        </td>
        <td className="py-3 pr-3 text-sm text-slate-600">{link.deck_documents?.title}</td>
        <td className="py-3 pr-3 text-sm">
          {readers.length}
          {auto.length > 0 && <span className="block text-xs text-slate-400">+{auto.length} otomatik tarama</span>}
          {own.length > 0 && <span className="block text-xs text-slate-400">+{own.length} senin</span>}
        </td>
        <td className="py-3 pr-3 text-sm">{fmtDuration(totalSec)}</td>
        <td className="py-3 pr-3 text-sm">{fmtDate(last)}</td>
        <td className="py-3 pr-3 text-sm space-y-1">
          <CopyButton text={url} />
          <button type="button" onClick={() => onToggle(link)} className="block text-xs text-slate-500 hover:text-slate-800">
            {link.active ? 'Kapat' : 'Yeniden aç'}
          </button>
        </td>
      </tr>
      {open && (
        <tr>
          <td colSpan={6} className="pb-3">
            <ViewGroup title="Okuyucu" views={readers} pageCount={pageCount} />
            <ViewGroup title="Muhtemelen otomatik tarama" views={auto} pageCount={pageCount} />
            <ViewGroup title="Senin ziyaretlerin" views={own} pageCount={pageCount} />
          </td>
        </tr>
      )}
    </>
  );
}

export default function DeckAdmin() {
  const [state, setState] = useState(openedFromRecoveryLink ? 'recovery' : 'checking'); // checking | login | recovery | password | denied | ready
  const [documents, setDocuments] = useState([]);
  const [links, setLinks] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [{ data: docs, error: e1 }, { data: rows, error: e2 }] = await Promise.all([
      supabase.from('deck_documents').select('id, title, page_count, created_at').order('created_at', { ascending: false }),
      supabase
        .from('deck_links')
        .select('id, token, recipient_name, recipient_company, note, active, created_at, deck_documents ( title, page_count ), deck_views ( id, started_at, total_seconds, max_page, user_agent, ip_hash, is_own, human_input, deck_view_pages ( page, seconds ) )')
        .order('created_at', { ascending: false }),
    ]);
    if (e1 || e2) { setError('Veriler yüklenemedi.'); return; }
    setError('');
    setDocuments(docs || []);
    setLinks(rows || []);
  }, []);

  const check = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { setState('login'); return; }
    const { data: isAdmin } = await supabase.rpc('is_deck_admin');
    if (!isAdmin) { setState('denied'); return; }
    markOwnBrowser();
    setState('ready');
    load();
  }, [load]);

  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    document.title = 'Sunum yönetimi · Talent In Scope';
    if (!openedFromRecoveryLink) check();
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setState('recovery');
    });
    return () => { meta.remove(); sub.subscription.unsubscribe(); };
  }, [check]);

  const toggle = async (link) => {
    await supabase.from('deck_links').update({ active: !link.active }).eq('id', link.id);
    load();
  };

  const signOut = async () => { await supabase.auth.signOut(); setState('login'); };

  const kinds = useMemo(() => classifyViews(links), [links]);
  const stats = useMemo(() => {
    const opened = links.filter((l) => (l.deck_views || []).some((v) => kinds.get(v.id) === 'person')).length;
    return { total: links.length, opened };
  }, [links, kinds]);

  if (state === 'checking') return <div className="min-h-screen bg-slate-50" />;
  if (state === 'login') return <Login onDone={check} />;
  if (state === 'recovery') return <SetPassword onDone={check} />;
  if (state === 'password') return <SetPassword onDone={() => setState('ready')} onCancel={() => setState('ready')} />;
  if (state === 'denied') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-slate-700">Bu sayfaya erişim yetkiniz yok.</p>
        <button onClick={signOut} className="text-sm text-blue-600">Başka bir hesapla giriş yap</button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img src="/logo.png" alt="" className="w-8 h-8 rounded-lg" />
            <span className="font-semibold text-slate-900">Sunum yönetimi</span>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={() => setState('password')} className="text-sm text-slate-600 hover:text-slate-900">Şifre değiştir</button>
            <button onClick={signOut} className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900">
              <LogOut className="w-4 h-4" /> Çıkış
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {error && <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-sm">{error}</div>}
        <div className="grid md:grid-cols-2 gap-6">
          <NewLinkForm documents={documents} onCreated={load} />
          <UploadForm onUploaded={load} />
        </div>

        <section className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-baseline justify-between mb-3">
            <h2 className="font-semibold text-slate-900">Linkler</h2>
            <span className="text-sm text-slate-500">{stats.opened} / {stats.total} link okuyucu tarafından açıldı</span>
          </div>
          <div className="overflow-x-auto">
            <p className="text-xs text-slate-500 mb-3">
              Süre ve son açılma yalnızca okuyucuları sayar. Otomatik tarama, e-posta güvenlik sistemlerinin linki kontrol etmesidir ve tahminle ayrılır.
            </p>
            <table className="w-full text-left">
              <thead>
                <tr className="text-xs uppercase text-slate-500">
                  <th className="pb-2 pr-3 font-medium">Kişi</th>
                  <th className="pb-2 pr-3 font-medium">Sunum</th>
                  <th className="pb-2 pr-3 font-medium">Açılma</th>
                  <th className="pb-2 pr-3 font-medium">Toplam süre</th>
                  <th className="pb-2 pr-3 font-medium">Son açılma</th>
                  <th className="pb-2 pr-3 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {links.map((l) => <LinkRow key={l.id} link={l} kinds={kinds} onToggle={toggle} />)}
                {!links.length && (
                  <tr><td colSpan={6} className="py-6 text-center text-sm text-slate-500">Henüz link yok.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
