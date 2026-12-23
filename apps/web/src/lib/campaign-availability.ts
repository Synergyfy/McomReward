import type { PublicCampaign } from '@/services/customer-campaigns/types';

type AvailabilityCampaign = Pick<
  PublicCampaign,
  'totalSlots' | 'remainingSlots' | 'quantity'
>;

export interface CampaignAvailability {
  available: number | null;
  isLimited: boolean;
  label: string;
}

/**
 * Availability configured on a campaign:
 * - Business campaigns store `total_slots` / `remaining_slots`.
 * - Legacy/admin campaign responses may expose `quantity`.
 */
export function getCampaignAvailability(
  campaign: AvailabilityCampaign,
): CampaignAvailability {
  const remaining =
    campaign.remainingSlots === null || campaign.remainingSlots === undefined
      ? undefined
      : Number(campaign.remainingSlots);
  const total =
    campaign.totalSlots === null || campaign.totalSlots === undefined
      ? undefined
      : Number(campaign.totalSlots);
  const quantity =
    campaign.quantity === null || campaign.quantity === undefined
      ? undefined
      : Number(campaign.quantity);

  const configured =
    remaining !== undefined && !Number.isNaN(remaining)
      ? remaining
      : total !== undefined && !Number.isNaN(total)
        ? total
        : quantity !== undefined && !Number.isNaN(quantity) && quantity > 0
          ? quantity
          : null;

  if (configured === null) {
    return { available: null, isLimited: false, label: 'Unlimited' };
  }

  const available = Math.max(0, configured);

  if (available === 0) {
    return { available, isLimited: true, label: 'Sold Out' };
  }

  return {
    available,
    isLimited: true,
    label: `${available.toLocaleString()} Spot${available === 1 ? '' : 's'}`,
  };
}
