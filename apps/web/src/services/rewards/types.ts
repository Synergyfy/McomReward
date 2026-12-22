export interface CreateRewardRequest {
  title: string;
  max_points?: number;
  max_stamps_required?: number;
  value: number;
  description: string;
  image: string;
  gallery?: string[];
  quantity: number;
  reward_type: string;
  // reward_source: string;
  audience: string;
  expiry_datetime: string;
  status: string;
  sector_ids: string[];
  plan_ids: string[];
  plan_variant_ids?: string[];
  access_pass_ids?: string[];
  is_points_enabled: boolean;
  is_stamps_enabled: boolean;
  stamp_emoji?: string;
  image_source_type?: string;
  library_asset_id?: string;
  sector_id?: string;
  category_id?: string;
  sub_category_id?: string;
  emoji?: string;
  fulfilment?: {
    provider: 'NONE' | 'MALL' | 'CENTRAL';
    kind: string;
    [key: string]: any;
  };
}

export interface UpdateRewardRequest {
  title?: string;
  pointsRequired?: number;
  max_points?: number;
  max_stamps_required?: number;
  value?: number;
  description?: string;
  image?: string;
  gallery?: string[];
  quantity?: number;
  disabled?: boolean;
  type?: string;
  status?: string;
  expiry?: string;
  badgeLevel?: string[];
  is_points_enabled?: boolean;
  is_stamps_enabled?: boolean;
  stamp_emoji?: string;
  image_source_type?: string;
  library_asset_id?: string;
  sector_id?: string;
  category_id?: string;
  sub_category_id?: string;
  emoji?: string;
  audience?: string;
  sector_ids?: string[];
  plan_ids?: string[];
  plan_variant_ids?: string[];
  access_pass_ids?: string[];
  fulfilment?: {
    provider: 'NONE' | 'MALL' | 'CENTRAL';
    kind: string;
    [key: string]: any;
  };
}

export interface RewardResponse {
  id: string;
  title: string;
  pointRequired: number;
  maxPoints: number; // Corrected to match backend payload
  max_points?: number; // Kept as optional just in case
  max_stamps_required?: number;
  value: number;
  description: string;
  image: string;
  gallery?: string[];
  quantity: number;
  remainingQuantity: number;
  createdAt: string;
  updatedAt: string;
  disabled: boolean;
  rewardType: string;
  reward_type?: string;
  sectors?: { id: string; title: string; imageUrl?: string }[];
  plans?: { id: string; name: string }[];
  planVariants?: Array<{
    id: string;
    plan?: { id: string; name: string };
    tierLevel?: { id: string; name: string; sortOrder?: number };
  }>;
  plan_variant_ids?: string[];
  accessPasses?: Array<{ id: string; name: string; durationDays?: number }>;
  access_pass_ids?: string[];
  businessRewards?: { id: string; business?: { id: string; name: string } }[];
  type: string;
  status: string;
  expiry: string;
  expiryDatetime?: string; // Corrected to match backend payload
  badgeLevel: string | string[];
  is_points_enabled: boolean;
  is_stamps_enabled: boolean;
  stamp_emoji?: string;
  audience?: string;
  businessClaimedCount?: number;
  totalRedemptionsCount?: number;
  totalPointsRedeemed?: number;
  totalStampsRedeemed?: number;
  fulfilment_provider?: 'NONE' | 'MALL' | 'CENTRAL' | null;
  fulfilment_kind?: string | null;
  fulfilment_config?: Record<string, any> | null;
  fulfilment_template_id?: string | null;
  fulfilment_business_ref?: string | null;
  fulfilment_funding_source?: string | null;
}

export interface GetRewardsResponse {
  data: RewardResponse[];
  totalPages: number;
  currentPage: number;
  count: number;
}

export interface AddRewardToBusinessRequest {
  quantity: number;
}
