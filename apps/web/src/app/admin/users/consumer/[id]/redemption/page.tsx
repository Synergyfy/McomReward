'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import RedemptionContent from '@/components/customer/redemption/RedemptionContent';
import { useAdminParticipantDetails } from '@/services/admin/hook';

export default function AdminRedemptionPage() {
  const params = useParams();
  const id = params?.id as string;
  const { data: user, isLoading } = useAdminParticipantDetails(id);

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <RedemptionContent
      participantCode={user?.uniqueCode ?? ''}
      isAdmin={true}
    />
  );
}
