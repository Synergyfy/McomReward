'use client';

import React, { useState } from 'react';
import { Progress } from '@/components/ui/progress';
import { CampaignFormProvider } from '@/context/CampaignFormContext';

import StepSelectTier from '@/components/admin/campaigns/StepSelectTier';
import StepSetCampaignDetails from '@/components/admin/campaigns/StepSetCampaignDetails';
import StepConfigureEarnPoints from '@/components/admin/campaigns/StepConfigureEarnPoints';
import StepConfigureRedeemPoints from '@/components/admin/campaigns/StepConfigureRedeemPoints';
import StepConfigureContactUs from '@/components/admin/campaigns/StepConfigureContactUs';
import StepConfigureFooter from '@/components/admin/campaigns/StepConfigureFooter';
import StepReviewAndCreate from '@/components/admin/campaigns/StepReviewAndCreate';
import { useSearchParams } from 'next/navigation';
import { useGuide } from '@/context/GuideContext';
import { Suspense, useEffect } from 'react';

function CreateCampaignContent() {
  const [currentStep, setCurrentStep] = useState(1);
  const searchParams = useSearchParams();
  const shouldStartTour = searchParams.get('tour') === 'true';
  const { startGuide, goToStep } = useGuide();

  useEffect(() => {
    if (shouldStartTour) {
        startGuide('CAMPAIGN');
        // Map wizard steps to guide steps roughly:
        // Step 1 (Select Tier) -> Guide Step 0
        // Step 2 (Details) -> Guide Step 1
        // Step 7 (Review) -> Guide Step 2
        if (currentStep === 1) goToStep(0);
        else if (currentStep === 2) goToStep(1);
        else if (currentStep === 7) goToStep(2);
    }
  }, [shouldStartTour, startGuide, currentStep, goToStep]);

  const totalSteps = 7;

  const handleNext = () => {
    setCurrentStep((prev) => prev + 1);
  };

  const handleBack = () => {
    setCurrentStep((prev) => Math.max(1, prev - 1));
  };

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return <StepSelectTier key="step-1" onNext={handleNext} onBack={handleBack} />;
      case 2:
        return <StepSetCampaignDetails key="step-2" onNext={handleNext} onBack={handleBack} />;
      case 3:
        return <StepConfigureEarnPoints key="step-3" onNext={handleNext} onBack={handleBack} />;
      case 4:
        return <StepConfigureRedeemPoints key="step-4" onNext={handleNext} onBack={handleBack} />;
      case 5:
        return <StepConfigureContactUs key="step-5" onNext={handleNext} onBack={handleBack} />;
      case 6:
        return <StepConfigureFooter key="step-6" onNext={handleNext} onBack={handleBack} />;
      case 7:
        return <StepReviewAndCreate key="step-7" onBack={handleBack} />;
      default:
        return null;
    }
  };

  return (
    <CampaignFormProvider>
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-3xl font-bold text-gray-900 mb-2" id="campaign-step-indicator">Create New Campaign</h1>
          <p className="text-gray-600 mb-8">Follow the steps to set up your loyalty campaign.</p>

          <Progress value={(currentStep / totalSteps) * 100} className="mb-8" />

          {renderStep()}
        </div>
      </div>
    </CampaignFormProvider>
  );
}

export default function AdminCreateCampaignPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <CreateCampaignContent />
    </Suspense>
  );
}