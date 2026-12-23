'use client';

import { Loader2 } from 'lucide-react';
import RedemptionContent from '@/components/customer/redemption/RedemptionContent';
import { useGetParticipantProfile } from '@/services/customer-campaigns/hook';

export default function CustomerRedemptionPage() {
  const { data: profile, isLoading } = useGetParticipantProfile();

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
      </div>
    );
  }

  return (
    <RedemptionContent
      participantCode={profile?.uniqueCode ?? ''}
      isAdmin={false}
    />
  );
}
