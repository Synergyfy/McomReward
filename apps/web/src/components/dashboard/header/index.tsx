'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, Bell, Menu, Wallet, Coins, Star, Gift, Crown, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { tierIcons, tierStyles, TierName } from '@/components/ui/tierBadge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useGetMySubscription } from '@/services/tiers/hook';
import { useGetMyPackage } from '@/services/mcom-packages';
import { useGetBusinessProfile, useGetBusinessMonthlyBalance, useGetPointPackageBalance, useGetBusinessMonthlyStampBalance } from '@/services/business/hook';
import { useRouter } from 'next/navigation';
import { useLogout } from '@/services/auth/hook';
import { toast } from 'sonner';
import { useGetNotifications, useMarkAllNotificationsRead, useMarkNotificationRead } from '@/services/notifications/hook';
import { formatDistanceToNow } from 'date-fns';
import Image from 'next/image';
import { BusinessProfile } from '@/services/business/types';
import { Subscription } from '@/services/tiers/types';

interface MonthlyBalanceType {
  remaining?: number;
  monthlyLimit?: number;
  used?: number;
}

interface BusinessHeaderProps {
  onMenuClick: () => void;
  // Optional props for impersonation mode
  profile?: Partial<BusinessProfile>;
  subscription?: Partial<Subscription>; // Updated to Partial to allow incomplete objects in Admin views
  monthlyBalance?: MonthlyBalanceType;
  isLoading?: boolean; // Unified loading prop for impersonation
  isError?: boolean; // Unified error prop for impersonation
}

export default function BusinessHeader({
  onMenuClick,
  profile: propProfile,
  subscription: propSubscription,
  monthlyBalance: propMonthlyBalance,
  isLoading: propIsLoading,
  isError: propIsError,
}: BusinessHeaderProps) {
  const router = useRouter();
  const [centralBusinessName, setCentralBusinessName] = useState('');

  useEffect(() => {
    try {
      const savedProfile = localStorage.getItem('mcom_central_business_profile');
      if (!savedProfile) return;
      const parsed = JSON.parse(savedProfile);
      setCentralBusinessName(parsed?.businessName || parsed?.name || '');
    } catch {
      setCentralBusinessName('');
    }
  }, []);

  // Conditionally use hooks or props
  const { data: hookSubscription, isLoading: hookIsLoadingSubscription, isError: hookIsErrorSubscription } = useGetMySubscription();
  const { data: hookProfile, isLoading: hookIsLoadingProfile, isError: hookIsErrorProfile } = useGetBusinessProfile();
  const { data: hookMonthlyBalance, isLoading: hookIsLoadingMonthlyBalance, isError: hookIsErrorMonthlyBalance } = useGetBusinessMonthlyBalance();
  const { mutate: logoutMutation, isPending: isLoggingOut } = useLogout();
  // LOCAL-FIRST: header gating reads local my-package, never Central.
  const { data: myPackage } = useGetMyPackage();
  const { data: pointPackageBalance } = useGetPointPackageBalance();
  const { data: stampMonthlyBalance } = useGetBusinessMonthlyStampBalance();

  // Notification hooks
  const { data: notificationsData, isLoading: isNotificationsLoading } = useGetNotifications({ limit: 5 });
  const { mutate: markAllRead } = useMarkAllNotificationsRead();
  const { mutate: markRead } = useMarkNotificationRead();

  // Prioritize props data if provided
  const subscription = propSubscription ?? hookSubscription;
  const profile = propProfile ?? hookProfile;
  const monthlyBalance = propMonthlyBalance ?? hookMonthlyBalance;

  // Unify loading and error states
  const isLoading = propIsLoading ?? (hookIsLoadingSubscription || hookIsLoadingProfile || hookIsLoadingMonthlyBalance);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const isError = propIsError ?? (hookIsErrorSubscription || hookIsErrorProfile || hookIsErrorMonthlyBalance);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const tierName = subscription?.tier?.name;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const userBadge = pointPackageBalance?.totalBalance?.toLocaleString() ?? '0';
  const businessName = propProfile
    ? propProfile.name || 'Business'
    : centralBusinessName || profile?.name || 'Business';
  const userInitials = businessName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || 'B';

  const unreadCount = notificationsData?.unreadCount ?? 0;
  const notifications = notificationsData?.data ?? [];

  // Check if user is on Free tier (local my-package truth)
  const localPlanName = myPackage?.planName || myPackage?.membershipTier || 'Free';
  const isTrial = Boolean(
    myPackage?.isTrial ||
      subscription?.isTrial ||
      myPackage?.accessType === 'TRIAL_PROGRAMME',
  );

  const hasEntitledAccess = Boolean(
    myPackage?.hasAccess ||
      isTrial ||
      myPackage?.accessType === 'PAID_MEMBERSHIP' ||
      myPackage?.accessType === 'DIRECT_PACKAGE',
  );

  const isFreeTier =
    !hasEntitledAccess &&
    (localPlanName === 'Free' || myPackage?.membershipStatus === 'expired') &&
    !profile?.isSuperBusiness;
  const isSuperBusiness = profile?.isSuperBusiness;

  const trialDaysRemaining = useMemo(() => {
    if (!isTrial) return null;
    if (myPackage?.daysRemaining !== undefined && myPackage.daysRemaining !== null) {
      return myPackage.daysRemaining;
    }
    const expiry = myPackage?.expiresAt || subscription?.expiresAt;
    if (!expiry) return 14;
    const diff = new Date(expiry).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }, [isTrial, myPackage?.daysRemaining, myPackage?.expiresAt, subscription?.expiresAt]);

  // Plan family + variant, e.g. "Growth Plan Standard", "Gold Pro", "Silver Pro+".
  const variantRaw = (
    myPackage?.subscription?.planVariant?.tierLevel?.name ||
    myPackage?.membershipLevel ||
    ''
  ).toUpperCase();
  const variantLabel =
    variantRaw === 'STANDARD'
      ? 'Standard'
      : variantRaw === 'PRO'
        ? 'Pro'
        : variantRaw === 'PRO_PLUS'
          ? 'Pro+'
          : '';
  const basePlanName = myPackage?.planName || tierName || 'Standard';
  const planNameWithVariant = (() => {
    if (!variantLabel || !basePlanName || basePlanName === 'Free') {
      return basePlanName;
    }
    const lower = basePlanName.toLowerCase().trim();
    const alreadyIncludesVariant =
      variantLabel === 'Standard'
        ? /\bstandard$/.test(lower)
        : variantLabel === 'Pro'
          ? /\bpro$/.test(lower)
          : /(pro\s*\+|pro_plus)$/.test(lower);
    return alreadyIncludesVariant
      ? basePlanName
      : `${basePlanName} ${variantLabel}`;
  })();

  // Override tier name for Super Business or Trial
  const displayTierName = isSuperBusiness
    ? 'Super Business'
    : isTrial
      ? `14-Day Trial · ${trialDaysRemaining}d Left`
      : planNameWithVariant;

  const TierIcon = displayTierName ? (tierIcons[displayTierName as TierName] || Crown) : Crown;
  // Use Platinum style for Super Business or default
  const tierStyle = isSuperBusiness
    ? (tierStyles['Platinum'] || "bg-gray-100 text-gray-700")
    : isTrial
      ? "bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-xs font-bold"
      : (displayTierName && displayTierName !== 'N/A' ? (tierStyles[displayTierName as TierName] || "bg-gray-100 text-gray-700") : "");

  const handleLogout = () => {
    logoutMutation(undefined, {
      onSuccess: () => {
        toast.success('Logged out successfully.');
        router.push('/login');
      },
      onError: (error) => {
        console.error('Logout failed:', error);
        toast.error('Logout failed. Please try again.');
        // Even if server logout fails, clear client-side and redirect for better UX
        router.push('/login');
      }
    });
  };

  const handleMarkAllRead = (e: React.MouseEvent) => {
    e.preventDefault();
    markAllRead(undefined, {
      onSuccess: () => toast.success('All notifications marked as read')
    });
  };

  const handleNotificationClick = (id: string, isRead: boolean) => {
    if (!isRead) {
      markRead(id);
    }
  };

  return (
    <header className="flex items-center justify-between p-4 bg-white border-b sticky top-0 z-40">
      {/* Mobile Menu Button */}
      <div className="md:hidden">
        <Button onClick={onMenuClick} variant="ghost" size="icon">
          <Menu className="h-6 w-6" />
        </Button>
      </div>

      {/* Placeholder for search or title on larger screens */}
      <div className="hidden md:block">
        <h1 className="text-lg font-semibold text-gray-700">Dashboard</h1>
      </div>

      {/* Right-side elements */}
      <div className="flex items-center gap-4 md:gap-6">
        {!isFreeTier && (
          <div className="flex items-center gap-2">
            {/* Point Balance Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="hidden sm:flex items-center gap-2">
                  <Wallet className="h-4 w-4" />
                  <span>Point Balance</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="flex items-center gap-2">
                  <Coins className="h-4 w-4 text-green-600" />
                  Points Details
                </DropdownMenuLabel>
                <div className="px-2 py-1.5 text-sm space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Total</span>
                    <span className="font-medium">
                      {isSuperBusiness || monthlyBalance?.monthlyLimit === -1 ? 'Unlimited' : (monthlyBalance?.monthlyLimit?.toLocaleString() ?? 0)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Used</span>
                    <span className="font-medium text-red-600">{monthlyBalance?.used?.toLocaleString() ?? 0}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Remaining</span>
                    <span className="font-medium text-green-600">
                      {isSuperBusiness || monthlyBalance?.remaining === -1 ? 'Unlimited' : (monthlyBalance?.remaining?.toLocaleString() ?? 0)}
                    </span>
                  </div>
                </div>
                {!isSuperBusiness && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="flex items-center gap-2">
                      <Gift className="h-4 w-4 text-purple-600" />
                      Add-ons
                    </DropdownMenuLabel>
                    <div className="px-2 py-1.5 text-sm">
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Balance</span>
                        <span className="font-medium">
                          {pointPackageBalance?.totalBalance?.toLocaleString() ?? 0}
                        </span>
                      </div>
                    </div>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onSelect={() => router.push('/dashboard/subscription#point-packages')}
                    >
                      <Gift className="h-4 w-4 mr-2 text-purple-600" />
                      Buy more points
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Stamp Balance Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="hidden sm:flex items-center gap-2">
                  <Star className="h-4 w-4" />
                  <span>Stamp Balance</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="flex items-center gap-2">
                  <Star className="h-4 w-4 text-blue-600" />
                  Stamp Details
                </DropdownMenuLabel>
                <div className="px-2 py-1.5 text-sm space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Monthly Limit</span>
                    <span className="font-medium">
                      {isSuperBusiness || stampMonthlyBalance?.monthlyLimit === -1 ? 'Unlimited' : (stampMonthlyBalance?.monthlyLimit?.toLocaleString() ?? 0)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Used</span>
                    <span className="font-medium text-orange-600">{stampMonthlyBalance?.used?.toLocaleString() ?? 0}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Remaining</span>
                    <span className="font-medium text-blue-600">
                       {isSuperBusiness || stampMonthlyBalance?.monthlyLimit === -1
                         ? 'Unlimited'
                         : stampMonthlyBalance?.remaining !== undefined
                           ? stampMonthlyBalance.remaining.toLocaleString()
                           : ((stampMonthlyBalance?.monthlyLimit ?? 0) - (stampMonthlyBalance?.used ?? 0)).toLocaleString()}
                    </span>
                  </div>
                </div>
                {!isSuperBusiness && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="flex items-center gap-2">
                      <Gift className="h-4 w-4 text-purple-600" />
                      Add-ons
                    </DropdownMenuLabel>
                    <div className="px-2 py-1.5 text-sm">
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Balance</span>
                        <span className="font-medium">
                          {stampMonthlyBalance?.extraStamps?.toLocaleString() ?? 0}
                        </span>
                      </div>
                    </div>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onSelect={() => router.push('/dashboard/subscription#stamp-packages')}
                    >
                      <Star className="h-4 w-4 mr-2 text-blue-600" />
                      Buy more stamps
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            {displayTierName && (
  <div
    className={`
      flex items-center gap-2
      px-4 py-1.5
      min-w-[120px]
      justify-center
      rounded-full
      font-semibold text-sm
      whitespace-nowrap
      ${tierStyle}
    `}
  >
    <TierIcon className="h-5 w-5 flex-shrink-0" />
    <span className="truncate">{displayTierName}</span>
  </div>
)}

          </div>
        )}

        {/* Notifications */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative">
              <Bell className="h-6 w-6" />
              {unreadCount > 0 && (
                <span className="absolute top-0 right-0 flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <div className="flex items-center justify-between px-2 py-1.5">
              <DropdownMenuLabel className="p-0">Notifications</DropdownMenuLabel>
              {unreadCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-auto px-2 py-0.5 text-xs text-orange-600 hover:text-orange-700"
                  onClick={handleMarkAllRead}
                >
                  Mark all read
                </Button>
              )}
            </div>
            <DropdownMenuSeparator />
            <div className="max-h-96 overflow-y-auto">
              {isNotificationsLoading ? (
                <div className="p-4 text-center text-sm text-muted-foreground">Loading...</div>
              ) : notifications.length === 0 ? (
                <div className="p-4 text-center text-sm text-muted-foreground">No notifications</div>
              ) : (
                notifications.map((notification) => (
                  <DropdownMenuItem
                    key={notification.id}
                    className={`flex flex-col items-start p-3 cursor-pointer ${!notification.isRead ? 'bg-orange-50/50' : ''}`}
                    onClick={() => handleNotificationClick(notification.id, notification.isRead)}
                  >
                    <div className="flex items-start justify-between w-full">
                      <div className="font-medium truncate pr-2">{notification.title || 'Notification'}</div>
                      {!notification.isRead && <div className="h-2 w-2 rounded-full bg-orange-500 mt-1.5 flex-shrink-0" />}
                    </div>
                    <div className="text-sm text-gray-500 line-clamp-2">{notification.message}</div>
                    <div className="text-xs text-gray-400 mt-1">
                      {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
                    </div>
                  </DropdownMenuItem>
                ))
              )}
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-center justify-center text-primary cursor-pointer">
              View all notifications
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* User Profile */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
           <button
            className="flex cursor-pointer items-center justify-center gap-2 w-full px-4 py-3 text-gray-700 hover:bg-gray-200 hover:text-orange-600 transition text-left rounded-4xl border border-transparent focus:outline-none "
            aria-label={`${businessName} profile menu`}
          >
            {profile?.profileImage ? (
                <Image
                    src={profile.profileImage}
                    alt={`${businessName} logo`}
                    width={32}
                    height={32}
                    className="rounded-full object-cover"
                />
            ) : (
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-100 text-xs font-bold text-orange-700" aria-hidden="true">
                  {isLoading ? '…' : userInitials}
                </span>
            )}
            <ChevronDown className="h-4 w-4 shrink-0 text-gray-500" aria-hidden="true" />
          </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>My Account</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => router.push('/dashboard/profile')}>Profile</DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push('/dashboard/subscription')}>Billing</DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push('/dashboard/account')}>Settings</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} disabled={isLoggingOut}>
              {isLoggingOut ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                'Logout'
              )}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
