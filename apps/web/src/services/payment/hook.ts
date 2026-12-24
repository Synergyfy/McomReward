import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../api';
import {
  PointPackage,
  BuyPackageDto,
  ConfirmPurchaseDto,
  BusinessPointPackage,
  PointPackageListResponse,
} from './types';

const PAYMENT_QUERY_KEY = 'payment';

// Point Package Hooks
const getAvailablePointPackages = async (): Promise<PointPackage[]> => {
  const { data } = await api.get<PointPackageListResponse>('/point-packages/business/available');
  return data.data;
};

export const useGetAvailablePointPackages = () => {
  return useQuery({
    queryKey: [PAYMENT_QUERY_KEY, 'availablePointPackages'],
    queryFn: getAvailablePointPackages,
  });
};

const buyPointPackage = async (payload: BuyPackageDto): Promise<{
  checkoutId?: string;
  chargeId?: string;
  clientSecret?: string;
  approvalUrl?: string;
  orderId?: string;
  status?: string;
}> => {
  const { data } = await api.post<{
    checkoutId?: string;
    chargeId?: string;
    clientSecret?: string;
    approvalUrl?: string;
    orderId?: string;
    status?: string;
  }>('/point-packages/business/buy', payload);
  return data;
};

export const useBuyPointPackage = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: buyPointPackage,
    onSuccess: () => {
      // Invalidate queries that show available packages or user's point balance
      queryClient.invalidateQueries({ queryKey: [PAYMENT_QUERY_KEY, 'availablePointPackages'] });
      // Potentially invalidate user's wallet/balance query if one exists
      // queryClient.invalidateQueries({ queryKey: ['userWallet'] });
    },
  });
};


const confirmPointPackagePurchase = async (payload: ConfirmPurchaseDto): Promise<BusinessPointPackage> => {
  const { data } = await api.post<BusinessPointPackage>('/point-packages/business/confirm-purchase', payload);
  return data;
};

export const useConfirmPointPackagePurchase = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: confirmPointPackagePurchase,
    onSuccess: () => {
      // Invalidate queries that show user's purchased packages or point balance
      queryClient.invalidateQueries({ queryKey: [PAYMENT_QUERY_KEY, 'myPackages'] });
      queryClient.invalidateQueries({ queryKey: ['pointPackageBalance'] });
      queryClient.invalidateQueries({ queryKey: ['businessCapabilities'] });
      queryClient.invalidateQueries({ queryKey: ['businessTierUsage'] });
      queryClient.invalidateQueries({ queryKey: ['businessMonthlyBalance'] });
      queryClient.invalidateQueries({ queryKey: ['point-packages'] });
    },
  });
};