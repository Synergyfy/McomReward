'use client';

import React, { useState } from 'react';
import { Progress } from '@/components/ui/progress';
import { CampaignFormProvider } from '@/context/CampaignFormContext';
import Link from 'next/link';
import { Lock } from 'lucide-react';

import StepSetCampaignDetails from '@/components/dashboard/campaigns/StepSetCampaignDetails';
import StepConfigureEarnPoints from '@/components/dashboard/campaigns/StepConfigureEarnPoints';
import StepConfigureRedeemPoints from '@/components/dashboard/campaigns/StepConfigureRedeemPoints';
import StepConfigureContactUs from '@/components/dashboard/campaigns/StepConfigureContactUs';
import StepConfigureFooter from '@/components/dashboard/campaigns/StepConfigureFooter';
import StepReviewAndCreate from '@/components/dashboard/campaigns/StepReviewAndCreate';
import Loader from '@/components/ui/loader';
import { useBusinessCapabilities } from '@/hooks/use-business-capabilities';
import { formatLimit } from '@/lib/business-capabilities';

function CampaignLockedState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8 max-w-lg w-full text-center">
        <div className="mx-auto bg-orange-100 w-16 h-16 rounded-full flex items-center justify-center mb-6">
          <Lock className="h-8 w-8 text-orange-600" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 mb-3">{title}</h2>
        <p className="text-gray-600 mb-6 leading-relaxed">{description}</p>

        <div className="space-y-3">
          <Link
            href="/dashboard/subscription"
            className="block w-full bg-orange-600 text-white font-semibold py-3 px-6 rounded-xl hover:bg-orange-700 transition"
          >
            View Plans & Upgrade
          </Link>
          <Link
            href="/dashboard/campaigns/list"
            className="block w-full bg-gray-100 text-gray-700 font-semibold py-3 px-6 rounded-xl hover:bg-gray-200 transition"
          >
            Manage Existing Campaigns
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function CreateCampaignPage() {
  const [currentStep, setCurrentStep] = useState(1);

  const {
    isLoading,
    isError,
    canCreateCampaignFromScratch,
    isCampaignLimitReached,
    planLabel,
    campaignsUsage,
    isSuperBusiness,
  } = useBusinessCapabilities();

  const totalSteps = 6; // All campaigns are QR code campaigns for now

  const handleNext = () => {
    setCurrentStep((prev) => prev + 1);
  };

  const handleBack = () => {
    setCurrentStep((prev) => Math.max(1, prev - 1));
  };

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return <StepSetCampaignDetails stepNumber={1} onNext={handleNext} />;
      case 2:
        return <StepConfigureEarnPoints onNext={handleNext} onBack={handleBack} />;
      case 3:
        return <StepConfigureRedeemPoints onNext={handleNext} onBack={handleBack} />;
      case 4:
        return <StepConfigureContactUs onNext={handleNext} onBack={handleBack} />;
      case 5:
        return <StepConfigureFooter onNext={handleNext} onBack={handleBack} />;
      case 6:
        return <StepReviewAndCreate stepNumber={6} onBack={handleBack} />;
      default:
        return null;
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader />
      </div>
    );
  }

  if (isError) {
    return (
      <CampaignLockedState
        title="Could not verify your plan"
        description="We couldn't load your plan limits right now. Please refresh the page or try again shortly."
      />
    );
  }

  if (!canCreateCampaignFromScratch) {
    return (
      <CampaignLockedState
        title="Creating campaigns from scratch is locked"
        description={`${
          isSuperBusiness ? 'Your account' : planLabel
        } doesn't include building campaigns from scratch. You can still claim an admin template from your campaigns page, or upgrade your plan to unlock custom campaigns.`}
      />
    );
  }

  if (isCampaignLimitReached) {
    return (
      <CampaignLockedState
        title="Campaign limit reached"
        description={`You've used ${
          campaignsUsage?.used ?? 0
        } of ${formatLimit(
          campaignsUsage?.limit,
        )} active campaign slots on ${planLabel}. Upgrade your plan or wait for an existing campaign to end before creating another.`}
      />
    );
  }

  return (
    <CampaignFormProvider>
      <div className="min-h-screen bg-gray-50 p-4 md:p-6">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">Create New Campaign</h1>
          <p className="text-gray-600 mb-4">Follow the steps to set up your loyalty campaign.</p>

          <div className="mb-6 rounded-xl border border-orange-200 bg-orange-50/60 p-3 text-xs text-orange-900 flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>{planLabel}</strong> · Active campaigns:{' '}
              {campaignsUsage?.used ?? 0} / {formatLimit(campaignsUsage?.limit)}
            </span>
            <Link
              href="/dashboard/subscription"
              className="font-semibold text-orange-700 underline"
            >
              View plan limits
            </Link>
          </div>

          <Progress value={(currentStep / totalSteps) * 100} className="mb-8" />

          {renderStep()}
        </div>
      </div>
    </CampaignFormProvider>
  );
}
