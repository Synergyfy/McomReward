'use client';

import React, { createContext, useContext, useState, ReactNode, useCallback, useMemo } from 'react';

export interface CampaignFormData {
  planType: 'standard' | 'seasonal' | '';
  campaignType: string;
  campaignName: string;
  totalSlots: number | string;
  target_plan_id?: string;
  target_plan_ids?: string[];
  target_plan_variant_ids?: string[];
  target_access_pass_ids?: string[];
  tierSpecificDates?: Record<string, { startDate: Date | undefined; endDate: Date | undefined }>;
  maxRewardsPerCampaign?: number;
  rewardIds: string[];
  selectedRewards: { id: string; title: string }[];
  startDate: Date | undefined;
  endDate: Date | undefined;
  audienceType: string[];
  badgeLevels?: string[];
  wishlistItemIds?: string[];
  wishlistAggregateId?: string; // Added field for wishlist aggregate ID
  campaignMessage: string;
  imageUrl: string;
  imageFile?: File | null; // Added to store the file object
  logoUrl: string;
  logoFile?: File | null; // Added to store the file object
  distributionChannels: {
    qrCode: boolean;
    shareLink: boolean;
    embedButton: boolean;
    emailSend: boolean;
  };
  schedulingRules: {
    startDate: Date | undefined;
    stopAfterClaims: number | string;
    pauseOnRewardEmpty: boolean;
    autoSwitchToPoints: boolean;
  };
  earnTitle?: string;
  earnText?: string;
  redeemTitle?: string;
  redeemText?: string;
  contactTitle?: string;
  contactText?: string;
  contactEmail?: string;
  contactPhone?: string;
  footerText?: string;
  howToEarn: string[];
  termsAndConditions: string[];
  rewardsAvailable?: number | string;
  ctaButtonText?: 'Claim Reward' | 'Join Now' | 'Refer & Earn';
  ctaBgColor?: string;
  ctaTextColor?: string;
  bgColorTextColor?: string;
  bgColor?: string;
}

interface CampaignFormContextType {
  formData: CampaignFormData;
  updateFormData: (fields: Partial<CampaignFormData>) => void;
  resetFormData: () => void;
}

const defaultFormData: CampaignFormData = {
  planType: 'standard',
  campaignType: 'qr_code',
  campaignName: '',
  totalSlots: '',
  target_plan_id: undefined,
  target_plan_ids: [],
  target_plan_variant_ids: [],
  target_access_pass_ids: [],
  tierSpecificDates: {},
  maxRewardsPerCampaign: undefined,
  rewardIds: [],
  selectedRewards: [],
  startDate: undefined,
  endDate: undefined,
  audienceType: ['members'],
  badgeLevels: [],
  wishlistItemIds: [],
  wishlistAggregateId: undefined,
  campaignMessage: '',
  imageUrl: '',
  imageFile: null,
  logoUrl: '',
  logoFile: null,
  distributionChannels: {
    qrCode: false,
    shareLink: false,
    embedButton: false,
    emailSend: false,
  },
  schedulingRules: {
    startDate: undefined,
    stopAfterClaims: 0,
    pauseOnRewardEmpty: false,
    autoSwitchToPoints: true,
  },
  earnTitle: '',
  earnText: '',
  redeemTitle: '',
  redeemText: '',
  contactTitle: '',
  contactText: '',
  contactEmail: '',
  contactPhone: '',
  footerText: '',
  howToEarn: [],
  termsAndConditions: [],
  rewardsAvailable: 0,
  ctaButtonText: 'Join Now',
  ctaBgColor: '',
  ctaTextColor: '',
  bgColorTextColor: '',
  bgColor: '',
};

const CampaignFormContext = createContext<CampaignFormContextType | undefined>(undefined);

export const CampaignFormProvider = ({ children }: { children: ReactNode }) => {
  const [formData, setFormData] = useState<CampaignFormData>(defaultFormData);

  const updateFormData = useCallback((fields: Partial<CampaignFormData>) => {
    setFormData((prev) => ({ ...prev, ...fields }));
  }, []);

  const resetFormData = useCallback(() => {
    setFormData(defaultFormData);
  }, []);

  const value = useMemo(() => ({
    formData,
    updateFormData,
    resetFormData
  }), [formData, updateFormData, resetFormData]);

  return (
    <CampaignFormContext.Provider value={value}>
      {children}
    </CampaignFormContext.Provider>
  );
};

export const useCampaignForm = () => {
  const context = useContext(CampaignFormContext);
  if (!context) {
    throw new Error('useCampaignForm must be used within a CampaignFormProvider');
  }
  return context;
};
