// File: src/app/admin/layout.tsx
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  // 1. Check if user is logged in
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // 2. Check if user has 'admin' role
  const { data: profile } = await supabase
    .from('profiles')
    .select('user_type')
    .eq('id', user.id)
    .single();

  if (profile?.user_type !== 'admin') {
    // Redirect unauthorized users (fans/artists) back to home
    redirect('/');
  }

  // 3. Render the admin page if authorized
  return (
    <div className="container mx-auto px-4 pt-[96px] pb-12 md:pt-[120px] max-w-7xl">
      <div className="flex flex-wrap items-center justify-between gap-x-[var(--spacing-4)] gap-y-[var(--spacing-2)] mb-[var(--spacing-8)]">
        <p className="font-heading font-medium text-[16px] md:text-[18px] text-[var(--color-text-300)]">
          Inertia Admin
        </p>
        <p className="font-body text-[14px] text-[var(--color-text-300)] break-all">{user.email}</p>
      </div>
      <div>{children}</div>
    </div>
  );
}
