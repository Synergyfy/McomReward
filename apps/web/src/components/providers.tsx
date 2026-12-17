'use client';

import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { Toaster } from 'react-hot-toast';
import { CampaignMembershipProvider } from '@/context/CampaignMembershipContext';
import { ImpersonationProvider } from '@/context/ImpersonationContext';
import { AuthBootstrap } from '@/components/auth-bootstrap';

export function Providers({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
      },
    },
  }));

  // The admin preview route is intentionally isolated: no auth bootstrap,
  // account providers, or data hooks run there.
  if (pathname?.startsWith('/dashboard-access-preview')) {
    return <>{children}</>;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <AuthBootstrap />
      <ImpersonationProvider>
        <CampaignMembershipProvider>
          {children}
        </CampaignMembershipProvider>
      </ImpersonationProvider>
      <ReactQueryDevtools initialIsOpen={false} />
      <Toaster position="bottom-right" />
    </QueryClientProvider>
  );
}
