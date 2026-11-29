import { notFound } from 'next/navigation';
import { cookies } from 'next/headers';
import { ComponentGallery } from '@/components/dev/component-gallery';
import { THEME_COOKIE, parseTheme } from '@/lib/theme';

export const dynamic = 'force-dynamic';

export default async function DevComponentsPage() {
  if (process.env.NODE_ENV === 'production' && process.env.APP_ENV !== 'local') {
    notFound();
  }

  const jar = await cookies();
  const initialTheme = parseTheme(jar.get(THEME_COOKIE)?.value);

  return <ComponentGallery initialTheme={initialTheme} />;
}
