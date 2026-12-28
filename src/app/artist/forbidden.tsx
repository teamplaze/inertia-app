// File: src/app/artist/forbidden.tsx
import Link from 'next/link';
import { AuthCard } from '@/components/ui/auth-card';
import { Button } from '@/components/ui/button';

export default function Forbidden() {
  return (
    <AuthCard className="items-center text-center">
      <span
        className="material-symbols-rounded text-[48px]! leading-none"
        style={{ color: 'var(--color-bg-teal)' }}
        aria-hidden="true"
      >
        lock
      </span>
      <div className="flex flex-col gap-[var(--spacing-3)]">
        <h1 className="font-heading font-medium text-[32px] text-white">Access denied</h1>
        <p className="font-body text-[18px] text-[var(--color-text-200)]">
          This area is restricted to Artist accounts only.
        </p>
        <p className="font-body text-[18px] text-[var(--color-text-200)]">
          You are currently logged in with a Fan account. To access the Artist Dashboard, you must be invited and sign up as an Artist.
        </p>
      </div>
      <div className="flex flex-col sm:flex-row sm:justify-center gap-[var(--spacing-4)] w-full">
        <Button asChild variant="primary">
          <Link href="/account">Go to my account</Link>
        </Button>
        <Button asChild variant="border">
          <Link href="/">Back home</Link>
        </Button>
      </div>
    </AuthCard>
  );
}
