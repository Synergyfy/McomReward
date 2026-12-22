'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import type { Surface } from '@mcom/dashboard-access';
import {
  DashboardAccessContextValue,
  useDashboardAccess,
} from '@/context/DashboardAccessContext';
import { AccessDenied } from './AccessDenied';

export function DashboardSurfaceGate({
  expected,
  children,
}: {
  expected: Surface;
  children: React.ReactNode;
}) {
  const access = useDashboardAccess();
  if (access.surface !== expected) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <AccessDenied
          variant="unavailable"
          surface={access.surface}
        />
      </div>
    );
  }
  return <>{children}</>;
}

export function DashboardRouteGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const access: DashboardAccessContextValue = useDashboardAccess();
  const gate = access.getRouteGate(pathname);

  if (gate.status === 'disabled') {
    return (
      <AccessDenied
        variant="disabled"
        surface={access.surface}
        pageLabel={gate.page.label}
      />
    );
  }
  if (gate.status === 'unavailable') {
    return (
      <AccessDenied
        variant="unavailable"
        surface={access.surface}
      />
    );
  }
  return <>{children}</>;
}
