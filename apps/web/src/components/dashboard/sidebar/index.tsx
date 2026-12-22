'use client';

import React, { useMemo } from 'react';
import { LogOut, Loader2, Stamp, Store, ChevronLeft, ChevronRight } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { usePathname, useRouter } from 'next/navigation';
import { useGetBusinessProfile } from '@/services/business/hook';
import { useGetMyPackage } from '@/services/mcom-packages';
import { useLogout } from '@/services/auth/hook';
import { toast } from 'sonner';
import type { BusinessProfile } from '@/services/business/types';
import { useDashboardAccessOptional } from '@/context/DashboardAccessContext';
import { DashboardNav } from '@/components/dashboard-access/DashboardNav';

interface BusinessSidebarProps {
  isOpen: boolean;
  isCollapsed?: boolean;
  toggleCollapse?: () => void;
  profile?: Partial<BusinessProfile>;
  isLoading?: boolean;
  onNavClick?: () => void;
}

export default function BusinessSidebar({
  isOpen,
  isCollapsed = false,
  toggleCollapse,
  profile: propProfile,
  isLoading: propIsLoading,
  onNavClick,
}: BusinessSidebarProps) {
  const pathname = usePathname() || '/dashboard';
  const access = useDashboardAccessOptional();
  const { data: hookProfile, isLoading: hookIsLoadingProfile } = useGetBusinessProfile();
  const { data: myPackage } = useGetMyPackage();

  const profile = propProfile ?? hookProfile;
  const isLoading = propIsLoading ?? hookIsLoadingProfile;

  const router = useRouter();
  const { mutate: logoutMutation, isPending: isLoggingOut } = useLogout();

  const isTrial = Boolean(myPackage?.isTrial || myPackage?.accessType === 'TRIAL_PROGRAMME');
  const hasEntitledAccess = Boolean(
    myPackage?.hasAccess ||
      myPackage?.accessPass?.hasAccess ||
      isTrial ||
      myPackage?.accessType === 'PAID_MEMBERSHIP' ||
      myPackage?.accessType === 'DIRECT_PACKAGE' ||
      myPackage?.accessType === 'ACCESS_PASS',
  );

  const isFreeTier = useMemo(() => {
    if (profile?.isSuperBusiness) return false;
    if (hasEntitledAccess) return false;
    const planName = myPackage?.planName || myPackage?.membershipTier || 'Free';
    return (
      (planName === 'Free' ||
        myPackage?.membershipStatus === 'expired' ||
        myPackage?.isExpired) &&
      !myPackage?.hasAccess
    );
  }, [myPackage, profile, hasEntitledAccess]);

  const trialDaysRemaining = useMemo(() => {
    if (!isTrial) return null;
    if (myPackage?.daysRemaining !== undefined && myPackage?.daysRemaining !== null) {
      return myPackage.daysRemaining;
    }
    const expiry = myPackage?.expiresAt;
    if (!expiry) return 14;
    const diff = new Date(expiry).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }, [isTrial, myPackage?.daysRemaining, myPackage?.expiresAt]);

  const handleLogout = () => {
    logoutMutation(undefined, {
      onSuccess: () => {
        toast.success('Logged out successfully.');
        router.push('/login');
      },
      onError: (error) => {
        console.error('Logout failed:', error);
        toast.error('Logout failed. Please try again.');
        router.push('/login');
      },
    });
  };

  const linkClassName = (active: boolean, href?: string, allowed = true) => {
    const isEntitlementRoute =
      href?.includes('/dashboard/subscription') || href?.includes('/dashboard/access-pass');
    const locked = isFreeTier && !isEntitlementRoute;
    return `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium leading-5 transition-colors ${
      active
        ? 'bg-orange-600 text-white shadow-sm'
        : 'text-gray-600 hover:bg-orange-50 hover:text-orange-600'
    } ${!allowed ? 'opacity-75' : ''} ${locked ? 'opacity-50 pointer-events-none cursor-not-allowed' : ''}`;
  };

  return (
    <div
      className={`
        fixed top-0 left-0 h-full bg-white text-gray-800 p-4 z-50 shadow-2xl
        transform transition-all duration-300 ease-in-out flex flex-col
        ${isOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0
        ${isCollapsed ? 'w-20' : 'w-64'}
      `}
    >
      {toggleCollapse && (
        <div className="hidden md:flex absolute -right-3 top-10 z-50">
          <button
            onClick={toggleCollapse}
            className="bg-orange-600 text-white p-1 rounded-full shadow-md hover:bg-orange-700 transition-colors border-2 border-white hover:scale-110 active:scale-95 transform duration-200"
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>
        </div>
      )}

      <div className={`mb-5 flex flex-none items-center gap-3 ${isCollapsed ? 'justify-center' : 'px-1'}`}>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-red-600 text-white shadow-lg">
          <Store className={isCollapsed ? 'w-6 h-6' : 'w-5 h-5'} />
        </div>
        {!isCollapsed && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="overflow-hidden whitespace-nowrap text-[17px] font-bold leading-none tracking-tight text-zinc-900"
          >
            MCOM Rewards
          </motion.div>
        )}
      </div>

      <div
        className={`flex-none transition-all duration-300 ${
          isCollapsed
            ? 'mb-0 h-0 overflow-hidden opacity-0'
            : 'mb-4 border-b border-gray-100 pb-4 opacity-100'
        }`}
      >
        <h1 className="truncate text-xl font-bold leading-tight text-orange-600">
          {isLoading ? <Loader2 className="h-6 w-6 animate-spin" /> : profile?.name || 'Business'}
        </h1>
        {!isLoading && profile?.role && (
          <p className="mt-1 truncate text-[11px] font-semibold uppercase tracking-[0.08em] text-gray-400">
            {profile.role}
          </p>
        )}
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden -mx-4 px-4 [scrollbar-width:thin] [scrollbar-color:#e5e7eb_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-gray-200 hover:[&::-webkit-scrollbar-thumb]:bg-gray-300">
        <DashboardNav
          surface="business"
          states={access?.states ?? []}
          pathname={pathname}
          isCollapsed={isCollapsed}
          onLinkClick={onNavClick}
          linkClassName={linkClassName}
          listClassName="space-y-1 pb-6 text-sm font-medium"
        />

        <ul className="space-y-1 text-sm font-medium pb-20">
          {isTrial && !isCollapsed && (
            <li className="px-1 py-2">
              <div className="bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200/80 rounded-xl p-3 shadow-xs">
                <div className="flex items-center justify-between gap-1 mb-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                    </span>
                    <span>14-Day Trial</span>
                  </div>
                  <span className="text-[11px] font-bold text-orange-700 bg-orange-100/90 px-2 py-0.5 rounded-full">
                    {trialDaysRemaining}d left
                  </span>
                </div>
                <p className="text-[11px] text-amber-800/80 mb-2 leading-tight">
                  Full dashboard access active.
                </p>
                {(!access || access.canAccessPage('business.subscription')) && (
                  <a
                    href="/dashboard/subscription"
                    className="block text-center text-xs font-semibold text-white bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 py-1.5 px-2 rounded-lg transition-all shadow-xs"
                  >
                    Upgrade Plan
                  </a>
                )}
              </div>
            </li>
          )}

          {myPackage?.accessType === 'PAID_MEMBERSHIP' && !isCollapsed && (
            <li className="px-1 py-2">
              <div className="bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-200/70 rounded-xl p-3 shadow-xs">
                <div className="text-xs font-bold text-indigo-950 truncate">
                  {myPackage.planName || myPackage.membershipTier || 'Member Bundle'}
                </div>
                <p className="text-[11px] text-indigo-700 font-medium mt-0.5">
                  Included with MCOM Membership
                </p>
              </div>
            </li>
          )}

          <li className="mt-2 border-t border-gray-100 pt-2">
            <button
              onClick={handleLogout}
              disabled={isLoggingOut}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium leading-5 text-gray-600 transition-colors hover:bg-orange-50 hover:text-red-600 disabled:opacity-50 ${
                isCollapsed ? 'justify-center px-2' : ''
              }`}
              aria-label="Logout"
            >
              {isLoggingOut ? (
                <Loader2 className="animate-spin" size={20} />
              ) : (
                <LogOut size={20} />
              )}
              {!isCollapsed && <span>{isLoggingOut ? 'Logging out...' : 'Logout'}</span>}
            </button>
          </li>
        </ul>
      </div>
    </div>
  );
}
