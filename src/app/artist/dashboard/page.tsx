// File: src/app/artist/dashboard/page.tsx
import { createClient } from '@/lib/supabase/server';
import { createClient as createAdminClient } from '@supabase/supabase-js'; 
import type { CSSProperties } from 'react';
import { CardContent, CardHeader } from "@/components/ui/card";
import { DarkCard } from "@/components/ui/card-dark";
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ProgressBar } from '@/components/project/ProgressBar';
import ProjectAccent from '@/components/dashboard/ProjectAccent';
import TransactionFeed from '@/components/dashboard/TransactionFeed';
import { SHOW_SLOT_LIMITS } from '@/lib/featureFlags';

export default async function ArtistDashboardPage(props: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
    const searchParams = await props.searchParams;
    const supabase = await createClient();
    
    // Initialize Admin Client to bypass RLS for stats fetching
    const supabaseAdmin = createAdminClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
        return <div>Please log in.</div>;
    }

    const { data: currentUserProfile } = await supabase
        .from('profiles')
        .select('user_type')
        .eq('id', user.id)
        .single();

    // DETERMINE ACTIVE PROJECT
    // 1. Check for 'projectId' in query params (e.g. from "Manage Project" button)
    // 2. Check for 'viewAs' user override
    // 3. Fallback to user's memberships

    let targetProjectId = searchParams.projectId as string | undefined;
    let targetUserId = user.id;
    
    const isAdmin = currentUserProfile?.user_type === 'admin';

    // Handle viewAs (Override user context)
    if (isAdmin && typeof searchParams.viewAs === 'string') {
        targetUserId = searchParams.viewAs;
    }

    const { data: profile } = await supabaseAdmin 
        .from('profiles')
        .select('full_name')
        .eq('id', targetUserId)
        .single();

    let activeProject = null;

    // Strategy 1: Explicit Project ID Requested
    if (targetProjectId) {
        // If Admin, fetch directly. If Artist, verify membership first.
        let hasAccess = isAdmin;

        if (!isAdmin) {
             const { data: member } = await supabaseAdmin
                .from('project_members')
                .select('id')
                .eq('project_id', targetProjectId)
                .eq('user_id', user.id)
                .single();
             if (member) hasAccess = true;
        }

        if (hasAccess) {
             const { data: p } = await supabaseAdmin
                .from('projects')
                .select('*')
                .eq('id', targetProjectId)
                .single();
             if (p) activeProject = p;
        }
    }

    // Strategy 2: Fallback to finding most recent project for the target user
    if (!activeProject) {
        const { data: memberships } = await supabaseAdmin 
            .from('project_members')
            .select(`project:projects (*)`)
            .eq('user_id', targetUserId);

        const projects = memberships?.map((m: any) => m.project) || [];
        activeProject = projects.sort((a: any, b: any) => b.id - a.id)[0];
    }

    // If still no project, show empty state
    if (!activeProject) {
        return (
            <div className="flex flex-col gap-[var(--spacing-8)]">
                <h1 className="font-heading font-medium text-[32px] text-white">Welcome, {profile?.full_name || 'Artist'}</h1>
                <div
                    className="flex flex-col items-center text-center gap-[var(--spacing-6)] p-[var(--spacing-12)] rounded-[12px]"
                    style={{ background: '#0f1111', border: '1px solid #3f4948' }}
                >
                    <span
                        className="material-symbols-rounded text-[48px]! leading-none"
                        style={{ color: 'var(--color-bg-teal)' }}
                        aria-hidden="true"
                    >
                        monitoring
                    </span>
                    <div className="flex flex-col gap-[var(--spacing-3)]">
                        <h2 className="font-heading font-medium text-[24px] text-white">Your dashboard is ready</h2>
                        <p className="font-body text-[18px] text-[var(--color-text-200)] max-w-[480px]">
                            This is your command center. No active projects found.
                            {isAdmin && " As an admin, use the 'View project results' link on a project page to view its stats."}
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    // --- FETCH STATS FOR ACTIVE PROJECT ---

    // 3. Fetch Tier Stats for Spotlight Project
    const { data: tierStats } = await supabaseAdmin
        .from('contributions')
        .select('tier_id, amount_paid')
        .eq('project_id', activeProject.id);

    // Fetch Tiers details
    const { data: tiers } = await supabaseAdmin
        .from('tiers')
        .select('*')
        .eq('project_id', activeProject.id)
        .order('price', { ascending: true });

    // Aggregate Tier Data
    const tierPerformance = tiers?.map(tier => {
        const sales = tierStats?.filter((c: any) => c.tier_id === tier.id) || [];
        const count = sales.length;
        const total = sales.reduce((sum: number, c: any) => sum + Number(c.amount_paid), 0);
        return { ...tier, count, total };
    }) || [];

    // 4. Calculate Real-Time Totals
    const totalRaised = tierStats?.reduce((sum: number, c: any) => sum + Number(c.amount_paid), 0) || 0;
    const totalBackers = activeProject.backer_count || 0;
    
    // Find last contribution time
    const { data: lastContrib } = await supabaseAdmin
        .from('contributions')
        .select('created_at')
        .eq('project_id', activeProject.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

    // Helper for relative time
    const timeAgoStr = lastContrib ? timeAgo(new Date(lastContrib.created_at)) : '—';

    // Calculate Funding Progress
    const fundingProgress = activeProject.funding_goal > 0 
        ? Math.min(Math.round((totalRaised / activeProject.funding_goal) * 100), 100)
        : 0;

    const stats = [
        { label: 'Total funds raised', value: `$${formatAmount(totalRaised)}` },
        { label: 'Total backers', value: totalBackers.toLocaleString('en-US') },
        { label: 'Last contribution', value: timeAgoStr },
    ];

    return (
        <div
            className="flex flex-col gap-[var(--spacing-8)]"
            style={{ '--color-project-accent': activeProject.project_colors?.[0] } as CSSProperties}
        >
            <ProjectAccent color={activeProject.project_colors?.[0]} />
            <div>
                <h1 className="font-heading font-medium text-[32px] text-white">Welcome, {profile?.full_name || 'Artist'}</h1>
                <p className="font-body text-[18px] text-[var(--color-text-200)] mt-[var(--spacing-2)]">
                    Here is the latest on <span className="text-[var(--color-project-accent,var(--color-bg-teal))] font-[600]">{activeProject.project_title}</span>.
                </p>
            </div>

            {/* --- SECTION 1: Spotlight & High Level Stats --- */}
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">

                {/* 1.1 Project Spotlight Card */}
                <DarkCard>
                    <CardHeader>
                        <div className="flex flex-wrap justify-between items-center gap-[var(--spacing-2)]">
                            <h2 className="font-heading font-medium text-[20px] text-white">Project Spotlight</h2>
                            {activeProject.status === 'Fundraising' ? (
                                <Badge
                                    variant="highlight"
                                    className="text-[14px] border-[var(--color-project-accent,var(--color-bg-teal))]"
                                >
                                    {activeProject.status}
                                </Badge>
                            ) : (
                                <Badge variant="default" className="text-[14px]">{activeProject.status}</Badge>
                            )}
                        </div>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-[var(--spacing-6)]">
                        <ProgressBar
                            value={fundingProgress}
                            percentFunded={fundingProgress}
                            amountRaised={`$${formatAmount(totalRaised)}`}
                            goal={`of $${Number(activeProject.funding_goal || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}`}
                            mobile
                        />
                        <Button
                            asChild
                            variant="primary"
                            size="sm"
                            className="w-full gap-2 hover:bg-[var(--color-project-accent,var(--color-bg-teal))] hover:text-white focus-visible:bg-[var(--color-project-accent,var(--color-bg-teal))] focus-visible:text-white"
                        >
                            <Link
                                href={`/${activeProject.slug || `projects/${activeProject.id}`}`}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                View public page
                                <span className="material-symbols-rounded text-[18px]! leading-none" aria-hidden="true">open_in_new</span>
                            </Link>
                        </Button>
                    </CardContent>
                </DarkCard>

                {/* 2.1 & 2.2 Funds & Momentum */}
                <DarkCard className="lg:col-span-2">
                    {/* First column sizes to the amount so large totals don't overflow */}
                    <CardContent className="flex-1 grid content-center lg:grid-cols-[auto_1fr_1fr]">
                        {stats.map((stat) => (
                            <div
                                key={stat.label}
                                className="flex flex-col gap-[var(--spacing-1)] min-w-0 border-[var(--card-border-default)] py-[var(--spacing-5)] first:pt-0 last:pb-0 not-first:border-t lg:py-0 lg:px-[var(--spacing-6)] lg:first:pl-0 lg:last:pr-0 lg:not-first:border-t-0 lg:not-first:border-l"
                            >
                                <p className="font-body text-[14px] text-[var(--color-text-300)]">{stat.label}</p>
                                <p className="font-body font-[600] text-[20px] md:text-[32px] leading-[1.2] text-white break-words">{stat.value}</p>
                            </div>
                        ))}
                    </CardContent>
                </DarkCard>
            </div>

            {/* --- SECTION 3: Tier Performance --- */}
            <DarkCard>
                <CardHeader>
                    <h2 className="font-heading font-medium text-[20px] text-white">Tier Performance</h2>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow className="hover:bg-transparent">
                                <TableHead>Tier Name</TableHead>
                                <TableHead>Price</TableHead>
                                <TableHead>Seats Sold</TableHead>
                                <TableHead>Total Raised</TableHead>
                                {SHOW_SLOT_LIMITS && <TableHead className="text-right">Availability</TableHead>}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {tierPerformance.length > 0 ? tierPerformance.map((tier) => (
                                <TableRow key={tier.id}>
                                    <TableCell className="text-white">{tier.name}</TableCell>
                                    <TableCell className="text-white">${formatAmount(tier.price)}</TableCell>
                                    <TableCell className="text-white">{tier.count}</TableCell>
                                    <TableCell className="text-white font-[600]">${formatAmount(tier.total)}</TableCell>
                                    {SHOW_SLOT_LIMITS && (
                                        <TableCell className="text-right">
                                            {tier.total_slots
                                                ? `${Math.max(0, tier.total_slots - tier.claimed_slots)} / ${tier.total_slots} left`
                                                : 'Unlimited'
                                            }
                                        </TableCell>
                                    )}
                                </TableRow>
                            )) : (
                                <TableRow className="hover:bg-transparent">
                                    <TableCell colSpan={SHOW_SLOT_LIMITS ? 5 : 4} className="text-center py-8 text-[var(--color-text-300)]">
                                        No tiers yet.
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </DarkCard>

            {/* --- SECTION 4: Transaction Feed (Client Component) --- */}
            <TransactionFeed projectId={activeProject.id} />
        </div>
    );
}

// Two-decimal amount, without the currency symbol
function formatAmount(amount: number | string) {
    return Number(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// Helper to calculate "Time Ago" without external deps
function timeAgo(date: Date) {
    const format = (value: number, unit: string) => {
        const count = Math.floor(value);
        return `${count} ${unit}${count === 1 ? '' : 's'} ago`;
    };

    let seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);
    
    // Handle future dates or clock skew by treating as "Just now"
    if (seconds < 0) {
        if (seconds > -60) return "Just now"; 
        seconds = 0; 
    }
    
    let interval = seconds / 31536000;
    if (interval > 1) return format(interval, 'year');
    
    interval = seconds / 2592000;
    if (interval > 1) return format(interval, 'month');
    
    interval = seconds / 86400;
    if (interval > 1) return format(interval, 'day');
    
    interval = seconds / 3600;
    if (interval > 1) return format(interval, 'hour');
    
    interval = seconds / 60;
    if (interval > 1) return format(interval, 'minute');
    
    return format(seconds, 'second');
}