'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { clientApi } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/components/patterns/language';
export function DeleteSharedRouteButton({ shareCode }: { shareCode: string }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  const { t } = useLanguage();
  const router = useRouter();
  return (
    <div className="mb-4">
      <Button
        variant="danger"
        loading={busy}
        onClick={async () => {
          setBusy(true);
          setError(false);
          try {
            await clientApi(`/tour-planner/routes/${encodeURIComponent(shareCode)}`, {
              method: 'DELETE',
            });
            router.replace('/planner');
          } catch {
            setError(true);
            setBusy(false);
          }
        }}
      >
        {t('Delete shared route', 'শেয়ার করা রুট মুছুন')}
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {t('Could not delete the route. Please retry.', 'রুট মোছা যায়নি। আবার চেষ্টা করুন।')}
        </p>
      )}
    </div>
  );
}
