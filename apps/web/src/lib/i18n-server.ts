import { cookies } from 'next/headers';
import {
  LANG_COOKIE,
  parseLanguage,
  translate,
  type Language,
  type MessageKey,
  type MessageVars,
} from './i18n';

/** The visitor's language from the `coastline_lang` cookie (server components only). */
export async function getLanguage(): Promise<Language> {
  const store = await cookies();
  return parseLanguage(store.get(LANG_COOKIE)?.value);
}

/** Language plus a bound catalogue lookup for server components. */
export async function getI18n(): Promise<{
  lang: Language;
  m: (key: MessageKey, vars?: MessageVars) => string;
  /** Pick inline copy for one-off strings that do not belong in the shared catalogue. */
  t: (en: string, bn: string) => string;
}> {
  const lang = await getLanguage();
  return {
    lang,
    m: (key, vars) => translate(lang, key, vars),
    t: (en, bn) => (lang === 'bn' ? bn : en),
  };
}
