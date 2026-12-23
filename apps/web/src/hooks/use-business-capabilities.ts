'use client';

import { useGetBusinessCapabilities } from '@/services/business/hook';
import {
  effectiveQuota,
  hasCapability,
  isQuotaExhausted,
  getPlanDisplayName,
} from '@/lib/business-capabilities';

export function useBusinessCapabilities() {
  const query = useGetBusinessCapabilities();
  const capabilities = query.data;

  const isSuperBusiness = capabilities?.isSuperBusiness === true;
  const planLabel = getPlanDisplayName(capabilities);

  const canCreateCampaignFromScratch = hasCapability(
    capabilities,
    'canCreateCampaignFromScratch',
  );
  const canCreateRewardFromScratch = hasCapability(
    capabilities,
    'canCreateRewardFromScratch',
  );
  const canEditAdminTemplates = hasCapability(
    capabilities,
    'canEditAdminTemplates',
  );
  const canUpdateReward = hasCapability(capabilities, 'canUpdateReward');
  const hasAdvancedAnalytics = hasCapability(
    capabilities,
    'hasAccessToAdvancedAnalytics',
  );

  const isCampaignLimitReached = isQuotaExhausted(capabilities, 'campaigns');
  const isTeamLimitReached = isQuotaExhausted(capabilities, 'teamMembers');

  const maxRewardsPerCampaign = effectiveQuota(
    capabilities,
    'maxRewardsPerCampaign',
  );
  const maxRewardPoints = effectiveQuota(capabilities, 'maxRewardPoints');

  return {
    ...query,
    capabilities,
    isSuperBusiness,
    planLabel,
    canCreateCampaignFromScratch,
    canCreateRewardFromScratch,
    canEditAdminTemplates,
    canUpdateReward,
    hasAdvancedAnalytics,
    isCampaignLimitReached,
    isTeamLimitReached,
    canStartCampaignFromScratch:
      canCreateCampaignFromScratch && !isCampaignLimitReached,
    canClaimCampaign: !isCampaignLimitReached,
    maxRewardsPerCampaign,
    maxRewardPoints,
    campaignsUsage: capabilities?.usage?.campaigns,
    teamMembersUsage: capabilities?.usage?.teamMembers,
    monthlyPointsUsage: capabilities?.usage?.monthlyPoints,
    monthlyStampsUsage: capabilities?.usage?.monthlyStamps,
    hasAccess: capabilities?.hasAccess === true || isSuperBusiness,
  };
}

export type BusinessCapabilitiesState = ReturnType<
  typeof useBusinessCapabilities
>;
