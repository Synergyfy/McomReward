import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../api';
import { AddRewardToBusinessRequest, CreateRewardRequest, GetRewardsResponse, RewardResponse, UpdateRewardRequest } from './types';
import toast from 'react-hot-toast';
import { AxiosError } from 'axios';

const REWARDS_QUERY_KEY = 'rewards';
const BUSINESS_REWARDS_QUERY_KEY = 'business_rewards';

// Create Reward
const createReward = async (rewardData: CreateRewardRequest): Promise<RewardResponse> => {
  const { data } = await api.post<RewardResponse>('/rewards/admin/rewards', rewardData);
  return data;
};

export const useCreateReward = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createReward,
    onSuccess: () => {
      toast.success('Reward created successfully!');
      queryClient.invalidateQueries({ queryKey: [REWARDS_QUERY_KEY] });
    },
    onError: (error) => {
      console.error('Error creating reward:', error);
      const message = 'An unexpected error occurred.';
      toast.error(message);
    },
  });
};

// Get Rewards
interface GetRewardsOptions {
  is_stamps_enabled?: boolean;
  is_points_enabled?: boolean;
  reward_type?: string;
  status?: string;
  search?: string;
  sortBy?: string;
  min_points?: number;
  max_points?: number;
  min_stamps?: number;
  max_stamps?: number;
  audience?: string;
}

const getRewards = async (page: number, limit: number, options?: GetRewardsOptions): Promise<GetRewardsResponse> => {
  const { data } = await api.get<GetRewardsResponse>('/rewards/admin/rewards', {
    params: { page, limit, ...options },
  });
  return data;
};

export const useGetRewards = (page: number, limit: number, options?: GetRewardsOptions) => {
  return useQuery({
    queryKey: [REWARDS_QUERY_KEY, page, limit, options],
    queryFn: () => getRewards(page, limit, options),
  });
};

// Get Public Rewards
export const getPublicRewards = async (page: number, limit: number, options?: GetRewardsOptions): Promise<GetRewardsResponse> => {
  const { data } = await api.get<GetRewardsResponse>('/rewards/public', {
    params: { page, limit, ...options },
    _skipAuthRedirect: true,
  } as any);
  return data;
};

export const useGetPublicRewards = (page: number, limit: number, options?: GetRewardsOptions) => {
  return useQuery({
    queryKey: [REWARDS_QUERY_KEY, 'public', page, limit, options],
    queryFn: () => getPublicRewards(page, limit, options),
  });
};

export const getPublicRewardById = async (rewardId: string): Promise<RewardResponse> => {
  const { data } = await api.get<RewardResponse>(`/rewards/public/${rewardId}`, {
    _skipAuthRedirect: true,
  } as any);
  return data;
};

export const useGetPublicRewardById = (rewardId: string) => {
  return useQuery<RewardResponse, Error>({
    queryKey: [REWARDS_QUERY_KEY, 'public', rewardId],
    queryFn: () => getPublicRewardById(rewardId),
    enabled: !!rewardId,
  });
};


// Get aggregate reward stats (real counts across all rewards)
export interface RewardsStats {
  active: number;
  draft: number;
  archived: number;
  total: number;
  totalRedemptions: number;
}

const getRewardsStats = async (): Promise<RewardsStats> => {
  const { data } = await api.get<RewardsStats>('/rewards/admin/rewards/stats');
  return data;
};

export const useGetRewardsStats = () => {
  return useQuery({
    queryKey: [REWARDS_QUERY_KEY, 'stats'],
    queryFn: getRewardsStats,
    staleTime: 60_000,
  });
};

// Get Business Rewards
const getBusinessRewards = async (page: number, limit: number): Promise<GetRewardsResponse> => {
  const { data } = await api.get<GetRewardsResponse>('/rewards/business/rewards', {
    params: { page, limit },
  });
  return data;
};

export const useGetBusinessRewards = (page: number, limit: number) => {
  return useQuery({
    queryKey: [BUSINESS_REWARDS_QUERY_KEY, page, limit],
    queryFn: () => getBusinessRewards(page, limit),
  });
};

// Get All Business Rewards
const getAllBusinessRewards = async (): Promise<GetRewardsResponse> => {
  const { data } = await api.get<GetRewardsResponse>('/rewards/business/rewards', {
    params: { page: 1, limit: 1000 }, // Fetch up to 1000 rewards
  });
  return data;
};

export const useGetAllBusinessRewards = () => {
  return useQuery({
    queryKey: [BUSINESS_REWARDS_QUERY_KEY, 'all'],
    queryFn: getAllBusinessRewards,
  });
};

// Get Reward by ID
const getRewardById = async (rewardId: string): Promise<RewardResponse> => {
  const { data } = await api.get<RewardResponse>(`/rewards/admin/rewards/${rewardId}`);
  return data;
};

export const useGetRewardById = (rewardId: string) => {
  return useQuery<RewardResponse, Error>({
    queryKey: [REWARDS_QUERY_KEY, rewardId],
    queryFn: () => getRewardById(rewardId),
    enabled: !!rewardId, // Only fetch if rewardId is provided
  });
};

// Add Reward to Business
const addRewardToBusiness = async ({ rewardId, ...rest }: { rewardId: string } & AddRewardToBusinessRequest): Promise<RewardResponse> => {
  const { data } = await api.post<RewardResponse>(`/rewards/business/rewards/${rewardId}`, rest);
  return data;
};

export const useAddRewardToBusiness = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: addRewardToBusiness,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [BUSINESS_REWARDS_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: ['businessTierUsage'] });
      queryClient.invalidateQueries({ queryKey: ['generalAnalytics'] });
      queryClient.invalidateQueries({ queryKey: ['businessSetupStatus'] });
    },
  });
};

// Update Reward
const updateReward = async ({ rewardId, ...rest }: { rewardId: string } & UpdateRewardRequest): Promise<RewardResponse> => {
  const { data } = await api.put<RewardResponse>(`/rewards/admin/rewards/${rewardId}`, rest);
  return data;
};

export const useUpdateReward = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateReward,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [REWARDS_QUERY_KEY] });
    },
  });
};

// Delete Reward
const deleteReward = async (rewardId: string): Promise<void> => {
  await api.delete(`/rewards/admin/rewards/${rewardId}`);
};

export const useDeleteReward = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteReward,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [REWARDS_QUERY_KEY] });
    },
  });
};
