'use client';

import React from 'react';
import Link from 'next/link';
import { CheckCircle2, Crown, Gauge, Lock, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useBusinessCapabilities } from '@/hooks/use-business-capabilities';
import { formatLimit, UNLIMITED } from '@/lib/business-capabilities';

const FEATURE_ROWS = [
  {
    key: 'canCreateCampaignFromScratch',
    label: 'Create campaigns from scratch',
  },
  {
    key: 'canCreateRewardFromScratch',
    label: 'Create rewards from scratch',
  },
  {
    key: 'canEditAdminTemplates',
    label: 'Edit admin templates',
  },
  {
    key: 'canUpdateReward',
    label: 'Update rewards',
  },
  {
    key: 'hasAccessToAdvancedAnalytics',
    label: 'Advanced analytics',
  },
] as const;

function UsageRow({
  label,
  used,
  limit,
  extra,
}: {
  label: string;
  used?: number;
  limit?: number;
  extra?: number;
}) {
  const isUnlimited = limit === UNLIMITED;
  const percentage =
    !isUnlimited && typeof limit === 'number' && limit > 0
      ? Math.min(100, Math.round(((used ?? 0) / limit) * 100))
      : 0;
  const barColor =
    percentage >= 90
      ? 'bg-red-500'
      : percentage >= 70
        ? 'bg-amber-500'
        : 'bg-emerald-500';

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="font-medium text-gray-700">{label}</span>
        <span className="text-gray-500">
          {typeof used === 'number' ? `${used.toLocaleString()} / ` : ''}
          {formatLimit(limit)}
          {extra && extra > 0 ? ` (+${extra.toLocaleString()} extra)` : ''}
        </span>
      </div>
      {typeof used === 'number' && !isUnlimited && typeof limit === 'number' && limit > 0 && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
          <div
            className={`h-full rounded-full transition-all ${barColor}`}
            style={{ width: `${percentage}%` }}
          />
        </div>
      )}
    </div>
  );
}

export default function PlanLimitsCard({ className }: { className?: string }) {
  const { capabilities: caps, isLoading, isSuperBusiness, planLabel } =
    useBusinessCapabilities();

  if (isLoading) {
    return (
      <Card className={className}>
        <CardContent className="space-y-3 p-5">
          <div className="h-5 w-40 animate-pulse rounded bg-gray-200" />
          <div className="h-3 w-56 animate-pulse rounded bg-gray-100" />
          <div className="h-2 w-full animate-pulse rounded bg-gray-100" />
        </CardContent>
      </Card>
    );
  }

  const plan = caps?.plan;
  const accessPass = caps?.accessPass;
  const quotas = caps?.quotas ?? {};
  const usage = caps?.usage;
  const isIncluded = (key: string) =>
    isSuperBusiness || caps?.featureFlags?.[key] === true;

  return (
    <Card className={className}>
      <CardHeader className="border-b border-gray-100 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
              {isSuperBusiness ? (
                <Crown className="h-5 w-5" />
              ) : (
                <Gauge className="h-5 w-5" />
              )}
            </div>
            <div>
              <CardTitle className="text-base font-bold text-gray-900">
                Your plan & limits
              </CardTitle>
              <p className="mt-0.5 text-xs text-gray-500">
                {isSuperBusiness
                  ? 'Super Business has unlimited access to every capability.'
                  : `${planLabel}${
                      plan?.isTrial ? ' · Trial' : ''
                    }${accessPass?.name ? ` + ${accessPass.name} pass` : ''}`}
              </p>
            </div>
          </div>
          {!isSuperBusiness && (
            <Button
              asChild
              size="sm"
              variant="outline"
              className="h-8 rounded-lg border-orange-200 text-xs font-semibold text-orange-700 hover:bg-orange-50"
            >
              <Link href="/dashboard/subscription">Upgrade plan</Link>
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="grid gap-6 p-5 md:grid-cols-2">
        <div className="space-y-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
            Usage limits
          </p>
          {usage ? (
            <>
              <UsageRow
                label="Active campaigns"
                used={usage.campaigns.used}
                limit={usage.campaigns.limit}
              />
              <UsageRow
                label="Team members"
                used={usage.teamMembers.used}
                limit={usage.teamMembers.limit}
              />
              <UsageRow
                label="Monthly points"
                used={usage.monthlyPoints.used}
                limit={usage.monthlyPoints.limit}
                extra={
                  (usage.monthlyPoints.extraPoints ?? 0) +
                  (usage.monthlyPoints.addonPoints ?? 0)
                }
              />
              <UsageRow
                label="Monthly stamps"
                used={usage.monthlyStamps.used}
                limit={usage.monthlyStamps.limit}
                extra={usage.monthlyStamps.extraStamps}
              />
            </>
          ) : (
            <p className="text-xs text-gray-500">
              No active plan or access pass found. Choose a plan to unlock the
              dashboard.
            </p>
          )}
          <UsageRow
            label="Rewards per campaign"
            limit={quotas.maxRewardsPerCampaign}
          />
          {typeof quotas.maxRewardPoints === 'number' && quotas.maxRewardPoints !== -1 && (
            <UsageRow
              label="Max points per reward"
              limit={quotas.maxRewardPoints}
            />
          )}
        </div>

        <div className="space-y-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
            Feature access
          </p>
          {FEATURE_ROWS.map((feature) => {
            const included = isIncluded(feature.key);
            return (
              <div
                key={feature.key}
                className="flex items-center justify-between gap-2 rounded-xl border border-gray-100 bg-gray-50/60 px-3 py-2 text-xs"
              >
                <span
                  className={
                    included ? 'font-medium text-gray-800' : 'text-gray-500'
                  }
                >
                  {feature.label}
                </span>
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${
                    included ? 'text-emerald-600' : 'text-gray-400'
                  }`}
                >
                  {included ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Included
                    </>
                  ) : (
                    <>
                      <Lock className="h-3.5 w-3.5" /> Locked
                    </>
                  )}
                </span>
              </div>
            );
          })}
          {!isSuperBusiness && (
            <p className="flex items-start gap-1.5 pt-1 text-[11px] leading-relaxed text-gray-500">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-orange-500" />
              Locked features are set by the plan or access pass assigned by
              MCOM. Upgrade your plan to unlock more.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
