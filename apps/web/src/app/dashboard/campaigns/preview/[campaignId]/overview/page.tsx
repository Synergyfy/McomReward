'use client';

import React from 'react';
import CampaignPreview from '@/components/dashboard/campaigns/previews/CampaignPreview';
import { useParams } from 'next/navigation';
import { useGetClaimableCampaignPreview } from '@/services/campaigns/hook';

export default function CampaignPreviewPage() {
  const params = useParams();
  const campaignId = typeof params?.campaignId === 'string' ? params.campaignId : undefined;
  const { campaign, isLoading: isLoadingCampaigns } = useGetClaimableCampaignPreview(campaignId);

  if (isLoadingCampaigns) {
    return <div className="p-4 md:p-8 text-center">Loading campaign details...</div>;
  }

  if (!campaign) {
    return (
      <div className="p-4 md:p-8 text-center">
        <p className="text-lg text-red-600 mb-2">Campaign not found or not claimable.</p>
        <p className="text-sm text-gray-500">ID: {campaignId}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <CampaignPreview campaign={campaign} isClaimable={true} />
    </div>
  );
}
