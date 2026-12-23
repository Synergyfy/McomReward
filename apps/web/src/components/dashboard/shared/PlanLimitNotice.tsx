import React from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface PlanLimitNoticeProps {
  title: string;
  description: React.ReactNode;
  actionLabel?: string;
  actionHref?: string;
  tone?: 'amber' | 'blue';
  className?: string;
}

export default function PlanLimitNotice({
  title,
  description,
  actionLabel = 'View plans & upgrades',
  actionHref = '/dashboard/subscription',
  tone = 'amber',
  className,
}: PlanLimitNoticeProps) {
  const isBlue = tone === 'blue';
  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-start sm:justify-between',
        isBlue
          ? 'border-blue-200 bg-blue-50/80'
          : 'border-amber-200 bg-amber-50/80',
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border',
            isBlue
              ? 'border-blue-200 bg-white text-blue-600'
              : 'border-amber-200 bg-white text-amber-600',
          )}
        >
          {isBlue ? <Lock className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
        </div>
        <div className="min-w-0">
          <p
            className={cn(
              'text-sm font-semibold',
              isBlue ? 'text-blue-950' : 'text-amber-950',
            )}
          >
            {title}
          </p>
          <div
            className={cn(
              'mt-0.5 text-xs leading-relaxed sm:text-sm',
              isBlue ? 'text-blue-900/80' : 'text-amber-900/80',
            )}
          >
            {description}
          </div>
        </div>
      </div>
      {actionLabel && actionHref && (
        <Button
          asChild
          size="sm"
          variant="outline"
          className={cn(
            'h-9 shrink-0 gap-1.5 rounded-xl bg-white text-xs font-semibold',
            isBlue
              ? 'border-blue-200 text-blue-700 hover:bg-blue-50'
              : 'border-amber-300 text-amber-800 hover:bg-amber-100',
          )}
        >
          <Link href={actionHref}>
            {actionLabel}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      )}
    </div>
  );
}
