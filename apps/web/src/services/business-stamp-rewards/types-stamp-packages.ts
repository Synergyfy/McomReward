export interface StampPackageBalanceResponse {
  totalBalance: number;
}

export interface StampPackage {
  id: string;
  name: string;
  stamps: number;
  price: number | string;
  is_active: boolean;
  description?: string;
  plans?: Array<{ id: string; name: string }>;
  planVariants?: Array<{ id: string }>;
  accessPasses?: Array<{ id: string; name: string }>;
}

export interface StampPackageListResponse {
  data: StampPackage[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  next: number | null;
  previous: number | null;
}

export interface BuyStampPackageResponse {
  success?: boolean;
  checkoutId?: string;
  chargeId?: string;
  method?: string;
  amountMinor?: string;
  currency?: string;
  status?: string;
  clientSecret?: string;
  approvalUrl?: string;
  topUpUrl?: string;
}
