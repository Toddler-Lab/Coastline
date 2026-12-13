'use client';
import { useState } from 'react';
import { useNavigate } from '@/components/ui/progress-line';
import { clientApi } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/components/patterns/language';
export function DeleteSharedRouteButton({ shareCode }: { shareCode: string }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  const { t } = useLanguage();
  const nav = useNavigate();
  return (
    <div className="mb-4">
      <Button
        variant="danger"
        pending={busy || nav.pending}
        onClick={async () => {
          setBusy(true);
          setError(false);
          try {
            await clientApi(`/tour-planner/routes/${encodeURIComponent(shareCode)}`, {
              method: 'DELETE',
            });
            nav.replace('/trips?tab=plans');
          } catch {
            setError(true);
            setBusy(false);
          }
        }}
      >
        {t('Delete plan', 'পরিকল্পনা মুছুন')}
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {t('Could not delete the route. Please retry.', 'রুট মোছা যায়নি। আবার চেষ্টা করুন।')}
        </p>
      )}
    </div>
  );
}
