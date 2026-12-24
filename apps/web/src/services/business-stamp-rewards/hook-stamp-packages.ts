import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../api';
import {
    BuyStampPackageResponse,
    StampPackage,
    StampPackageBalanceResponse,
    StampPackageListResponse,
} from './types-stamp-packages';

const QUERY_KEYS = {
    stampPackagesBalance: 'stamp-packages-balance',
    availableStampPackages: 'available-stamp-packages',
};

/**
 * Get the business's total stamp balance from packages
 */
const getStampPackagesBalance = async (): Promise<StampPackageBalanceResponse> => {
    const { data } = await api.get('/stamp-packages/balance');
    return data;
};

/**
 * Hook to get business's total stamp balance
 */
export const useGetStampPackagesBalance = () => {
    return useQuery({
        queryKey: [QUERY_KEYS.stampPackagesBalance],
        queryFn: getStampPackagesBalance,
        staleTime: 1000 * 60 * 5, // 5 minutes
    });
};

const getAvailableStampPackages = async (): Promise<StampPackage[]> => {
    const { data } = await api.get<StampPackageListResponse | StampPackage[]>('/stamp-packages/available', {
        params: { page: 1, limit: 50 },
    });
    return Array.isArray(data) ? data : data.data;
};

export const useGetAvailableStampPackages = () => {
    return useQuery({
        queryKey: [QUERY_KEYS.availableStampPackages],
        queryFn: getAvailableStampPackages,
    });
};

const buyStampPackage = async (payload: {
    packageId: string;
    provider: string;
}): Promise<BuyStampPackageResponse> => {
    const { data } = await api.post<BuyStampPackageResponse>(
        `/stamp-packages/buy/${payload.packageId}`,
        null,
        { params: { provider: payload.provider } },
    );
    return data;
};

export const useBuyStampPackage = () => {
    return useMutation({
        mutationFn: buyStampPackage,
    });
};

const confirmStampPackagePurchase = async (payload: {
    transactionId?: string;
    provider: string;
    checkoutId?: string;
    chargeId?: string;
}) => {
    const { data } = await api.post(
        '/stamp-packages/confirm-purchase',
        {
            transaction_id: payload.transactionId,
            checkoutId: payload.checkoutId,
            chargeId: payload.chargeId,
        },
        { params: { provider: payload.provider } },
    );
    return data;
};

export const useConfirmStampPackagePurchase = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: confirmStampPackagePurchase,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['payment', 'myPackages'] });
            queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.stampPackagesBalance] });
            queryClient.invalidateQueries({ queryKey: ['businessCapabilities'] });
            queryClient.invalidateQueries({ queryKey: ['businessTierUsage'] });
            queryClient.invalidateQueries({ queryKey: ['businessMonthlyStampBalance'] });
        },
    });
};
