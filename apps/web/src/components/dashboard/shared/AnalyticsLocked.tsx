'use client';

import React from 'react';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

interface AnalyticsLockedProps {
  planLabel: string;
  title?: string;
  description?: string;
  backHref?: string;
  backLabel?: string;
}

export default function AnalyticsLocked({
  planLabel,
  title = 'Advanced analytics is locked',
  description,
  backHref = '/dashboard',
  backLabel = 'Back to Dashboard',
}: AnalyticsLockedProps) {
  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6 flex items-center justify-center">
      <Card className="max-w-lg w-full border-gray-100 shadow-sm">
        <CardContent className="p-8 text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-orange-100 text-orange-600">
            <Lock className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">{title}</h1>
          <p className="text-sm leading-relaxed text-gray-600 mb-6">
            {description ?? (
              <>
                Advanced analytics isn&apos;t included in{' '}
                <strong>{planLabel}</strong>. Upgrade your plan or access pass
                to unlock detailed charts, reports, and performance insights.
              </>
            )}
          </p>
          <div className="space-y-3">
            <Link
              href="/dashboard/subscription"
              className="block w-full rounded-xl bg-orange-600 px-6 py-3 text-sm font-semibold text-white hover:bg-orange-700"
            >
              View Plans & Upgrade
            </Link>
            <Link
              href={backHref}
              className="block w-full rounded-xl bg-gray-100 px-6 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-200"
            >
              {backLabel}
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
