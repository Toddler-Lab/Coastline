import { notFound } from 'next/navigation';
import { ComponentGallery } from '@/components/dev/component-gallery';

export const dynamic = 'force-dynamic';

export default function DevComponentsPage() {
  if (process.env.NODE_ENV === 'production' && process.env.APP_ENV !== 'local') {
    notFound();
  }

  return <ComponentGallery />;
}
