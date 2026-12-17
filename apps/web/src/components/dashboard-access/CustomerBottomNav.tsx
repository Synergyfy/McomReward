'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { DashboardNav } from './DashboardNav';
import { useDashboardAccessOptional } from '@/context/DashboardAccessContext';

export function CustomerBottomNav({ className }: { className?: string }) {
  const pathname = usePathname() || '/participant';
  const access = useDashboardAccessOptional();
  if (!access || access.surface !== 'customer') return null;
  return (
    <DashboardNav
      surface="customer"
      states={access.states}
      pathname={pathname}
      variant="bottom"
      className={className}
      bottomKeys={[
        'customer.home',
        'customer.market',
        'customer.wallet',
        'customer.settings',
      ]}
    />
  );
}
