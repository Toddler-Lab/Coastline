import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import './globals.css';
import { fontClassNames } from './fonts';
import { SessionProvider } from '@/components/patterns/session';
import { LanguageProvider, LanguageRefresh } from '@/components/patterns/language';
import { ToastProvider } from '@/components/ui/toast';
import { MotionProvider } from '@/components/motion/motion-provider';
import { LANG_COOKIE, parseLanguage, translate } from '@/lib/i18n';
import { getDemoUsers, getViewer } from '@/lib/session';
import { LITE_BOOT_SCRIPT } from '@/lib/motion';

export const metadata: Metadata = {
  title: {
    default: 'Coastline · Book stays, food and sunbeds in Bangladesh',
    template: '%s · Coastline',
  },
  description:
    'Pick a destination and a spot, then find and book what is there: stays, food, sunbeds and more, with help on the spot.',
  applicationName: 'Coastline',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#F7F8F6',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const store = await cookies();
  const lang = parseLanguage(store.get(LANG_COOKIE)?.value);
  const [viewer, accounts] = await Promise.all([getViewer(), getDemoUsers()]);

  return (
    <html lang={lang} className={fontClassNames} suppressHydrationWarning>
      <head>
        {/* Sets html.lite before first paint (Save-Data, 2G/3G, low memory); design.md §3.7. */}
        <script dangerouslySetInnerHTML={{ __html: LITE_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-dvh" suppressHydrationWarning>
        <a
          href="#main"
          className="fixed left-4 top-4 z-[400] -translate-y-24 rounded-md bg-primary px-4 py-3 text-label text-on-primary focus:translate-y-0"
        >
          {translate(lang, 'nav.skip')}
        </a>
        <LanguageProvider initial={lang}>
          <LanguageRefresh />
          <SessionProvider value={{ user: viewer.user, userId: viewer.userId, accounts }}>
            <MotionProvider>
              <ToastProvider>{children}</ToastProvider>
            </MotionProvider>
          </SessionProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
