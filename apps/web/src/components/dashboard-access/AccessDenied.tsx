'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { ArrowLeft, LifeBuoy, LockKeyhole, UserRound } from 'lucide-react';
import type { Surface } from '@mcom/dashboard-access';
import { getAccountManagerUrl } from '@/lib/account-manager-url';

export interface AccessDeniedProps {
  variant?: 'disabled' | 'unavailable';
  surface: Surface;
  /** Owning page label for the admin-disabled copy. */
  pageLabel?: string;
  onBackToDashboard?: () => void;
}

export function AccessDenied({
  variant = 'disabled',
  surface,
  pageLabel,
  onBackToDashboard,
}: AccessDeniedProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isBusiness = surface === 'business';
  const dashboardHref = isBusiness ? '/dashboard' : '/participant';
  const accountManagerUrl = getAccountManagerUrl();

  useEffect(() => {
    headingRef.current?.focus();
  }, [variant]);

  const isDisabled = variant === 'disabled';
  const heading = isDisabled
    ? "You can't access this page for now"
    : "This page isn't available for your account";
  const pageName = pageLabel || 'This page';
  const description = isDisabled
    ? `${pageName} is currently unavailable for your account. Please contact your account manager for assistance.`
    : "This page doesn't exist for your account or isn't available for your audience. Please use the navigation or return to your dashboard.";

  return (
    <section
      role="alert"
      aria-labelledby="dashboard-access-denied-heading"
      className="access-denied-enter mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 py-10 text-center"
      data-testid={isDisabled ? 'access-denied-disabled' : 'access-denied-unavailable'}
    >
      <div
        className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-orange-100 bg-orange-50 text-orange-600 shadow-sm"
        aria-hidden="true"
      >
        {isDisabled ? <LockKeyhole className="h-8 w-8" /> : <LifeBuoy className="h-8 w-8" />}
      </div>
      <h1
        id="dashboard-access-denied-heading"
        ref={headingRef}
        tabIndex={-1}
        className="text-2xl font-bold tracking-tight text-gray-900 outline-none sm:text-3xl"
      >
        {heading}
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-gray-600 sm:text-base">
        {description}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {isDisabled ? (
          <>
            <a
              href={accountManagerUrl || undefined}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="contact-account-manager"
              className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
            >
              <UserRound className="h-4 w-4" aria-hidden="true" />
              Contact Account Manager
            </a>
            <Link
              href={dashboardHref}
              onClick={(event) => {
                if (onBackToDashboard) {
                  event.preventDefault();
                  onBackToDashboard();
                }
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Dashboard
            </Link>
          </>
        ) : (
          <Link
            href={dashboardHref}
            onClick={(event) => {
              if (onBackToDashboard) {
                event.preventDefault();
                onBackToDashboard();
              }
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Dashboard
          </Link>
        )}
      </div>
    </section>
  );
}
