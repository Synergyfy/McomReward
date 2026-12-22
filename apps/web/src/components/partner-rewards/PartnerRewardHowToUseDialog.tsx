'use client';

import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  BadgeCheck,
  Check,
  Copy,
  ExternalLink,
  Gift,
  ListChecks,
  ShoppingBag,
} from 'lucide-react';
import { toast } from 'sonner';
import { useGetPartnerRewardMallTargets } from '@/services/partner-rewards/hook';
import {
  PartnerMallTargets,
  PartnerReward,
  PartnerRewardGuideState,
  PartnerRewardHowToUse,
} from '@/services/partner-rewards/types';

const GUIDE_STATE_STYLES: Record<PartnerRewardGuideState, string> = {
  available: 'bg-green-100 text-green-700',
  processing: 'bg-blue-100 text-blue-700',
  reserved: 'bg-blue-100 text-blue-700',
  failed: 'bg-red-100 text-red-700',
  redeemed: 'bg-green-100 text-green-700',
  expired: 'bg-gray-100 text-gray-600',
  revoked: 'bg-red-100 text-red-700',
};

const getMallTargets = (reward: PartnerReward): PartnerMallTargets | null => {
  const targets = (reward.metadata as any)?.mallTargets as
    | PartnerMallTargets
    | undefined;
  if (!targets || !targets.discountValue || !targets.discountType) return null;
  return targets;
};

const formatPrice = (value?: number | null) => {
  if (value == null) return null;
  return `£${Number(value).toFixed(2)}`;
};

function resolveIcon(guide: PartnerRewardHowToUse) {
  if (guide.kindLabel.includes('Mall')) return ShoppingBag;
  if (
    guide.kindLabel.includes('membership') ||
    guide.kindLabel.includes('access pass') ||
    guide.kindLabel.includes('Central')
  ) {
    return BadgeCheck;
  }
  return Gift;
}

interface PartnerRewardHowToUseDialogProps {
  reward: PartnerReward | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function PartnerRewardHowToUseDialog({
  reward,
  open,
  onOpenChange,
}: PartnerRewardHowToUseDialogProps) {
  const [copied, setCopied] = useState(false);

  const guide = reward?.howToUse ?? null;
  const mallTargets = reward ? getMallTargets(reward) : null;
  const shouldLoadMallTargets =
    open && Boolean(reward?.id) && Boolean(mallTargets);

  const {
    data: targetDetails,
    isLoading: targetsLoading,
    isError: targetsError,
  } = useGetPartnerRewardMallTargets(
    shouldLoadMallTargets ? reward?.id ?? null : null,
  );

  useEffect(() => {
    setCopied(false);
  }, [reward?.id, open]);

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success('Reward code copied!', {
        className: 'rounded-2xl border-gray-200 bg-white text-gray-800',
      });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy the code. Please copy it manually.');
    }
  };

  if (!reward) return null;

  const Icon = guide ? resolveIcon(guide) : Gift;
  const specificTargets = Boolean(
    mallTargets &&
      (mallTargets.scope === 'SPECIFIC' ||
        targetDetails?.scope === 'SPECIFIC'),
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader className="space-y-3 pr-6 text-left">
          <div className="flex flex-wrap items-center gap-2">
            {guide && (
              <>
                <Badge
                  variant="outline"
                  className="gap-1 border-orange-200 bg-orange-50 text-orange-700"
                >
                  <Icon className="h-3.5 w-3.5" />
                  {guide.kindLabel}
                </Badge>
                <Badge className={GUIDE_STATE_STYLES[guide.state]}>
                  {guide.stateLabel}
                </Badge>
              </>
            )}
          </div>
          <div className="space-y-1">
            <DialogTitle className="text-xl font-bold tracking-tight text-gray-900">
              {guide?.headline ?? 'How to use this reward'}
            </DialogTitle>
            <DialogDescription className="text-sm font-medium text-gray-600">
              {reward.rewardTitle ?? 'Reward'}
              {reward.issuerClientId ? ` • From ${reward.issuerClientId}` : ''}
            </DialogDescription>
          </div>
        </DialogHeader>

        {!guide ? (
          <div className="space-y-3">
            {reward.rewardDescription && (
              <p className="text-sm text-gray-700">{reward.rewardDescription}</p>
            )}
            <p className="text-sm text-gray-600">
              Follow the reward instructions provided by {reward.issuerClientId}.
              If you need help, contact MCOM Rewards support.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <p className="text-sm leading-relaxed text-gray-700">
              {guide.body}
            </p>

            {reward.rewardDescription &&
              reward.rewardDescription.trim() !== guide.body.trim() && (
                <p className="rounded-lg bg-gray-50 px-3 py-2 text-xs leading-relaxed text-gray-600">
                  {reward.rewardDescription}
                </p>
              )}

            {guide.steps.length > 0 && (
              <div className="space-y-2.5">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Steps
                </h4>
                <ol className="space-y-2.5">
                  {guide.steps.map((step, index) => (
                    <li
                      key={`${index}-${step}`}
                      className="flex gap-2.5 text-sm leading-relaxed text-gray-700"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-orange-100 text-[11px] font-bold text-orange-700">
                        {index + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {guide.code && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">
                  {guide.codeLabel ?? 'Redemption code'}
                </p>
                <div className="mt-1.5 flex items-center justify-between gap-3">
                  <span className="break-all font-mono text-base font-bold tracking-wide text-gray-900">
                    {guide.code}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleCopyCode(guide.code!)}
                    className="shrink-0 border-amber-300 bg-white text-amber-800 hover:bg-amber-100"
                  >
                    {copied ? (
                      <>
                        <Check className="h-4 w-4 text-green-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        Copy
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}

            {shouldLoadMallTargets && (specificTargets || targetDetails?.business?.name) && (
              <div className="space-y-2.5">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  <ListChecks className="h-4 w-4" />
                  {specificTargets ? 'Selected items' : 'Storefront'}
                </h4>

                {targetDetails?.business?.name && (
                  <p className="text-sm text-gray-600">
                    {targetDetails.business.name}
                  </p>
                )}

                {specificTargets && targetsLoading && (
                  <p className="text-sm text-gray-500">
                    Loading selected items…
                  </p>
                )}

                {specificTargets && targetsError && !targetsLoading && (
                  <p className="text-sm text-gray-500">
                    Could not load the selected item names right now. The
                    discount will still be applied automatically at checkout.
                  </p>
                )}

                {specificTargets && !targetsLoading && !targetsError && (
                  <div className="space-y-2">
                    {targetDetails?.products.map((product) => {
                      const price = product.salePrice ?? product.price;
                      return (
                        <div
                          key={product.id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-gray-100 bg-gray-50 px-3 py-2"
                        >
                          <span className="text-sm font-medium text-gray-800">
                            {product.title}
                          </span>
                          {price != null && (
                            <span className="shrink-0 text-sm text-gray-500">
                              {formatPrice(price)}
                            </span>
                          )}
                        </div>
                      );
                    })}

                    {targetDetails?.services.map((service) => {
                      const price = service.fixedPrice ?? service.basePrice;
                      return (
                        <div
                          key={service.id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-gray-100 bg-gray-50 px-3 py-2"
                        >
                          <span className="text-sm font-medium text-gray-800">
                            {service.name}
                          </span>
                          {price != null && (
                            <span className="shrink-0 text-sm text-gray-500">
                              {service.fixedPrice == null ? 'from ' : ''}
                              {formatPrice(price)}
                            </span>
                          )}
                        </div>
                      );
                    })}

                    {(targetDetails?.products.length ?? 0) === 0 &&
                      (targetDetails?.services.length ?? 0) === 0 && (
                        <p className="text-sm text-gray-500">
                          The selected item names aren’t available right now,
                          but the discount will still be applied automatically
                          at checkout.
                        </p>
                      )}
                  </div>
                )}
              </div>
            )}

            {guide.note && (
              <p className="rounded-lg bg-gray-50 px-3 py-2 text-xs leading-relaxed text-gray-600">
                {guide.note}
              </p>
            )}

            {guide.links.length > 0 && (
              <div className="flex flex-col gap-2">
                {guide.links.map((link) => (
                  <a
                    key={`${link.label}-${link.url}`}
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-700"
                  >
                    <ExternalLink className="h-4 w-4" />
                    {link.label}
                  </a>
                ))}
              </div>
            )}
          </div>
        )}

        <DialogClose asChild>
          <Button type="button" variant="outline" className="w-full">
            Close
          </Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
