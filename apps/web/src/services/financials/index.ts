import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../api';
import {
  PaymentHistoryItem,
  PointPackage,
  PointPackageCreateInput,
  PointPackageUpdateInput,
  StampPackage,
  StampPackageCreateInput,
  StampPackageUpdateInput,
  PaginatedResponse,
  PaymentHistorySearchParams,
} from './types';



// Payment history
const PAYMENT_HISTORY_QUERY_KEY = 'payment-history';

const getPaymentHistory = async (params: PaymentHistorySearchParams): Promise<PaginatedResponse<PaymentHistoryItem>> => {
  const { data } = await api.get<PaginatedResponse<PaymentHistoryItem>>('/payment-history', {
    params,
  });
  return data;
};

export const useGetPaymentHistory = (params: PaymentHistorySearchParams) => {
  return useQuery<PaginatedResponse<PaymentHistoryItem>, Error>({
    queryKey: [PAYMENT_HISTORY_QUERY_KEY, params],
    queryFn: () => getPaymentHistory(params),
  });
};

// Point Packages
const POINT_PACKAGE_QUERY_KEY = 'point-packages';

// Fetch all point packages with pagination
const getPointPackages = async (page: number, limit: number): Promise<PointPackage[]> => {
  const { data } = await api.get<PaginatedResponse<PointPackage>>('/point-packages/all', {
    params: { page, limit },
  });
  // Extract the data array from the paginated response
  return data.data;
};

export const useGetPointPackages = (page: number, limit: number) => {
  return useQuery<PointPackage[], Error>({
    queryKey: [POINT_PACKAGE_QUERY_KEY, page, limit],
    queryFn: () => getPointPackages(page, limit),
  });
};

// Create a new point package
const createPointPackage = async (packageData: PointPackageCreateInput): Promise<PointPackage> => {
  const { data } = await api.post('/point-packages/admin', packageData);
  return data;
};

export const useCreatePointPackage = () => {
  const queryClient = useQueryClient();
  return useMutation<PointPackage, Error, PointPackageCreateInput>({
    mutationFn: createPointPackage,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [POINT_PACKAGE_QUERY_KEY] });
    },
  });
};

// Update an existing point package
const updatePointPackage = async ({ id, ...packageData }: PointPackageUpdateInput & { id: string }): Promise<PointPackage> => {
  const { data } = await api.patch(`/point-packages/admin/${id}`, packageData);
  return data;
};

export const useUpdatePointPackage = () => {
  const queryClient = useQueryClient();
  return useMutation<PointPackage, Error, PointPackageUpdateInput & { id: string }>({
    mutationFn: updatePointPackage,
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: [POINT_PACKAGE_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: [POINT_PACKAGE_QUERY_KEY, variables.id] });
    },
  });
};

// Delete a point package
const deletePointPackage = async (id: string): Promise<void> => {
  await api.delete(`/point-packages/admin/${id}`);
};

export const useDeletePointPackage = () => {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: deletePointPackage,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [POINT_PACKAGE_QUERY_KEY] });
    },
  });
};

// Stamp Packages (Admin)
const STAMP_PACKAGE_QUERY_KEY = 'stamp-packages-admin';

const getStampPackages = async (
  page: number,
  limit: number,
): Promise<StampPackage[]> => {
  const { data } = await api.get<PaginatedResponse<StampPackage>>(
    '/stamp-packages',
    { params: { page, limit } },
  );
  return data.data;
};

export const useGetStampPackages = (page: number, limit: number) => {
  return useQuery<StampPackage[], Error>({
    queryKey: [STAMP_PACKAGE_QUERY_KEY, page, limit],
    queryFn: () => getStampPackages(page, limit),
  });
};

const createStampPackage = async (
  packageData: StampPackageCreateInput,
): Promise<StampPackage> => {
  const { data } = await api.post('/stamp-packages', packageData);
  return data;
};

export const useCreateStampPackage = () => {
  const queryClient = useQueryClient();
  return useMutation<StampPackage, Error, StampPackageCreateInput>({
    mutationFn: createStampPackage,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [STAMP_PACKAGE_QUERY_KEY] });
    },
  });
};

const updateStampPackage = async ({
  id,
  ...packageData
}: StampPackageUpdateInput & { id: string }): Promise<StampPackage> => {
  const { data } = await api.patch(`/stamp-packages/${id}`, packageData);
  return data;
};

export const useUpdateStampPackage = () => {
  const queryClient = useQueryClient();
  return useMutation<
    StampPackage,
    Error,
    StampPackageUpdateInput & { id: string }
  >({
    mutationFn: updateStampPackage,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [STAMP_PACKAGE_QUERY_KEY] });
    },
  });
};

const deleteStampPackage = async (id: string): Promise<void> => {
  await api.delete(`/stamp-packages/${id}`);
};

export const useDeleteStampPackage = () => {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: deleteStampPackage,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [STAMP_PACKAGE_QUERY_KEY] });
    },
  });
};

