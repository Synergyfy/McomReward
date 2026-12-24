import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { InternalAxiosRequestConfig } from 'axios';
import api from '../api';
import {
  JoinCampaignResponse,
  PaginatedPublicCampaigns,
  PublicCampaign,
  ParticipantBalance,
  ClaimCodePayload,
  ClaimCodeResponse,
  UpdateCustomerNumberResponse,
  RedeemRewardPayload,
  RedeemRewardSelfPayload,
  RedeemRewardResponse,
  ScanParticipantPayload,
  ScanParticipantResponse,
  GenerateCodePayload,
  GenerateCodeResponse,
  DualScanPayload,
  DualScanResponse,
  SignUpPayload,
  SignUpResponse,
  IsJoinedResponse,
  UniqueCodeResponse,
  ParticipantGlobalBalanceResponse,
  ParticipantProfileResponse,
  ParticipantHistoryResponse,
  MyCampaignsResponse
} from './types';

const PUBLIC_CAMPAIGNS_QUERY_KEY = 'publicCampaigns';
const PARTICIPANT_BALANCE_QUERY_KEY = 'participantBalance';
const UNIQUE_CODE_QUERY_KEY = 'uniqueCode';

// Get Public Campaigns
const getPublicCampaigns = async (
  page: number,
  limit: number,
  sectorId?: string,
  categoryId?: string,
  subCategoryId?: string,
  search?: string,
  sort?: string
): Promise<PaginatedPublicCampaigns> => {
  const params: any = { page, limit };
  if (sectorId) params.sectorId = sectorId;
  if (categoryId) params.categoryId = categoryId;
  if (subCategoryId) params.subCategoryId = subCategoryId;
  if (search) params.search = search;
  if (sort) params.sort = sort;

  const { data } = await api.get<PaginatedPublicCampaigns>('/campaigns/all/public', {
    params,
    _skipAuthRedirect: true
  } as InternalAxiosRequestConfig);
  return data;
};

export const useGetPublicCampaigns = (
  page: number,
  limit: number,
  sectorId?: string,
  categoryId?: string,
  subCategoryId?: string,
  search?: string,
  sort?: string
) => {
  return useQuery({
    queryKey: [PUBLIC_CAMPAIGNS_QUERY_KEY, page, limit, sectorId, categoryId, subCategoryId, search, sort],
    queryFn: () => getPublicCampaigns(page, limit, sectorId, categoryId, subCategoryId, search, sort),
    placeholderData: (previousData) => previousData,
  });
};

// Get Public Campaign Details
const getPublicCampaignDetails = async (campaignId: string): Promise<PublicCampaign> => {
  const { data } = await api.get<PublicCampaign>(`/campaigns/public/business-campaign/${campaignId}`, {
    _skipAuthRedirect: true
  } as InternalAxiosRequestConfig);
  return data;
};

export const useGetPublicCampaignDetails = (campaignId: string) => {
  return useQuery({
    queryKey: [PUBLIC_CAMPAIGNS_QUERY_KEY, campaignId],
    queryFn: () => getPublicCampaignDetails(campaignId),
    enabled: !!campaignId, // Only run query if campaignId is available
  });
};

// Join Campaign
const joinCampaign = async (campaignId: string): Promise<JoinCampaignResponse> => {
  const { data } = await api.post<JoinCampaignResponse>('/participant/join-campaign', { campaignId });
  return data;
};

export const useJoinCampaign = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: joinCampaign,
    onSuccess: (data, campaignId) => {
      // Immediately reflect membership and the new participant count in the UI
      queryClient.setQueryData(['isJoined', campaignId], { isJoined: true });
      queryClient.setQueryData<PublicCampaign | undefined>(
        [PUBLIC_CAMPAIGNS_QUERY_KEY, campaignId],
        (previous) => {
          if (!previous) return previous;
          const participantCount =
            typeof data?.participantCount === 'number'
              ? data.participantCount
              : (previous.participantCount ?? 0) + 1;
          return { ...previous, participantCount };
        },
      );
      // Invalidate the specific campaign to refetch its data, which might have changed (e.g., user joined, participant count)
      queryClient.invalidateQueries({ queryKey: [PUBLIC_CAMPAIGNS_QUERY_KEY, campaignId] });
      // Also invalidate the join status check
      queryClient.invalidateQueries({ queryKey: ['isJoined', campaignId] });
      // Refresh related participant views
      queryClient.invalidateQueries({ queryKey: ['myCampaigns'] });
      queryClient.invalidateQueries({ queryKey: ['participantGlobalBalance'] });
      queryClient.invalidateQueries({ queryKey: [PARTICIPANT_BALANCE_QUERY_KEY, campaignId] });
    },
  });
};

// Check Join Status
const checkCampaignJoinStatus = async (campaignId: string): Promise<IsJoinedResponse> => {
  const { data } = await api.get<IsJoinedResponse>('/participant-campaign-balance/is-joined', {
    params: { campaignId },
    _skipAuthRedirect: true
  } as InternalAxiosRequestConfig);
  return data;
};

export const useCheckCampaignJoinStatus = (campaignId: string) => {
  return useQuery({
    queryKey: ['isJoined', campaignId],
    queryFn: () => checkCampaignJoinStatus(campaignId),
    enabled: !!campaignId,
    retry: false,
  });
};

// Sign Up
const signUp = async (payload: SignUpPayload): Promise<SignUpResponse> => {
  const { data } = await api.post<SignUpResponse>('/participant/signup', payload);
  return data;
};

export const useSignUp = () => {
  return useMutation({
    mutationFn: signUp,
  });
};

// Get Unique Code
const getUniqueCode = async (): Promise<UniqueCodeResponse> => {
  const { data } = await api.get<UniqueCodeResponse>('/auth/unique-code', {
    _skipAuthRedirect: true
  } as InternalAxiosRequestConfig);
  return data;
};

export const useGetUniqueCode = () => {
  return useQuery({
    queryKey: [UNIQUE_CODE_QUERY_KEY],
    queryFn: getUniqueCode,
  });
};

// Get Participant Balance
const getParticipantBalance = async (campaignId: string): Promise<ParticipantBalance> => {
  const { data } = await api.get<ParticipantBalance>(`/participant-campaign-balance/my-balance/${campaignId}`, {
    _skipAuthRedirect: true
  } as InternalAxiosRequestConfig);
  return data;
};

export const useGetParticipantBalance = (campaignId: string) => {
  return useQuery({
    queryKey: [PARTICIPANT_BALANCE_QUERY_KEY, campaignId],
    queryFn: () => getParticipantBalance(campaignId),
    enabled: !!campaignId,
  });
};

// Claim Code
const claimCode = async (payload: ClaimCodePayload): Promise<ClaimCodeResponse> => {
  const { data } = await api.post<ClaimCodeResponse>('/participant-campaign-balance/claim-code', payload);
  return data;
};

export const useClaimCode = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: claimCode,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [PARTICIPANT_BALANCE_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: ['participantGlobalBalance'] });
      queryClient.invalidateQueries({ queryKey: ['participantHistory'] });
      queryClient.invalidateQueries({ queryKey: ['participantGlobalHistory'] });
      queryClient.invalidateQueries({ queryKey: ['myCampaigns'] });
      queryClient.invalidateQueries({ queryKey: ['isJoined'] });
      queryClient.invalidateQueries({ queryKey: [PUBLIC_CAMPAIGNS_QUERY_KEY] });
    },
  });
};

// Update the participant's customer number (UK phone number)
const updateCustomerNumber = async (
  phoneNumber: string,
): Promise<UpdateCustomerNumberResponse> => {
  const { data } = await api.patch<UpdateCustomerNumberResponse>(
    '/participant/me/customer-number',
    { phoneNumber },
  );
  return data;
};

export const useUpdateCustomerNumber = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateCustomerNumber,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['participantProfile'] });
      queryClient.setQueryData<ParticipantProfileResponse | undefined>(
        ['participantProfile'],
        (previous) =>
          previous
            ? { ...previous, phoneNumber: data.customerNumber }
            : previous,
      );
    },
  });
};

// Redeem Reward
const redeemReward = async (payload: RedeemRewardPayload): Promise<RedeemRewardResponse> => {
  const { data } = await api.post<RedeemRewardResponse>('/participant-campaign-balance/redeem-reward', payload);
  return data;
};

export const useRedeemReward = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: redeemReward,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [PARTICIPANT_BALANCE_QUERY_KEY] });
    },
  });
};

// Redeem Reward (Self) - Participant redeems a reward for themselves
const redeemRewardSelf = async (payload: RedeemRewardSelfPayload): Promise<RedeemRewardResponse> => {
  const { data } = await api.post<RedeemRewardResponse>('/participant-campaign-balance/redeem-self', payload);
  return data;
};

export const useRedeemRewardSelf = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: redeemRewardSelf,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [PARTICIPANT_BALANCE_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: ['participantGlobalBalance'] });
      queryClient.invalidateQueries({ queryKey: ['participantHistory'] });
      queryClient.invalidateQueries({ queryKey: ['participantGlobalHistory'] });
      queryClient.invalidateQueries({ queryKey: ['myCampaigns'] });
      queryClient.invalidateQueries({ queryKey: [PUBLIC_CAMPAIGNS_QUERY_KEY] });
    },
  });
};

// --- Staff Hooks ---

// Scan Participant (Earn/Redeem)
const scanParticipant = async (payload: ScanParticipantPayload): Promise<ScanParticipantResponse> => {
  const { data } = await api.post<ScanParticipantResponse>('/participant-campaign-balance/scan-participant', payload);
  return data;
};

export const useScanParticipant = () => {
  return useMutation({
    mutationFn: scanParticipant,
  });
};

// Generate Code (Offline Earn)
const generateCode = async (payload: GenerateCodePayload): Promise<GenerateCodeResponse> => {
  const { data } = await api.post<GenerateCodeResponse>('/participant-campaign-balance/generate-code', payload);
  return data;
};

export const useGenerateCode = () => {
  return useMutation({
    mutationFn: generateCode,
  });
};

// Dual Scan (Remote Earn)
const dualScan = async (payload: DualScanPayload): Promise<DualScanResponse> => {
  const { data } = await api.post<DualScanResponse>('/participant-campaign-balance/dual-scan', payload);
  return data;
};

export const useDualScan = () => {
  return useMutation({
    mutationFn: dualScan,
  });
};

// Get Participant History

const getParticipantHistory = async (campaignId: string, page: number, limit: number): Promise<ParticipantHistoryResponse> => {
  const { data } = await api.get<ParticipantHistoryResponse>(`/participant-campaign-balance/history/${campaignId}`, {
    params: { page, limit },
    _skipAuthRedirect: true
  } as InternalAxiosRequestConfig);
  return data;
};

export const useGetParticipantHistory = (campaignId: string, page: number = 1, limit: number = 10) => {
  return useQuery({
    queryKey: ['participantHistory', campaignId, page, limit],
    queryFn: () => getParticipantHistory(campaignId, page, limit),
    enabled: !!campaignId,
  });
};

// Get Participant Global Balance
const getParticipantGlobalBalance = async (): Promise<ParticipantGlobalBalanceResponse> => {
  const { data } = await api.get<ParticipantGlobalBalanceResponse>('/participant-campaign-balance/my-balance');
  return data;
};

export const useGetParticipantGlobalBalance = () => {
  return useQuery({
    queryKey: ['participantGlobalBalance'],
    queryFn: getParticipantGlobalBalance,
  });
};

// Get Participant Global History
const getParticipantGlobalHistory = async (page: number, limit: number, historyType?: string): Promise<ParticipantHistoryResponse> => {
  const { data } = await api.get<ParticipantHistoryResponse>('/participant-campaign-balance/history', {
    params: { page, limit, historyType },
  });
  return data;
};

export const useGetParticipantGlobalHistory = (page: number = 1, limit: number = 10, historyType?: string) => {
  return useQuery({
    queryKey: ['participantGlobalHistory', page, limit, historyType],
    queryFn: () => getParticipantGlobalHistory(page, limit, historyType),
  });
};

// Get Participant Profile
const getParticipantProfile = async (): Promise<ParticipantProfileResponse> => {
  const { data } = await api.get<ParticipantProfileResponse>('/participant/me', {
    _skipAuthRedirect: true,
  } as InternalAxiosRequestConfig);
  return data;
};

export const useGetParticipantProfile = (enabled: boolean = true) => {
  return useQuery({
    queryKey: ['participantProfile'],
    queryFn: getParticipantProfile,
    enabled,
  });
};

// Get My Campaigns

const getMyCampaigns = async (page: number, limit: number): Promise<MyCampaignsResponse> => {
  const { data } = await api.get<MyCampaignsResponse>('/participant/campaigns', {
    params: { page, limit },
  });
  return data;
};

export const useGetMyCampaigns = (page: number = 1, limit: number = 10) => {
  return useQuery({
    queryKey: ['myCampaigns', page, limit],
    queryFn: () => getMyCampaigns(page, limit),
  });
};


