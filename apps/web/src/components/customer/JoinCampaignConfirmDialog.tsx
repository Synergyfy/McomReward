'use client';

import React from 'react';
import DOMPurify from 'dompurify';
import {
  CalendarDays,
  ChevronDown,
  Coins,
  Gift,
  Loader2,
  ShieldCheck,
  Sparkles,
  Tag,
  UserCheck,
  X,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { PublicCampaign } from '@/services/customer-campaigns/types';
import { getCampaignAvailability } from '@/lib/campaign-availability';

interface JoinCampaignConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  campaign: PublicCampaign;
  isJoining: boolean;
  onConfirm: () => void;
}

const formatDate = (value?: string | null) => {
  if (!value) return 'TBD';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'TBD';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const formatAudience = (value?: string | null) => {
  if (!value) return 'Everyone';
  return value
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const RichText = ({
  text,
  className = '',
}: {
  text?: string | null;
  className?: string;
}) => {
  if (!text) return null;

  if (/<[a-z][\s\S]*>/i.test(text)) {
    return (
      <div
        className={`prose prose-xs max-w-none text-xs leading-5 text-gray-600 [&_p]:my-1 ${className}`}
        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(text) }}
      />
    );
  }

  return <p className={`text-xs leading-5 text-gray-600 ${className}`}>{text}</p>;
};

export function JoinCampaignConfirmDialog({
  open,
  onOpenChange,
  campaign,
  isJoining,
  onConfirm,
}: JoinCampaignConfirmDialogProps) {
  const rewardsCount =
    (campaign.businessRewards?.length ?? 0) + (campaign.rewards?.length ?? 0);
  const signUpPoint = Number(campaign.signUpPoint ?? 0);
  const availability = getCampaignAvailability(campaign);
  const participantCount = Number(campaign.participantCount ?? 0);
  const howToEarn = (campaign.howToEarn ?? []).filter(Boolean).slice(0, 3);
  const terms = (campaign.termsAndConditions ?? []).filter(Boolean);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && isJoining) return;
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="fixed bottom-0 left-0 right-auto top-auto z-[1000] flex max-h-[92dvh] w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-t-3xl border-0 bg-white p-0 shadow-2xl sm:bottom-auto sm:left-1/2 sm:right-auto sm:top-1/2 sm:w-[calc(100%-2rem)] sm:max-w-xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:border"
      >
        {/* Header */}
        <div className="shrink-0 border-b border-gray-100 bg-gradient-to-r from-orange-50 via-white to-amber-50 px-4 py-4 sm:px-6 sm:py-5">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-orange-100 text-orange-600 ring-1 ring-orange-200 sm:h-12 sm:w-12">
              {campaign.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={campaign.logoUrl}
                  alt={`${campaign.name} logo`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Gift className="h-5 w-5 sm:h-6 sm:w-6" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-orange-600">
                Confirm join
              </p>
              <DialogTitle className="line-clamp-2 text-base font-extrabold leading-tight text-gray-900 sm:text-xl">
                {campaign.name}
              </DialogTitle>
              <DialogDescription className="mt-1 line-clamp-2 text-xs text-gray-500 sm:text-sm">
                Review how this campaign works before joining.
              </DialogDescription>
            </div>

            <button
              type="button"
              onClick={() => handleOpenChange(false)}
              disabled={isJoining}
              aria-label="Close join campaign dialog"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-white/80 hover:text-gray-800 disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable content */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:space-y-4 sm:px-6 sm:py-5">
          {(campaign.campaignMessage || campaign.tagline) && (
            <div className="rounded-xl bg-gray-50 p-3">
              <RichText
                text={campaign.campaignMessage || campaign.tagline}
                className="line-clamp-3 [&_*]:line-clamp-3"
              />
            </div>
          )}

          {/* Key facts */}
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            <div className="rounded-xl border border-gray-100 bg-white p-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-3">
              <div className="mb-1 flex items-center gap-1.5 text-gray-400">
                <CalendarDays className="h-3.5 w-3.5" />
                <span className="text-[10px] font-bold uppercase tracking-wider">Campaign dates</span>
              </div>
              <p className="text-[11px] font-semibold leading-snug text-gray-800 sm:text-xs">
                {formatDate(campaign.startDate)} – {formatDate(campaign.endDate)}
              </p>
            </div>

            <div className="rounded-xl border border-gray-100 bg-white p-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-3">
              <div className="mb-1 flex items-center gap-1.5 text-gray-400">
                <Tag className="h-3.5 w-3.5" />
                <span className="text-[10px] font-bold uppercase tracking-wider">Audience</span>
              </div>
              <p className="truncate text-[11px] font-semibold leading-snug text-gray-800 sm:text-xs">
                {formatAudience(campaign.audienceType)}
              </p>
            </div>

            <div className="rounded-xl border border-orange-100 bg-orange-50/50 p-2.5 sm:p-3">
              <div className="mb-1 flex items-center gap-1.5 text-orange-500">
                <UserCheck className="h-3.5 w-3.5" />
                <span className="text-[10px] font-bold uppercase tracking-wider">Participants</span>
              </div>
              <p className="text-xs font-bold leading-snug text-gray-900 sm:text-sm">
                {participantCount.toLocaleString()}
              </p>
            </div>

            <div className="rounded-xl border border-green-100 bg-green-50/50 p-2.5 sm:p-3">
              <div className="mb-1 flex items-center gap-1.5 text-green-600">
                <Gift className="h-3.5 w-3.5" />
                <span className="text-[10px] font-bold uppercase tracking-wider">Availability</span>
              </div>
              <p className="text-[11px] font-semibold leading-snug text-gray-900 sm:text-xs">
                {availability.label}
              </p>
            </div>
          </div>

          {/* Earn & redeem */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
            <section className="rounded-xl border border-green-100 bg-green-50/60 p-3">
              <div className="mb-1.5 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-green-100 text-green-600">
                  <Coins className="h-3.5 w-3.5" />
                </span>
                <h3 className="text-xs font-bold text-gray-900 sm:text-sm">How you earn</h3>
              </div>

              {signUpPoint > 0 && (
                <Badge className="mb-1.5 border-none bg-green-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-green-600">
                  <Sparkles className="mr-1 h-3 w-3" />+{signUpPoint.toLocaleString()} bonus points on join
                </Badge>
              )}

              {campaign.earnPointPageDescription ? (
                <RichText
                  text={campaign.earnPointPageDescription}
                  className="line-clamp-4"
                />
              ) : howToEarn.length > 0 ? (
                <ul className="space-y-1 text-xs leading-5 text-gray-600">
                  {howToEarn.map((step, index) => (
                    <li key={index} className="flex items-start gap-1.5">
                      <span className="mt-[3px] flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-green-600/10 text-[9px] font-bold text-green-700">
                        {index + 1}
                      </span>
                      <span className="line-clamp-2">{step}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs leading-5 text-gray-600">
                  Earn points by making eligible purchases or completing actions with the business. Present your member code at checkout or follow the campaign&apos;s earn instructions.
                </p>
              )}
            </section>

            <section className="rounded-xl border border-blue-100 bg-blue-50/60 p-3">
              <div className="mb-1.5 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                  <Gift className="h-3.5 w-3.5" />
                </span>
                <h3 className="text-xs font-bold text-gray-900 sm:text-sm">How you redeem</h3>
              </div>

              {rewardsCount > 0 && (
                <Badge className="mb-1.5 border-none bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-blue-600">
                  {rewardsCount} reward{rewardsCount === 1 ? '' : 's'} available
                </Badge>
              )}

              {campaign.redeemRewardPageDescription ? (
                <RichText
                  text={campaign.redeemRewardPageDescription}
                  className="line-clamp-4"
                />
              ) : (
                <p className="text-xs leading-5 text-gray-600">
                  {rewardsCount > 0
                    ? 'Once you have enough points, open the campaign rewards and redeem the reward you want from your wallet or by visiting the business.'
                    : 'Rewards for this campaign will appear here soon. Keep earning points so you are ready to redeem when they go live.'}
                </p>
              )}
            </section>
          </div>

          {terms.length > 0 && (
            <details className="group rounded-xl border border-gray-200 bg-white">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-xs font-semibold text-gray-700">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-gray-400" />
                  Terms &amp; conditions
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-gray-400 transition-transform group-open:rotate-180" />
              </summary>
              <ul className="max-h-28 list-disc space-y-1 overflow-y-auto border-t border-gray-100 px-3 py-2 pl-7 text-[11px] leading-5 text-gray-600">
                {terms.map((term, index) => (
                  <li key={index}>{term}</li>
                ))}
              </ul>
            </details>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 border-t border-gray-100 bg-white px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 sm:px-6 sm:py-4">
          <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end sm:gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={isJoining}
              className="h-11 w-full rounded-xl border-gray-200 font-semibold text-gray-700 sm:h-10 sm:w-auto sm:px-5"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={onConfirm}
              disabled={isJoining}
              className="h-11 w-full rounded-xl bg-orange-600 font-semibold text-white shadow-sm hover:bg-orange-700 sm:h-10 sm:w-auto sm:px-6"
            >
              {isJoining ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Joining…
                </>
              ) : (
                'Join Campaign'
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
