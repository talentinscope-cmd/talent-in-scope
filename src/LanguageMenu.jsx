import React, { useState, useEffect, useRef } from 'react';
import { Globe, ChevronDown, Check } from 'lucide-react';

const LANGUAGES = [
  { code: 'tr', label: 'TR', name: 'Türkçe' },
  { code: 'en', label: 'EN', name: 'English' }
];

// Language picker: the button only opens the list, the language changes on selection.
export default function LanguageMenu({ language, onChange, buttonClassName = '' }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const select = (code) => {
    onChange(code);
    setOpen(false);
    buttonRef.current?.focus();
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-label={language === 'tr' ? 'Dil seçimi: TR' : 'Language: EN'}
        onClick={() => setOpen(!open)}
        className={`flex items-center gap-2 text-sm ${buttonClassName}`}
      >
        <Globe className="w-4 h-4" />
        {language === 'en' ? 'EN' : 'TR'}
        <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul className="absolute right-0 top-full mt-1 z-50 w-24 py-1 bg-white border border-slate-200 rounded-lg shadow-lg">
          {LANGUAGES.map(({ code, label, name }) => (
            <li key={code}>
              <button
                type="button"
                lang={code}
                title={name}
                aria-current={language === code ? 'true' : undefined}
                onClick={() => select(code)}
                className={`w-full flex items-center justify-between px-3 py-2 text-sm hover:bg-slate-100 ${
                  language === code ? 'font-semibold text-blue-600' : 'text-slate-700'
                }`}
              >
                {label}
                {language === code && <Check className="w-4 h-4" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
