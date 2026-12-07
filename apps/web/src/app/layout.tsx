import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import { Hind_Siliguri, Instrument_Serif, Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { SessionProvider } from '@/components/patterns/session';
import { LanguageProvider, LanguageRefresh } from '@/components/patterns/language';
import { ToastProvider } from '@/components/ui/toast';
import { MotionProvider } from '@/components/motion/motion-provider';
import { LANG_COOKIE, parseLanguage, translate } from '@/lib/i18n';
import { getDemoUsers, getViewer } from '@/lib/session';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const hind = Hind_Siliguri({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-hind',
  display: 'swap',
});

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--font-instrument',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-jetbrains',
  display: 'swap',
});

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
  themeColor: '#071316',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const store = await cookies();
  const lang = parseLanguage(store.get(LANG_COOKIE)?.value);
  const [viewer, accounts] = await Promise.all([getViewer(), getDemoUsers()]);

  return (
    <html
      lang={lang}
      className={`${inter.variable} ${hind.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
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
