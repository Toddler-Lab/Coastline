'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import {
  applyLanguage,
  translate,
  type Language,
  type MessageKey,
  type MessageVars,
} from '@/lib/i18n';

export interface LanguageValue {
  lang: Language;
  setLang: (lang: Language) => void;
  /** Pick the copy for the active language. */
  t: (en: string, bn: string) => string;
  /** Look up a catalogue message for the active language. */
  m: (key: MessageKey, vars?: MessageVars) => string;
}

const LanguageContext = createContext<LanguageValue>({
  lang: 'en',
  setLang: () => {},
  t: (en) => en,
  m: (key, vars) => translate('en', key, vars),
});

export function LanguageProvider({
  initial,
  children,
}: {
  initial: Language;
  children: React.ReactNode;
}) {
  const [lang, setState] = useState<Language>(initial);
  const setLang = useCallback((next: Language) => {
    setState(next);
    applyLanguage(next);
  }, []);
  const value = useMemo<LanguageValue>(
    () => ({
      lang,
      setLang,
      t: (en, bn) => (lang === 'bn' ? bn : en),
      m: (key, vars) => translate(lang, key, vars),
    }),
    [lang, setLang],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageValue {
  return useContext(LanguageContext);
}

/**
 * Re-renders server components after the visitor switches language, so server-rendered copy
 * follows the cookie that `applyLanguage` just wrote. Mounted once in the root layout.
 */
export function LanguageRefresh() {
  const { lang } = useLanguage();
  const router = useRouter();
  const first = useRef(lang);
  useEffect(() => {
    if (first.current === lang) return;
    first.current = lang;
    router.refresh();
  }, [lang, router]);
  return null;
}

/** Compact EN / BN toggle for the top bar. */
export function LanguageSwitch({ overMedia = false }: { overMedia?: boolean }) {
  const { lang, setLang, m } = useLanguage();

  return (
    <div
      className={
        overMedia
          ? 'inline-flex items-center rounded-full border border-white/22 bg-[#071316]/72 p-0.5 backdrop-blur-md shadow-sm'
          : 'inline-flex items-center rounded-full border border-line bg-surface-alt p-0.5'
      }
      role="group"
      aria-label={m('nav.language')}
    >
      {(['en', 'bn'] as const).map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          onClick={() => setLang(code)}
          aria-pressed={lang === code}
          className={
            'min-h-8 rounded-full px-2.5 text-xs font-bold transition-colors ' +
            (lang === code
              ? 'bg-action-bg text-action-fg'
              : overMedia
                ? 'text-white/80 hover:text-white'
                : 'text-muted hover:text-fg')
          }
        >
          {code === 'en' ? 'EN' : 'বাংলা'}
        </button>
      ))}
    </div>
  );
}
