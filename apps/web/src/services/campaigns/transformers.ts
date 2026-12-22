import { CampaignResponse, PublicCampaignResponse } from './types';

type OptionalText = string | null | undefined;

const firstText = (...values: OptionalText[]): string =>
  values.find((value): value is string => typeof value === 'string' && value.length > 0) ?? '';

const firstNumber = (...values: Array<number | null | undefined>): number =>
  values.find((value): value is number => typeof value === 'number') ?? 0;

/**
 * The API's CamelCaseInterceptor returns camelCase keys, while older parts of
 * the web app still expect the legacy snake_case shape. Normalize both here so
 * claimable campaign previews work regardless of which casing is present.
 */
export function toCampaignPreview(campaign: PublicCampaignResponse): CampaignResponse {
  return {
    id: campaign.id,
    name: campaign.name,
    campaignType: firstText(campaign.campaignType, campaign.campaign_type),
    campaignMessage: firstText(campaign.campaignMessage, campaign.campaign_message),
    startDate: firstText(campaign.startDate, campaign.start_date),
    endDate: firstText(campaign.endDate, campaign.end_date),
    quantity: firstNumber(campaign.quantity),
    audienceType: firstText(campaign.audienceType, campaign.audience_type),
    bannerUrl: firstText(campaign.bannerUrl, campaign.banner_url),
    logoUrl: firstText(campaign.logoUrl, campaign.logo_url),
    ctaText: firstText(campaign.ctaText, campaign.cta_text),
    ctaBackgroundColor: firstText(campaign.ctaBackgroundColor, campaign.cta_background_color),
    ctaTextColor: firstText(campaign.ctaTextColor, campaign.cta_text_color),
    textColor: firstText(campaign.textColor, campaign.text_color),
    backgroundColor: firstText(campaign.backgroundColor, campaign.background_color),
    rewards: (campaign.rewards || []).map((reward) => ({
      ...reward,
      points_required: firstNumber(
        reward.points_required,
        reward.pointsRequired,
        reward.maxPoints,
      ),
      pointsRequired: firstNumber(
        reward.pointsRequired,
        reward.points_required,
        reward.maxPoints,
      ),
    })),
    uniqueCode: campaign.uniqueCode || null,
    business_reward_ids: [],
    signUpPoint: firstNumber(campaign.signUpPoint),
    rewardType: firstText(campaign.rewardType, campaign.reward_type),
    regularPointsThreshold: firstNumber(campaign.regularPointsThreshold),
    matchingPointsThreshold: firstNumber(campaign.matchingPointsThreshold),
    earnPointPageTitle: firstText(campaign.earnPointPageTitle),
    earnPointPageDescription: firstText(campaign.earnPointPageDescription),
    redeemRewardPageTitle: firstText(campaign.redeemRewardPageTitle),
    redeemRewardPageDescription: firstText(campaign.redeemRewardPageDescription),
    contactUsPageTitle: firstText(campaign.contactUsPageTitle),
    contactUsPageDescription: firstText(campaign.contactUsPageDescription),
    contactEmail: firstText(campaign.contactEmail),
    contactPhoneNumber: firstText(campaign.contactPhoneNumber),
    footerText: firstText(campaign.footerText),
    createdAt: firstText(campaign.createdAt),
    updatedAt: firstText(campaign.updatedAt),
    deletedAt: null,
    disabled: Boolean(campaign.disabled),
    totalPointsEarned: firstNumber(campaign.totalPointsEarned),
    totalPointsRedeemed: firstNumber(campaign.totalPointsRedeemed),
    totalMatchingPointsEarned: 0,
    matchingPointsDisabledByAdmin: false,
    rewardMode: campaign.rewardMode as CampaignResponse['rewardMode'],
  };
}
