export interface WalletTransaction {
  id: string;
  amount: string | number;
  type: string;
  reference: string;
  createdAt: string;
}

export interface CentralWalletTransaction {
  id: string;
  type?: string;
  amount?: string | number;
  balanceAfter?: number;
  category?: string;
  description?: string;
  reference?: string;
  metadata?: Record<string, unknown>;
  processedAt?: string;
  createdAt?: string;
}

export interface Wallet {
  id: string;
  tierBalance: string | number;
  topupBalance: string | number;
  centralConfigured?: boolean;
  centralLinked?: boolean;
  centralError?: string;
  centralBalance?: number;
  centralAvailableBalance?: number;
  centralStatus?: string;
  centralCurrency?: string;
  topUpUrl?: string;
  transactions?: WalletTransaction[];
}

export interface PointHistoryRecord {
  id: string;
  points: number;
  type: 'earned' | 'spent' | 'purchase' | 'referral_bonus' | 'manual_adjustment';
  description: string;
  timestamp: string;
  campaign?: {
    id: string;
    title: string;
  };
}

export interface PaginatedPointHistory {
  data: PointHistoryRecord[];
  total: number;
  page: number;
  limit: number;
}
