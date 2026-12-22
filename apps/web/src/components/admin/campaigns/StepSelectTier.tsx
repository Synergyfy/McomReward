'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useCampaignForm } from "@/context/CampaignFormContext";
import { useGetAdminPlans } from '@/services/admin/plans';
import { useGetAdminAccessPassPlans } from '@/services/admin/access-passes';
import { PlanVariantSelector } from '@/components/admin/plans/PlanVariantSelector';
import { derivePlanIdsFromVariantIds } from '@/lib/plan-variants';

interface StepProps {
    onNext: () => void;
    onBack: () => void;
}

export default function StepSelectTier({ onNext, onBack }: StepProps) {
    const { formData, updateFormData } = useCampaignForm();
    const { data: allPlans, isLoading } = useGetAdminPlans();
    const { data: accessPasses, isLoading: isLoadingAccessPasses } =
        useGetAdminAccessPassPlans();

    const plans = React.useMemo(
        () => (allPlans ? allPlans.filter((plan) => plan.isActive) : []),
        [allPlans],
    );
    const activeAccessPasses = React.useMemo(
        () => (accessPasses ? accessPasses.filter((pass) => pass.isActive !== false) : []),
        [accessPasses],
    );

    const getMaxRewardsPerCampaign = (
        selectedVariantIds: string[],
        selectedAccessPassIds: string[],
    ): number | undefined => {
        const selectedSet = new Set(selectedVariantIds);
        const selectedPassSet = new Set(selectedAccessPassIds);
        const variantLimits = plans
            .flatMap((plan) => plan.variants || [])
            .filter((variant) => selectedSet.has(variant.id) && variant.isActive !== false)
            .map((variant) => variant.configuration?.quotas?.maxRewardsPerCampaign);
        const accessPassLimits = activeAccessPasses
            .filter((pass) => selectedPassSet.has(pass.id))
            .map((pass) => pass.configuration?.quotas?.maxRewardsPerCampaign);
        const limits = [...variantLimits, ...accessPassLimits].filter(
            (limit): limit is number => typeof limit === 'number',
        );

        if (limits.length === 0) return undefined;
        const finiteLimits = limits.filter((limit) => limit >= 0);
        if (finiteLimits.length === 0) return -1;
        return Math.min(...finiteLimits);
    };

    const handleVariantSelectionChange = (selectedVariantIds: string[]) => {
        const selectedPlanIds = derivePlanIdsFromVariantIds(plans, selectedVariantIds);
        const selectedAccessPassIds = formData.target_access_pass_ids || [];

        updateFormData({
            target_plan_variant_ids: selectedVariantIds,
            target_plan_ids: selectedPlanIds,
            target_plan_id: selectedPlanIds[0],
            maxRewardsPerCampaign: getMaxRewardsPerCampaign(
                selectedVariantIds,
                selectedAccessPassIds,
            ),
        });
    };

    const handleAccessPassSelectionChange = (selectedAccessPassIds: string[]) => {
        updateFormData({
            target_access_pass_ids: selectedAccessPassIds,
            maxRewardsPerCampaign: getMaxRewardsPerCampaign(
                formData.target_plan_variant_ids || [],
                selectedAccessPassIds,
            ),
        });
    };

    const isFormValid = () => {
        return (
            (formData.target_plan_variant_ids?.length || 0) > 0 ||
            (formData.target_access_pass_ids?.length || 0) > 0
        );
    };

    const [isMounted, setIsMounted] = React.useState(false);
    React.useEffect(() => {
        setIsMounted(true);
    }, []);

    if (!isMounted) {
        return <div className="p-8 text-center">Loading selection...</div>;
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>Step 1: Select Plan, Variants &amp; Access Passes</CardTitle>
                <CardDescription>Choose the plans, variants or access passes this campaign should target.</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    <div>
                        <Label htmlFor="plan">Target Plans, Variants &amp; Access Passes</Label>
                        <p className="text-sm text-muted-foreground mt-1 mb-3">
                            Select a plan to reveal its Standard, Pro and Pro+ variants, or include standalone access passes.
                        </p>

                        <PlanVariantSelector
                            plans={plans}
                            selectedVariantIds={formData.target_plan_variant_ids || []}
                            onChange={handleVariantSelectionChange}
                            isLoading={isLoading}
                            emptyMessage="No active plans or access passes available."
                            columns={2}
                            accessPasses={activeAccessPasses}
                            selectedAccessPassIds={formData.target_access_pass_ids || []}
                            onAccessPassChange={handleAccessPassSelectionChange}
                            accessPassesLoading={isLoadingAccessPasses}
                        />

                        <div className="mt-3 min-h-5">
                            {((formData.target_plan_variant_ids?.length || 0) > 0 ||
                                (formData.target_access_pass_ids?.length || 0) > 0) && (
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-sm text-blue-800">
                                    {(formData.target_plan_variant_ids?.length || 0) > 0 && (
                                        <span className="font-semibold">
                                            {formData.target_plan_variant_ids?.length} plan variant{formData.target_plan_variant_ids?.length === 1 ? '' : 's'} selected
                                        </span>
                                    )}
                                    {(formData.target_access_pass_ids?.length || 0) > 0 && (
                                        <span className="font-semibold">
                                            {formData.target_access_pass_ids?.length} access pass{formData.target_access_pass_ids?.length === 1 ? '' : 'es'} selected
                                        </span>
                                    )}
                                    {formData.maxRewardsPerCampaign !== undefined && (
                                        <span className="text-blue-700/80">
                                            Max rewards per campaign: {formData.maxRewardsPerCampaign === -1 ? 'Unlimited' : formData.maxRewardsPerCampaign}
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex justify-end mt-6">
                    <Button onClick={onNext} disabled={!isFormValid()}>Next</Button>
                </div>
            </CardContent>
        </Card>
    );
}
