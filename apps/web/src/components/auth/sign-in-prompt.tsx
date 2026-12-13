import { NavLink } from '@/components/ui/progress-line';
import { LogIn, UserPlus } from '@/components/ui/icons';
import { buttonClass } from '@/components/ui/button';

export function SignInPrompt({
  title,
  body,
  nextPath,
  signInLabel = 'Sign in',
  signUpLabel = 'Create account',
}: {
  title: string;
  body: string;
  nextPath: string;
  signInLabel?: string;
  signUpLabel?: string;
}) {
  const encodedNext = encodeURIComponent(nextPath);
  return (
    <div className="bg-surface shadow-1 ring-1 ring-line mx-auto max-w-lg rounded-3xl p-6 text-center sm:p-8">
      <div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-primary-soft text-primary">
        <LogIn aria-hidden className="size-6" />
      </div>
      <h2 className="text-title text-fg">{title}</h2>
      <p className="mt-2 text-body-sm text-muted">{body}</p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <NavLink pendingStyle="button" href={`/sign-in?next=${encodedNext}`} className={buttonClass('primary')}>
          <LogIn aria-hidden className="size-4" />
          {signInLabel}
        </NavLink>
        <NavLink pendingStyle="button" href={`/sign-up?next=${encodedNext}`} className={buttonClass('secondary')}>
          <UserPlus aria-hidden className="size-4" />
          {signUpLabel}
        </NavLink>
      </div>
    </div>
  );
}
