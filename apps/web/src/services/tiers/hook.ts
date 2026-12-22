import { useQuery } from '@tanstack/react-query';
import api from '../api';
import { TierResponse, Subscription, BillingHistory, BusinessSubscriptionResponse } from './types';

const SUBSCRIPTION_QUERY_KEY = 'subscription';
const BILLING_HISTORY_QUERY_KEY = 'billingHistory';

// Get My Subscription
const getMySubscription = async (businessId?: string): Promise<Subscription> => {
    const { data } = await api.get<Subscription>('/business/subscription', { params: { businessId } });
    return data;
};

export const useGetMySubscription = (businessId?: string) => {
    return useQuery({
        queryKey: [SUBSCRIPTION_QUERY_KEY, businessId],
        queryFn: () => getMySubscription(businessId),
        staleTime: 0, // Always check for fresh data as this controls access
    });
};

// Get Billing History
const getBillingHistory = async (businessId?: string): Promise<BillingHistory[]> => {
    const { data } = await api.get<BillingHistory[]>('/business/billing-history', { params: { businessId } });
    return data;
};

export const useGetBillingHistory = (businessId?: string) => {
    return useQuery({
        queryKey: [BILLING_HISTORY_QUERY_KEY, businessId],
        queryFn: () => getBillingHistory(businessId),
    });
};

// Get Business Subscription
const getBusinessSubscription = async (): Promise<BusinessSubscriptionResponse> => {
    const { data } = await api.get<BusinessSubscriptionResponse>('/business/subscription');
    return data;
};

export const useGetBusinessSubscription = () => {
    return useQuery({
        queryKey: ['businessSubscription'],
        queryFn: getBusinessSubscription,
        staleTime: 0, // Always check for fresh data as this controls access
    });
};
