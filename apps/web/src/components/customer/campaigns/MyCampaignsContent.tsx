'use client';

import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import CampaignTransactionHistoryDialog from '@/components/customer/CampaignTransactionHistoryDialog';
import { WishlistButton } from '@/components/customer/wishlist/WishlistButton';
import {
  WishlistModal,
  WishlistFormValues,
} from '@/components/customer/wishlist/WishlistModal';
import { MyCampaign, PaginatedResponse } from '@/services/customer-campaigns/types';
import { useCreateWishlistItem } from '@/services/wishlist/hook';
import { CreateWishlistDto } from '@/services/wishlist/types';
import { Skeleton } from '@/components/ui/skeleton';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

interface MyCampaignsContentProps {
  data?: PaginatedResponse<MyCampaign>;
  isLoading: boolean;
}

function CampaignBanner({ src, alt }: { src?: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400 text-sm">
        No Image
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className="h-full w-full object-cover"
    />
  );
}

export default function MyCampaignsContent({ data, isLoading }: MyCampaignsContentProps) {
  const [isHistoryDialogOpen, setIsHistoryDialogOpen] = useState(false);
  const [isWishlistModalOpen, setIsWishlistModalOpen] = useState(false);
  const [selectedCampaignId, setSelectedCampaignId] = useState('');
  const [selectedCampaignTitle, setSelectedCampaignTitle] = useState('');
  const [selectedWishlistItemName, setSelectedWishlistItemName] = useState<string | undefined>();
  const { mutateAsync: createWishlist } = useCreateWishlistItem();

  const handleCardClick = (campaignId: string, campaignTitle: string) => {
    setSelectedCampaignId(campaignId);
    setSelectedCampaignTitle(campaignTitle);
    setIsHistoryDialogOpen(true);
  };

  const handleWishlistClick = (e: React.MouseEvent, title: string) => {
    e.stopPropagation();
    setSelectedWishlistItemName(title);
    setIsWishlistModalOpen(true);
  };

  const handleWishlistSave = async (item: WishlistFormValues) => {
    const categoryId = item.category;
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        categoryId,
      );

    if (!isUuid) {
      toast.error('Please select a valid category.');
      return;
    }

    const payload: CreateWishlistDto = {
      itemName: item.name,
      itemImageUrl: item.imageUrl,
      categoryId,
      occasion: item.occasion
        ? (item.occasion.toUpperCase() as
            | 'BIRTHDAY'
            | 'ANNIVERSARY'
            | 'NONE'
            | 'CUSTOM')
        : 'NONE',
      season: 'NONE',
      targetDate: item.targetDate,
      priority: item.priority.toUpperCase() as 'LOW' | 'MEDIUM' | 'HIGH',
      marketingConsent: item.consent,
      isForThirdParty: item.isForThirdParty || false,
      recipientName: item.recipientName,
      recipientEmail: item.recipientEmail,
      recipientPhone: item.recipientPhone,
      relationship: item.relationship,
    };

    try {
      await createWishlist(payload);
      toast.success('Item added to your wishlist.');
    } catch (error) {
      console.error('Error saving wishlist item:', error);
      toast.error('Failed to save item. Please try again.');
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-8 bg-[#f9fafb] text-gray-800">
        <div className="text-center">
          <Skeleton className="h-12 w-64 mx-auto mb-4 bg-gray-200" />
          <Skeleton className="h-6 w-96 mx-auto bg-gray-200" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="overflow-hidden shadow-lg rounded-2xl bg-white border border-gray-200">
              <Skeleton className="h-40 w-full bg-gray-100" />
              <CardContent className="p-6 space-y-4">
                <Skeleton className="h-4 w-1/3 bg-gray-100" />
                <Skeleton className="h-6 w-2/3 bg-gray-100" />
                <Skeleton className="h-4 w-full bg-gray-100" />
                <Skeleton className="h-2 w-full bg-gray-100" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  const campaigns = data?.data || [];

  return (
    <div className="space-y-8 bg-[#f9fafb] text-gray-800">
      <div className="text-center">
        <h1 className="text-4xl md:text-5xl font-extrabold text-gray-900 tracking-tight">My Campaigns</h1>
        <p className="mt-4 text-lg text-gray-500">Track your progress and see the rewards you&apos;re working towards.</p>
      </div>

      {campaigns.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl shadow-sm border border-gray-200">
          <div className="max-w-md mx-auto px-4">
            <h3 className="text-2xl font-bold text-gray-900 mb-2">No Campaigns Yet</h3>
            <p className="text-gray-500 mb-8">
              You haven&apos;t joined any campaigns yet. Start exploring available campaigns to earn rewards!
            </p>
            <Link href="/campaigns">
              <Button size="lg" className="bg-[#f54900] hover:bg-[#f54900]/95 text-white font-bold py-3 px-8 rounded-full shadow-lg transform transition hover:scale-105 border-none">
                Start Earning
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {campaigns.map((campaign: MyCampaign) => {
            const target = campaign.regularPointsThreshold || 1000;
            const progress = Math.min((campaign.balance / target) * 100, 100);

            return (
              <Card
                key={campaign.id}
                role="button"
                tabIndex={0}
                className="overflow-hidden shadow-lg hover:shadow-xl transition-shadow duration-300 rounded-2xl cursor-pointer bg-white border border-gray-200"
                onClick={() => handleCardClick(campaign.id, campaign.name)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleCardClick(campaign.id, campaign.name);
                  }
                }}
              >
                <div className="relative h-40 w-full bg-gray-50">
                  <CampaignBanner src={campaign.bannerUrl} alt={campaign.name} />
                  <div className="absolute top-2 right-2 bg-black/30 rounded-full backdrop-blur-sm">
                    <WishlistButton
                      onClick={(e) => handleWishlistClick(e, campaign.name)}
                      label={`Save ${campaign.name} to wishlist`}
                    />
                  </div>
                </div>
                <CardContent className="p-6 text-gray-800">
                  <h2 className="text-xl font-bold mb-2 text-gray-900">{campaign.name}</h2>
                  <p className="text-gray-500 mb-4 text-sm line-clamp-2">{campaign.campaignMessage || 'No description available.'}</p>

                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-semibold text-gray-700">Balance: {campaign.balance}</span>
                    {campaign.regularPointsThreshold && (
                      <span className="text-gray-400">Target: {campaign.regularPointsThreshold}</span>
                    )}
                  </div>

                  {campaign.regularPointsThreshold ? (
                    <>
                      <Progress value={progress} className="h-2 bg-gray-100" />
                      <p className="text-xs text-right text-gray-400 mt-1">{progress.toFixed(0)}% to next reward</p>
                    </>
                  ) : (
                    <div className="h-2"></div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <CampaignTransactionHistoryDialog
        isOpen={isHistoryDialogOpen}
        onClose={() => setIsHistoryDialogOpen(false)}
        campaignId={selectedCampaignId}
        campaignTitle={selectedCampaignTitle}
      />
      <WishlistModal
        isOpen={isWishlistModalOpen}
        onClose={() => setIsWishlistModalOpen(false)}
        itemName={selectedWishlistItemName}
        onSave={handleWishlistSave}
      />
    </div>
  );
}
