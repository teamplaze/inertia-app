// File: src/app/artist/dashboard/layout.tsx
import { createClient } from '@/lib/supabase/server';
import { redirect, forbidden } from 'next/navigation';
import React from 'react';
import { Badge } from '@/components/ui/badge';

export default async function ArtistDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Verify User Role
  const { data: profile } = await supabase
    .from('profiles')
    .select('user_type')
    .eq('id', user.id)
    .single();

  // Allow Artists OR Admins. Block everyone else (Fans).
  if (!profile || (profile.user_type !== 'artist' && profile.user_type !== 'admin')) {
    forbidden();
  }

  return (
    <div className="container mx-auto px-4 pt-[96px] pb-12 md:pt-[120px] max-w-7xl">
      <div className="flex flex-wrap items-center justify-between gap-x-[var(--spacing-4)] gap-y-[var(--spacing-2)] mb-[var(--spacing-8)]">
        <div className="flex items-center gap-[var(--spacing-3)]">
          <p className="font-heading font-medium text-[16px] md:text-[18px] text-[var(--color-text-300)]">
            Artist Dashboard
          </p>
          {/* Visual indicator for Admins */}
          {profile.user_type === 'admin' && (
            <Badge className="text-[12px]">Admin view</Badge>
          )}
        </div>
        <p className="font-body text-[14px] text-[var(--color-text-300)] break-all">{user.email}</p>
      </div>
      <div>{children}</div>
    </div>
  );
}
