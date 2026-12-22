'use client';

import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select as ShadcnSelect, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { CloudinaryUpload } from '@/components/ui/cloudinary-upload';
import {
    ArrowLeft,
    ArrowRight,
    Gift,
    ImageIcon,
    Lock,
    Megaphone,
    MessageSquareText,
    QrCode,
    Sparkles,
    Tag,
    Users,
} from 'lucide-react';
import { useCampaignForm } from '@/context/CampaignFormContext';
import { useGetRewards } from '@/services/rewards/hook';

interface StepProps {
    onNext: () => void;
    onBack: () => void;
}

export default function StepSetCampaignDetails({ onNext, onBack }: StepProps) {
    const { formData, updateFormData } = useCampaignForm();
    const searchParams = useSearchParams();
    const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(formData.imageUrl || null);
    const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(formData.logoUrl || null);
    const [errors, setErrors] = useState<Record<string, boolean>>({});
    const newRewardId = searchParams.get('rewardId');

    const { data: rewardsData } = useGetRewards(1, 1000);
    const rewards = rewardsData?.data || [];

    useEffect(() => {
        if (newRewardId && rewards.length > 0 && !formData.rewardIds.includes(newRewardId)) {
            if (rewards.find(r => r.id === newRewardId)) {
                updateFormData({ rewardIds: [...formData.rewardIds, newRewardId] });
            }
        }
    }, [newRewardId, formData.rewardIds, updateFormData, rewards]);

    useEffect(() => {
        if (formData.imageUrl) {
            setImagePreviewUrl(formData.imageUrl);
        }
        if (formData.logoUrl) {
            setLogoPreviewUrl(formData.logoUrl);
        }
    }, [formData.imageUrl, formData.logoUrl]);

    const handleFileSelect = (_: File | null, previewUrl: string | null) => {
        setImagePreviewUrl(previewUrl);
        updateFormData({ imageUrl: previewUrl || '' });
    };

    const handleLogoSelect = (_: File | null, previewUrl: string | null) => {
        setLogoPreviewUrl(previewUrl);
        updateFormData({ logoUrl: previewUrl || '' });
    };

    const handleNextClick = () => {
        const newErrors: Record<string, boolean> = {};

        if (!formData.campaignName.trim()) newErrors.campaignName = true;
        if (!formData.campaignMessage.trim()) newErrors.campaignMessage = true;
        if (!formData.ctaButtonText?.trim()) newErrors.ctaButtonText = true;
        if (!formData.audienceType || formData.audienceType.length === 0) newErrors.audienceType = true;
        if (
            formData.audienceType?.includes('badge_level') &&
            (!formData.badgeLevels || formData.badgeLevels.length === 0)
        ) {
            newErrors.badgeLevels = true;
        }

        setErrors(newErrors);
        if (Object.keys(newErrors).length === 0) {
            onNext();
        }
    };

    const fieldInputClass = (hasError: boolean) =>
        `h-11 rounded-xl border bg-white text-sm text-gray-900 shadow-sm transition-colors placeholder:text-gray-400 focus-visible:outline-none focus-visible:ring-2 ${
            hasError
                ? 'border-red-400 focus-visible:border-red-400 focus-visible:ring-red-100'
                : 'border-gray-200 focus-visible:border-orange-400 focus-visible:ring-orange-100'
        }`;

    const colorField = (
        id: string,
        label: string,
        description: string,
        value: string,
        fallback: string,
        onChange: (value: string) => void,
    ) => (
        <div className="rounded-2xl border border-gray-200 bg-gray-50/50 p-4">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <Label htmlFor={id} className="text-sm font-semibold text-gray-800">
                        {label}
                    </Label>
                    <p className="mt-0.5 text-xs text-gray-500">{description}</p>
                </div>
                <span className="rounded-full border border-gray-200 bg-white px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-gray-500">
                    {value || fallback}
                </span>
            </div>
            <Input
                id={id}
                type="color"
                value={value || fallback}
                onChange={(e) => onChange(e.target.value)}
                className="mt-3 h-10 w-full cursor-pointer rounded-xl border border-gray-200 bg-white p-1 shadow-sm"
            />
        </div>
    );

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
                                Step 2: Set Campaign Details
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
                            <p className="text-xs text-gray-500">Name your campaign and confirm its type.</p>
                        </div>
                    </div>

                    <div className="grid gap-5 md:grid-cols-3">
                        <div className="space-y-1.5 md:col-span-2">
                            <Label htmlFor="campaignName" className="text-sm font-semibold text-gray-800">
                                Campaign name <span className="text-orange-500">*</span>
                            </Label>
                            <Input
                                id="campaign-name-input"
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
                            <Label className="text-sm font-semibold text-gray-800">Campaign type</Label>
                            <div className="flex h-11 items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-3.5 text-sm font-medium text-gray-700">
                                <QrCode className="h-4 w-4 text-orange-500" />
                                QR Code Campaign
                            </div>
                            <p className="text-xs text-gray-500">All campaigns use QR codes.</p>
                        </div>
                    </div>
                </section>

                {/* Rewards & availability */}
                <section className="space-y-3">
                    <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
                            <Gift className="h-4 w-4" />
                        </span>
                        <div>
                            <h3 className="text-sm font-bold text-gray-900">Rewards &amp; availability</h3>
                            <p className="text-xs text-gray-500">
                                Rewards and claim limits are configured by the business owner.
                            </p>
                        </div>
                    </div>

                    <div className="grid gap-5 md:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="rewardToAttach" className="text-sm font-semibold text-gray-800">
                                Rewards to attach
                                <span className="ml-2 rounded-full border border-gray-200 bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                                    Optional
                                </span>
                            </Label>
                            <div className="flex h-11 items-center justify-between rounded-xl border border-gray-200 bg-gray-100 px-3.5 text-sm text-gray-500">
                                <span>Locked — managed by business owners</span>
                                <Lock className="h-4 w-4 shrink-0 text-gray-400" />
                            </div>
                            <p className="text-xs text-gray-500">
                                Business owners attach their own rewards when they use this template.
                            </p>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="rewardsAvailable" className="text-sm font-semibold text-gray-800">
                                Number of rewards available
                            </Label>
                            <div className="relative">
                                <Input
                                    id="rewardsAvailable"
                                    type="number"
                                    placeholder="0"
                                    value={formData.rewardsAvailable}
                                    onChange={(e) =>
                                        updateFormData({ rewardsAvailable: e.target.value === '' ? '' : Number(e.target.value) })
                                    }
                                    disabled
                                    className="h-11 cursor-not-allowed rounded-xl border-gray-200 bg-gray-100 pr-10 text-sm text-gray-500 opacity-100 shadow-sm"
                                />
                                <Lock className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                            </div>
                            <p className="text-xs text-gray-500">
                                Availability is managed by the business owner.
                            </p>
                        </div>
                    </div>
                </section>

                {/* Audience */}
                <section className="space-y-3">
                    <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
                            <Users className="h-4 w-4" />
                        </span>
                        <div>
                            <h3 className="text-sm font-bold text-gray-900">
                                Audience <span className="text-orange-500">*</span>
                            </h3>
                            <p className="text-xs text-gray-500">Choose who can participate in this campaign.</p>
                        </div>
                    </div>

                    <div className={`grid gap-3 sm:grid-cols-2 ${errors.audienceType ? 'rounded-2xl border border-red-300 bg-red-50/30 p-3' : ''}`}>
                        <div
                            className={`flex items-start gap-3 rounded-2xl border p-4 transition-colors ${
                                formData.audienceType.includes('members')
                                    ? 'border-orange-200 bg-orange-50/50'
                                    : 'border-gray-200 bg-gray-50/50 hover:border-gray-300'
                            }`}
                        >
                            <Checkbox
                                id="members"
                                checked={formData.audienceType.includes('members')}
                                onCheckedChange={(checked) => {
                                    const newAudienceType = checked
                                        ? [...formData.audienceType, 'members']
                                        : formData.audienceType.filter(t => t !== 'members');
                                    updateFormData({ audienceType: newAudienceType });
                                }}
                                className="mt-0.5"
                            />
                            <div>
                                <Label htmlFor="members" className="cursor-pointer text-sm font-semibold text-gray-800">
                                    Members
                                </Label>
                                <p className="mt-0.5 text-xs text-gray-500">
                                    Available to all loyalty members.
                                </p>
                            </div>
                        </div>

                        <div
                            className={`rounded-2xl border p-4 transition-colors ${
                                formData.audienceType.includes('badge_level')
                                    ? 'border-orange-200 bg-orange-50/50'
                                    : 'border-gray-200 bg-gray-50/50 hover:border-gray-300'
                            }`}
                        >
                            <div className="flex items-start gap-3">
                                <Checkbox
                                    id="badge_level"
                                    checked={formData.audienceType.includes('badge_level')}
                                    onCheckedChange={(checked) => {
                                        const newAudienceType = checked
                                            ? [...formData.audienceType, 'badge_level']
                                            : formData.audienceType.filter(t => t !== 'badge_level');
                                        updateFormData({ audienceType: newAudienceType });
                                    }}
                                    className="mt-0.5"
                                />
                                <div>
                                    <Label htmlFor="badge_level" className="cursor-pointer text-sm font-semibold text-gray-800">
                                        Badge level
                                    </Label>
                                    <p className="mt-0.5 text-xs text-gray-500">
                                        Target customers with a specific badge.
                                    </p>
                                </div>
                            </div>

                            {formData.audienceType.includes('badge_level') && (
                                <div className="mt-3 pl-7">
                                    <ShadcnSelect
                                        value={formData.badgeLevels?.join(', ')}
                                        onValueChange={(value) => updateFormData({ badgeLevels: value ? [value] : [] })}
                                    >
                                        <SelectTrigger
                                            className={`h-11 rounded-xl bg-white ${
                                                errors.badgeLevels
                                                    ? 'border-red-400 focus:ring-red-100'
                                                    : 'border-gray-200 focus:ring-orange-100'
                                            }`}
                                        >
                                            <SelectValue placeholder="Select a badge level" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {['BRONZE', 'SILVER', 'GOLD', 'PLATINUM'].map(level => (
                                                <SelectItem key={level} value={level}>{level}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </ShadcnSelect>
                                    {errors.badgeLevels && (
                                        <p className="mt-1.5 text-xs font-medium text-red-500">
                                            Select a badge level.
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                    {errors.audienceType && (
                        <p className="text-xs font-medium text-red-500">Select at least one audience type.</p>
                    )}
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
                            <p className="text-xs text-gray-500">
                                Add a banner and logo to make your campaign stand out (optional).
                            </p>
                        </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-3">
                        <div className="rounded-2xl border border-gray-200 bg-gray-50/50 p-4 md:col-span-2">
                            <div className="mb-3 flex items-start justify-between gap-2">
                                <div>
                                    <Label className="text-sm font-semibold text-gray-800">Banner image</Label>
                                    <p className="mt-0.5 text-xs text-gray-500">
                                        Recommended size: 1200 × 400px (3:1 aspect ratio).
                                    </p>
                                </div>
                                <span className="rounded-full border border-gray-200 bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-400">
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
                                <span className="rounded-full border border-gray-200 bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-400">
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

                {/* Call to action & styling */}
                <section className="space-y-4">
                    <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
                            <Tag className="h-4 w-4" />
                        </span>
                        <div>
                            <h3 className="text-sm font-bold text-gray-900">Call to action &amp; styling</h3>
                            <p className="text-xs text-gray-500">
                                Choose the button label and colours shown on the campaign.
                            </p>
                        </div>
                    </div>

                    <div className="space-y-1.5 md:max-w-sm">
                        <Label htmlFor="ctaButtonText" className="text-sm font-semibold text-gray-800">
                            CTA button <span className="text-orange-500">*</span>
                        </Label>
                        <ShadcnSelect
                            value={formData.ctaButtonText}
                            onValueChange={(value: 'Claim Reward' | 'Join Now' | 'Refer & Earn') =>
                                updateFormData({ ctaButtonText: value })
                            }
                        >
                            <SelectTrigger
                                className={`h-11 rounded-xl bg-white shadow-sm ${
                                    errors.ctaButtonText
                                        ? 'border-red-400 focus:ring-red-100'
                                        : 'border-gray-200 focus:ring-orange-100'
                                }`}
                            >
                                <SelectValue placeholder="Select CTA text" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="Claim Reward">Claim Reward</SelectItem>
                                <SelectItem value="Join Now">Join Now</SelectItem>
                                <SelectItem value="Refer & Earn">Refer &amp; Earn</SelectItem>
                            </SelectContent>
                        </ShadcnSelect>
                        <p className="text-xs text-gray-500">The call-to-action text for the button.</p>
                        {errors.ctaButtonText && (
                            <p className="text-xs font-medium text-red-500">CTA button text is required.</p>
                        )}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        {colorField(
                            'bgColor',
                            'Card background',
                            'Background colour of the campaign card.',
                            formData.bgColor || '',
                            '#ffffff',
                            (value) => updateFormData({ bgColor: value }),
                        )}
                        {colorField(
                            'bgColorTextColor',
                            'Card text colour',
                            'Text colour on the campaign card.',
                            formData.bgColorTextColor || '',
                            '#111827',
                            (value) => updateFormData({ bgColorTextColor: value }),
                        )}
                        {colorField(
                            'ctaBgColor',
                            'Button background',
                            'Background colour of the CTA button.',
                            formData.ctaBgColor || '',
                            '#f97316',
                            (value) => updateFormData({ ctaBgColor: value }),
                        )}
                        {colorField(
                            'ctaTextColor',
                            'Button text colour',
                            'Text colour on the CTA button.',
                            formData.ctaTextColor || '',
                            '#ffffff',
                            (value) => updateFormData({ ctaTextColor: value }),
                        )}
                    </div>
                </section>
            </div>

            {/* Footer */}
            <div className="flex flex-col-reverse gap-3 border-t border-gray-100 bg-gray-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <p className="text-xs text-gray-500">
                    Fields marked <span className="font-semibold text-orange-500">*</span> are required.
                </p>
                <div className="flex items-center justify-end gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onBack}
                        className="h-10 rounded-xl border-gray-200 bg-white px-5"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        Back
                    </Button>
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
        </div>
    );
}
