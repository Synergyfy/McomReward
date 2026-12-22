'use client';

import React from 'react';
import EarnPointsPagePreview from '@/components/dashboard/campaigns/previews/EarnPointsPagePreview';
import { useParams } from 'next/navigation';
import { useGetClaimableCampaignPreview } from '@/services/campaigns/hook';

export default function EarnPointsPreviewPage() {
  const params = useParams();
  const campaignId = typeof params?.campaignId === 'string' ? params.campaignId : undefined;
  const { campaign, isLoading } = useGetClaimableCampaignPreview(campaignId);

  if (isLoading) {
    return <div className="p-4 md:p-8 text-center">Loading campaign details...</div>;
  }

  if (!campaign) {
    return (
      <div className="p-4 md:p-8 text-center">
        <p className="text-lg text-red-600 mb-2">Campaign not found.</p>
      </div>
    );
  }

  return <EarnPointsPagePreview campaign={campaign} />;
}
