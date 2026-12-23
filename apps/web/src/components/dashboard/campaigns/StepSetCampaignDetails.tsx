'use client';

import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { CloudinaryUpload } from '@/components/ui/cloudinary-upload';
import DateTimePicker from './datePicker';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Clock,
  Gift,
  ImageIcon,
  Megaphone,
  MessageSquareText,
  Plus,
  QrCode,
  Sparkles,
  X,
} from 'lucide-react';
import { useCampaignForm } from '@/context/CampaignFormContext';
import { useGetBusinessRewards } from '@/services/business-reward/hooks';
import { useBusinessCapabilities } from '@/hooks/use-business-capabilities';
import { toast } from 'sonner';
import SelectRewardModal from './SelectRewardModal';

interface StepProps {
  onNext: () => void;
  onBack?: () => void;
  stepNumber?: number;
}

export default function StepSetCampaignDetails({ onNext, onBack, stepNumber = 2 }: StepProps) {
  const { formData, updateFormData } = useCampaignForm();
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const searchParams = useSearchParams();
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(formData.imageUrl || null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(formData.logoUrl || null);
  const dealName = searchParams.get('dealName');

  const [isRewardModalOpen, setIsRewardModalOpen] = useState(false);

  // Fetch rewards to have access to full reward details if needed for initial load
  // (though formData.selectedRewards should ideally be populated)
  const { data: rewardsData, isLoading: isLoadingRewards } = useGetBusinessRewards(1, 100);
  const {
    capabilities,
    planLabel,
    maxRewardsPerCampaign,
  } = useBusinessCapabilities();
  const expiryCandidates = [
    capabilities?.plan?.expiresAt,
    capabilities?.accessPass?.expiresAt,
  ]
    .filter((value): value is string => Boolean(value))
    .map((value) => new Date(value).getTime())
    .filter((value) => !Number.isNaN(value));
  const entitlementExpiresAt = expiryCandidates.length
    ? new Date(Math.min(...expiryCandidates))
    : undefined;

  const isActive = formData.startDate && formData.endDate &&
    new Date(formData.startDate) < new Date() &&
    new Date(formData.endDate) > new Date();

  const isExpired = formData.endDate && new Date(formData.endDate) < new Date();
  const isStartDateDisabled = !!(isActive && !isExpired);

  useEffect(() => {
    const from = searchParams.get('from');
    const itemName = searchParams.get('itemName');
    const wishlistId = searchParams.get('wishlistId');

    if (from === 'wishlist' && itemName) {
      updateFormData({
        campaignName: formData.campaignName || `${itemName} Campaign`,
        audienceType: ['wishlist_target'],
        wishlistItemIds: [itemName],
        wishlistAggregateId: wishlistId || undefined,
      });
    } else if (dealName && !formData.campaignName) {
      updateFormData({
        campaignName: `${dealName} Campaign`,
        audienceType: ['wishlist_target'],
        wishlistItemIds: [dealName],
      });
    }
  }, [searchParams, formData.campaignName, updateFormData, dealName]);

  useEffect(() => {
    if (formData.imageUrl) setImagePreviewUrl(formData.imageUrl);
    if (formData.logoUrl) setLogoPreviewUrl(formData.logoUrl);
  }, [formData.imageUrl, formData.logoUrl]);

  const handleFileSelect = (file: File | null, previewUrl: string | null) => {
    setImagePreviewUrl(previewUrl);
    updateFormData({ imageUrl: previewUrl || '', imageFile: file });
  };

  const handleLogoSelect = (file: File | null, previewUrl: string | null) => {
    setLogoPreviewUrl(previewUrl);
    updateFormData({ logoUrl: previewUrl || '', logoFile: file });
  };

  const handleNextClick = () => {
    const newErrors: Record<string, boolean> = {};
    const { campaignName, totalSlots, rewardIds, startDate, endDate, campaignMessage, audienceType, badgeLevels, wishlistItemIds, campaignType } = formData;

    if (!campaignName.trim()) newErrors.campaignName = true;
    if (totalSlots === '' || totalSlots === undefined || totalSlots === null) newErrors.totalSlots = true;
    // Skip reward validation for Matching Point campaigns
    if (campaignType !== 'matching_point' && rewardIds.length === 0) newErrors.rewardIds = true;
    if (!startDate) {
      newErrors.startDate = true;
    } else if (startDate < new Date()) {
      // Allow past dates if editing an existing active campaign or just warn?
      // For now, retaining strict check but alert is annoying if re-editing.
      // Ideally check if it's a new campaign.
      // Removing alert for better UX, just highlight error if strictly invalid logic is needed.
      // newErrors.startDate = true;
    }
    if (!endDate) newErrors.endDate = true;
    if (!campaignMessage.trim()) newErrors.campaignMessage = true;
    if (audienceType.length === 0) newErrors.audienceType = true;
    if (audienceType.includes('badge_level') && (!badgeLevels || badgeLevels.length === 0)) newErrors.badgeLevels = true;
    if (audienceType.includes('wishlist_target') && (!wishlistItemIds || wishlistItemIds.length === 0)) newErrors.wishlistItemIds = true;

    setErrors(newErrors);

    if (Object.keys(newErrors).length === 0) {
      onNext();
    }
  };

  // Ensure displayed rewards are consistent with selected IDs
  // If formData.selectedRewards is missing items that are in rewardIds, try to find them in fetched data
  const displayedRewards = formData.selectedRewards || [];

  // If we have IDs but no objects (e.g. page reload), try to hydration from rewardsData
  useEffect(() => {
    if (rewardsData && formData.rewardIds.length > 0) {
      const currentDisplayIds = displayedRewards.map(r => r.id);
      const missingIds = formData.rewardIds.filter(id => !currentDisplayIds.includes(id));

      if (missingIds.length > 0) {
        const newRewards = rewardsData.data.filter(r => missingIds.includes(r.id)).map(r => ({
          id: r.id,
          title: r.title || r.reward?.title || 'Unknown Reward'
        }));

        if (newRewards.length > 0) {
          updateFormData({
            selectedRewards: [...displayedRewards, ...newRewards]
          });
        }
      }
    }
  }, [rewardsData, formData.rewardIds, displayedRewards, updateFormData]);


  const removeReward = (id: string) => {
    const newIds = formData.rewardIds.filter(rid => rid !== id);
    const newSelected = (formData.selectedRewards || []).filter(r => r.id !== id);
    updateFormData({ rewardIds: newIds, selectedRewards: newSelected });
  };

  const fieldInputClass = (hasError: boolean) =>
    `h-11 rounded-xl border bg-white text-sm text-gray-900 shadow-sm transition-colors placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-2 ${
      hasError
        ? 'border-red-400 focus-visible:border-red-400 focus-visible:ring-red-100'
        : 'border-gray-200 focus-visible:border-orange-400 focus-visible:ring-orange-100'
    }`;

  const dateCardClass = (hasError: boolean) =>
    `rounded-2xl border p-4 transition-colors ${
      hasError ? 'border-red-300 bg-red-50/40' : 'border-gray-200 bg-gray-50/50'
    }`;

  const dateInputClass = (hasError: boolean) =>
    `rounded-xl border bg-white px-3 transition-colors focus-within:ring-2 ${
      hasError
        ? 'border-red-300 focus-within:border-red-400 focus-within:ring-red-100'
        : 'border-gray-200 focus-within:border-orange-400 focus-within:ring-orange-100'
    }`;

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
      {/* Header */}
      <div className="border-b border-gray-100 bg-gradient-to-r from-orange-50/80 via-white to-rose-50/50 px-5 py-5 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-white shadow-sm">
              <Megaphone className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900 sm:text-xl">
                Step {stepNumber}: Set Campaign Details
              </h2>
              <p className="mt-1 max-w-xl text-sm text-gray-500">
                Add the core details for your campaign. You can customise the earn, redeem, and contact pages in the next steps.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-600">
            <QrCode className="h-3.5 w-3.5" />
            QR Code Campaign
          </span>
        </div>
      </div>

      <div className="space-y-8 p-5 sm:p-6">
        {/* Campaign basics */}
        <section className="space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-gray-900">Campaign basics</h3>
              <p className="text-xs text-gray-500">Name your campaign and set how many customers can claim it.</p>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="campaignName" className="text-sm font-semibold text-gray-800">
                Campaign name <span className="text-orange-500">*</span>
              </Label>
              <Input
                id="campaignName"
                placeholder="e.g., Summer Sale Campaign"
                value={formData.campaignName}
                onChange={(e) => updateFormData({ campaignName: e.target.value })}
                className={fieldInputClass(Boolean(errors.campaignName))}
              />
              <p className="text-xs text-gray-500">
                The name of your campaign, as it will be displayed to customers.
              </p>
              {errors.campaignName && (
                <p className="text-xs font-medium text-red-500">Campaign name is required.</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="totalSlots" className="text-sm font-semibold text-gray-800">
                Available slots <span className="text-orange-500">*</span>
              </Label>
              <Input
                id="totalSlots"
                type="number"
                placeholder="e.g., 100"
                value={formData.totalSlots}
                onChange={(e) => updateFormData({ totalSlots: e.target.value === '' ? '' : Number(e.target.value) })}
                className={fieldInputClass(Boolean(errors.totalSlots))}
              />
              <p className="text-xs text-gray-500">
                How many customers can claim this campaign.
              </p>
              {errors.totalSlots && (
                <p className="text-xs font-medium text-red-500">Available slots is required.</p>
              )}
            </div>
          </div>
        </section>

        {/* Rewards to Attach */}
        <section className="space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
              <Gift className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-gray-900">
                Rewards to attach <span className="text-orange-500">*</span>
              </h3>
              <p className="text-xs text-gray-500">
                Choose the rewards (points or stamps) customers can unlock in this campaign.
                {typeof maxRewardsPerCampaign === 'number' && (
                  <span className="ml-1 font-medium text-orange-700">
                    {maxRewardsPerCampaign === -1
                      ? 'Your plan allows unlimited rewards per campaign.'
                      : `Your plan (${planLabel}) allows up to ${maxRewardsPerCampaign} rewards per campaign.`}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className={`rounded-2xl border p-4 transition-colors ${
            errors.rewardIds ? 'border-red-300 bg-red-50/30' : 'border-gray-200 bg-gray-50/60'
          }`}>
            {displayedRewards.length > 0 ? (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {displayedRewards.map(reward => (
                    <div
                      key={reward.id}
                      className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-white py-1.5 pl-3 pr-1.5 text-sm font-medium text-gray-800 shadow-sm"
                    >
                      <Gift className="h-3.5 w-3.5 shrink-0 text-orange-500" />
                      <span className="max-w-[220px] truncate">{reward.title}</span>
                      <button
                        type="button"
                        onClick={() => removeReward(reward.id)}
                        className="rounded-full p-1 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600"
                        aria-label={`Remove ${reward.title}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsRewardModalOpen(true)}
                  className="rounded-xl border-orange-200 bg-white text-orange-600 hover:bg-orange-50"
                >
                  <Plus className="h-4 w-4" />
                  Add or remove rewards
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
                    <Gift className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-800">No rewards selected yet</p>
                    <p className="text-xs text-gray-500">Attach at least one reward for customers to unlock.</p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsRewardModalOpen(true)}
                  disabled={isLoadingRewards}
                  className="rounded-xl border-orange-200 bg-white text-orange-600 hover:bg-orange-50"
                >
                  <Plus className="h-4 w-4" />
                  {isLoadingRewards ? 'Loading rewards...' : 'Select rewards'}
                </Button>
              </div>
            )}
          </div>
          {errors.rewardIds && (
            <p className="text-xs font-medium text-red-500">Select at least one reward to continue.</p>
          )}
        </section>

        {/* Schedule */}
        <section className="space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
              <Calendar className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-gray-900">Campaign schedule</h3>
              <p className="text-xs text-gray-500">Choose when your campaign should start and expire.</p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className={dateCardClass(Boolean(errors.startDate))}>
              <div className="mb-3 flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <Clock className="h-4 w-4" />
                </div>
                <div>
                  <Label className="text-sm font-semibold text-gray-800">
                    Start date &amp; time <span className="text-orange-500">*</span>
                  </Label>
                  <p className="mt-0.5 text-xs text-gray-500">When the campaign becomes active.</p>
                </div>
              </div>
              <div className={dateInputClass(Boolean(errors.startDate))}>
                <DateTimePicker
                  date={formData.startDate}
                  placeholderText="Select start date & time"
                  setDate={(date) => updateFormData({ startDate: date || undefined })}
                  disabled={isStartDateDisabled}
                />
              </div>
              {errors.startDate && (
                <p className="mt-1.5 text-xs font-medium text-red-500">Start date is required.</p>
              )}
            </div>

            <div className={dateCardClass(Boolean(errors.endDate))}>
              <div className="mb-3 flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                  <Calendar className="h-4 w-4" />
                </div>
                <div>
                  <Label className="text-sm font-semibold text-gray-800">
                    End date &amp; time <span className="text-orange-500">*</span>
                  </Label>
                  <p className="mt-0.5 text-xs text-gray-500">When the campaign automatically deactivates.</p>
                </div>
              </div>
              <div className={dateInputClass(Boolean(errors.endDate))}>
                <DateTimePicker
                  date={formData.endDate}
                  placeholderText="Select end date & time"
                  setDate={(date) => {
                    if (date && entitlementExpiresAt && date > entitlementExpiresAt) {
                      toast.error(`Campaign end date cannot be after your ${planLabel} access expires`);
                      return;
                    }
                    updateFormData({ endDate: date || undefined });
                  }}
                />
              </div>
              {errors.endDate && (
                <p className="mt-1.5 text-xs font-medium text-red-500">End date is required.</p>
              )}
            </div>
          </div>
        </section>

        {/* Campaign Message */}
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
                <MessageSquareText className="h-4 w-4" />
              </span>
              <Label htmlFor="campaignMessage" className="text-sm font-bold text-gray-900">
                Campaign message / caption <span className="text-orange-500">*</span>
              </Label>
            </div>
            <span className="text-xs text-gray-400">{formData.campaignMessage.length} characters</span>
          </div>
          <Textarea
            id="campaignMessage"
            placeholder="What customers will see..."
            value={formData.campaignMessage}
            onChange={(e) => updateFormData({ campaignMessage: e.target.value })}
            className={`min-h-[120px] resize-y rounded-xl border bg-white px-3.5 py-3 text-sm text-gray-900 shadow-sm transition-colors placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-2 ${
              errors.campaignMessage
                ? 'border-red-400 focus-visible:border-red-400 focus-visible:ring-red-100'
                : 'border-gray-200 focus-visible:border-orange-400 focus-visible:ring-orange-100'
            }`}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-gray-500">A catchy message to attract customers.</p>
            {errors.campaignMessage && (
              <p className="text-xs font-medium text-red-500">Campaign message is required.</p>
            )}
          </div>
        </section>

        {/* Media */}
        <section className="space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
              <ImageIcon className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-gray-900">Campaign media</h3>
              <p className="text-xs text-gray-500">Add a banner and logo to make your campaign stand out (optional).</p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-gray-200 bg-gray-50/50 p-4 md:col-span-2">
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <Label className="text-sm font-semibold text-gray-800">Banner image</Label>
                  <p className="mt-0.5 text-xs text-gray-500">Recommended size: 1200 × 400px (3:1 aspect ratio).</p>
                </div>
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-400 border border-gray-200">
                  Optional
                </span>
              </div>
              <CloudinaryUpload
                value={imagePreviewUrl || undefined}
                onFileSelect={handleFileSelect}
                aspectRatio={3}
                className="h-44 w-full rounded-2xl"
                title="Upload campaign banner"
                description="PNG, JPG or WebP · 3:1 ratio"
              />
            </div>

            <div className="rounded-2xl border border-gray-200 bg-gray-50/50 p-4">
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <Label className="text-sm font-semibold text-gray-800">Logo</Label>
                  <p className="mt-0.5 text-xs text-gray-500">Square works best.</p>
                </div>
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-400 border border-gray-200">
                  Optional
                </span>
              </div>
              <CloudinaryUpload
                value={logoPreviewUrl || undefined}
                onFileSelect={handleLogoSelect}
                aspectRatio={1}
                className="mx-auto h-44 w-44 rounded-2xl"
                title="Upload logo"
                description="PNG, JPG or WebP"
              />
            </div>
          </div>
        </section>
      </div>

      {/* Footer */}
      <div className="flex flex-col-reverse gap-3 border-t border-gray-100 bg-gray-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="text-xs text-gray-500">
          Fields marked <span className="font-semibold text-orange-500">*</span> are required.
        </p>
        <div className="flex items-center justify-end gap-2">
          {onBack && (
            <Button
              type="button"
              variant="outline"
              onClick={onBack}
              className="h-10 rounded-xl border-gray-200 bg-white px-5"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
          )}
          <Button
            type="button"
            onClick={handleNextClick}
            className="h-10 rounded-xl bg-gradient-to-r from-orange-500 to-rose-500 px-6 font-semibold text-white shadow-sm hover:from-orange-600 hover:to-rose-600"
          >
            Next
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <SelectRewardModal
        isOpen={isRewardModalOpen}
        onClose={() => setIsRewardModalOpen(false)}
        onProceed={(ids, rewards) => {
          updateFormData({
            rewardIds: ids,
            selectedRewards: rewards.map(r => ({ id: r.id, title: r.title || r.reward?.title || 'Unknown Reward' }))
          });
        }}
        initialSelectedIds={formData.rewardIds}
      />
    </div>
  );
}
