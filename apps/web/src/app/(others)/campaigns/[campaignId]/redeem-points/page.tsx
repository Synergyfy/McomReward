'use client';

import React, { useState, use } from 'react';
import DOMPurify from 'dompurify';
import { hasAuthSession } from '@/lib/auth-cookies';
import { useRouter } from 'next/navigation';
import { RedemptionSuccessDialog } from '@/components/customer/RedemptionSuccessDialog';
import {
    useGetPublicCampaignDetails,
    useGetParticipantBalance,
    useRedeemRewardSelf,
} from '@/services/customer-campaigns/hook';
import { RewardResponse } from '@/services/rewards/types';
import PublicRewardCard from '@/components/rewards/PublicRewardCard';
import CampaignRedemptionMethods from '@/components/customer/CampaignRedemptionMethods';
import { toast } from 'sonner';

interface PageProps {
    params: Promise<{ campaignId: string }>;
}

export default function RedeemPointsPage({ params }: PageProps) {
    const { campaignId } = use(params);
    const router = useRouter();
    const { data: campaign, isLoading, error } = useGetPublicCampaignDetails(campaignId);
    const { data: balance } = useGetParticipantBalance(campaignId);
    const { mutateAsync: redeemReward } = useRedeemRewardSelf();

    const userPoints = balance?.balance || 0;
    const userStamps = balance?.stampBalance || 0;
    const isMember = Boolean(balance);

    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [selectedReward, setSelectedReward] = useState<{ title: string } | null>(null);

    const handleRedeemClick = async (reward: RewardResponse) => {
        if (!hasAuthSession()) {
            router.push(`/login?campaignId=${campaignId}&redirect=/campaigns/${campaignId}/redeem-points`);
            return;
        }

        try {
            await redeemReward({
                rewardId: reward.id,
                campaignId: campaignId,
            });
            setSelectedReward(reward);
            setIsDialogOpen(true);
        } catch (error) {
            const apiMessage = (
                error as { response?: { data?: { message?: string | string[] } } }
            )?.response?.data?.message;
            const message = Array.isArray(apiMessage) ? apiMessage[0] : apiMessage;
            toast.error(message || 'Failed to redeem reward. Please try again.');
        }
    };

    if (isLoading) {
        return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
    }

    if (error || !campaign) {
        return <div className="min-h-screen flex items-center justify-center text-red-500">Failed to load rewards.</div>;
    }

    return (
        <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
            <div className="max-w-7xl mx-auto">
                <div className="mb-8 text-center">
                    <h1 className="text-4xl font-extrabold text-gray-800">
                        {campaign.redeemRewardPageTitle || 'Redeem Your Points'}
                    </h1>
                    <div className="mt-2 text-lg text-gray-600">
                        {campaign.redeemRewardPageDescription && (
                            <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(campaign.redeemRewardPageDescription) }} />
                        )}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-lg text-gray-600">
                        <span>
                            Current Points:{' '}
                            <span className="font-bold text-orange-600">{userPoints.toLocaleString()}</span>
                        </span>
                        <span>
                            Current Stamps:{' '}
                            <span className="font-bold text-blue-600">{userStamps.toLocaleString()}</span>
                        </span>
                    </div>
                </div>

                {/* Rewards Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                    {campaign.businessRewards && campaign.businessRewards.length > 0 ? (
                        campaign.businessRewards.map((reward) => (
                            <PublicRewardCard
                                key={reward.id}
                                reward={reward}
                                userPoints={userPoints}
                                userStamps={userStamps}
                                isMember={isMember}
                                onRedeem={() => handleRedeemClick(reward)}
                                className="h-full"
                            />
                        ))
                    ) : (
                        <div className="col-span-full text-center text-gray-500">No rewards available for redemption at this time.</div>
                    )}
                </div>

                <CampaignRedemptionMethods campaignId={campaignId} />
            </div>
            {selectedReward && (
                <RedemptionSuccessDialog
                    isOpen={isDialogOpen}
                    onClose={() => setIsDialogOpen(false)}
                    rewardTitle={selectedReward.title}
                />
            )}
        </div>
    );
}
