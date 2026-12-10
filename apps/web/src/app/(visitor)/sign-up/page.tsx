import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getViewer } from '@/lib/session';
import { sanitizeNextPath } from '@/lib/auth';
import { defaultLandingForRole } from '@/components/patterns/session';
import { PageHeader } from '@/components/patterns/spot-hub-sections';
import { AuthForm } from '@/components/auth/auth-form';

export const metadata: Metadata = { title: 'Create account · Coastline' };

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const [{ user }, params] = await Promise.all([getViewer(), searchParams]);
  const safeNext = sanitizeNextPath(params.next);

  if (user) {
    redirect(user.mustChangePassword ? '/profile' : (safeNext ?? defaultLandingForRole(user.role)));
  }

  return (
    <div className="page max-w-md pb-24">
      <PageHeader
        title="Create your account"
        subtitle="Book sunbeds, stays, dining, and tours across Bangladesh"
        className="lg:pt-6"
      />
      <div className="bg-surface shadow-1 ring-1 ring-line rounded-3xl p-6">
        <AuthForm initialMode="sign-up" nextPath={safeNext} />
      </div>
    </div>
  );
}
