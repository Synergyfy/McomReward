'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useCampaignForm } from "@/context/CampaignFormContext";
import { useGetTiers } from '@/services/tiers/hook';
import { TierResponse } from '@/services/tiers/types';
import ReactSelect, { MultiValue } from 'react-select'; // Using react-select for multi-select support

interface StepProps {
    onNext: () => void;
    onBack: () => void;
}

export default function StepSelectTier({ onNext, onBack }: StepProps) {
    const { formData, updateFormData } = useCampaignForm();
    const { data: allTiers, isLoading } = useGetTiers();

    // All admin campaigns are standard; seasonal tiers are not selectable.
    const tiers = React.useMemo(
        () => (allTiers ? allTiers.filter(t => t.type !== 'seasonal') : []),
        [allTiers],
    );

    // Handle multi-select for BOTH Standard and Seasonal
    const handleMultiTierChange = (selectedOptions: MultiValue<{ value: string; label: string }>) => {
        const selectedIds = selectedOptions ? selectedOptions.map(opt => opt.value) : [];

        // For maxRewards, we might pick the most restrictive, or just the first.
        const firstTier = tiers.find(t => t.id === selectedIds[0]);

        updateFormData({
            target_tier_ids: selectedIds,
            target_tier_id: selectedIds[0], // Primary for backward compat
            maxRewardsPerCampaign: firstTier?.configuration?.quotas?.maxRewardsPerCampaign
        });
    };

    const isFormValid = () => {
        // Check array length for validity for both types
        return (formData.target_tier_ids?.length || 0) > 0;
    };

    const tierOptions = React.useMemo(() => {
        if (!tiers) return [];
        // Ensure uniqueness just in case
        const seen = new Set();
        return tiers
            .filter(t => {
                if (seen.has(t.id)) return false;
                seen.add(t.id);
                return true;
            })
            .map(t => ({ value: t.id, label: t.name }));
    }, [tiers]);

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
                <CardTitle>Step 1: Select Tier</CardTitle>
                <CardDescription>Select the tier(s) that this campaign targets.</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    <div>
                        <Label htmlFor="tier">Target Tier</Label>

                        <div className="mt-2">
                            <ReactSelect
                                instanceId="tier-select-input-v2"
                                isMulti
                                options={tierOptions}
                                value={tierOptions.filter(opt => formData.target_tier_ids?.includes(opt.value))}
                                onChange={handleMultiTierChange}
                                isLoading={isLoading}
                                placeholder="Select standard tiers..."
                            />
                        </div>

                        <div className="mt-1 min-h-5">
                            {formData.maxRewardsPerCampaign !== undefined && (
                                <p className="text-sm text-gray-500">
                                    Max rewards for this tier: {formData.maxRewardsPerCampaign === -1 ? 'Unlimited' : formData.maxRewardsPerCampaign}
                                </p>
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
