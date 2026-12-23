'use client';

import { CustomerBottomNav } from '@/components/dashboard-access/CustomerBottomNav';
import { useDashboardAccess } from '@/context/DashboardAccessContext';
import React from 'react';
import Link from 'next/link';
import {
  useGetParticipantProfile,
  useGetParticipantGlobalBalance,
} from '@/services/customer-campaigns/hook';
import { useGetCreditsBalance } from '@/services/cashback/hook';
import { useGetParticipantProgression } from '@/services/progression/hook';
import { useGetPublicDeals } from '@/services/deals/hook';
import { useGetCategories } from '@/services/wishlist/hook';
import {
  Search,
  Sparkles,
  ChevronDown,
  MapPin,
  Tag,
  Store,
} from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';

export default function ParticipantDashboard() {
  const access = useDashboardAccess();
  const { data: profile, isLoading: isProfileLoading } =
    useGetParticipantProfile();
  const { data: balance, isLoading: isBalanceLoading } =
    useGetParticipantGlobalBalance();
  const { data: cashbackData } = useGetCreditsBalance();
  const { data: progression } = useGetParticipantProgression();
  const { data: dealsData, isLoading: isDealsLoading } = useGetPublicDeals({
    page: 1,
    limit: 8,
  });
  const { data: categoriesData, isLoading: isCategoriesLoading } =
    useGetCategories();

  const userName = profile?.name || 'Member';
  const userInitials = userName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const globalPoints = balance?.globalTotalPoints ?? 0;
  const cashbackVal = cashbackData?.availableCashback ?? 0;
  const currentBadge = progression?.currentBadge ?? null;
  const nextBadge = progression?.nextBadge ?? null;
  const progressPercent = !currentBadge && !nextBadge
    ? 0
    : nextBadge
      ? (progression?.progressPercentage ?? 0)
      : 100;
  const progressLabel = nextBadge
    ? `${nextBadge.name} Progress`
    : currentBadge
      ? 'Top tier reached'
      : 'No badge tiers yet';

  const deals = (dealsData?.data ?? []).filter(
    (deal) => deal.isActive !== false,
  );
  const featuredDeals = deals.slice(0, 2);
  const dealsWithLocation = deals.filter(
    (deal) => deal.location || deal.business?.address,
  );
  const nearbyDeals = (dealsWithLocation.length > 0
    ? dealsWithLocation
    : deals.slice(2, 4)
  ).slice(0, 2);
  const categories = (categoriesData ?? []).slice(0, 6);

  return (
    <div className="min-h-screen bg-[#f9fafb] text-gray-800 pb-32 pt-4 max-w-6xl mx-auto px-4 md:px-8 space-y-8">
      {/* Top Welcome Header */}
      <header className="flex items-center justify-between w-full py-4 border-b border-gray-100">
        <div className="flex items-center gap-4">
          <Avatar className="h-12 w-12 border-2 border-orange-500 shadow-sm">
            <AvatarFallback className="bg-orange-100 text-orange-600 font-bold">
              {isProfileLoading ? '' : userInitials}
            </AvatarFallback>
          </Avatar>
          <div>
            <p className="text-gray-400 text-xs font-semibold uppercase tracking-wider">
              Welcome back
            </p>
            <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">
              {isProfileLoading ? 'Loading...' : userName}
            </h1>
          </div>
        </div>
        <Link
          href="/participant/market"
          aria-label="Search marketplace"
          className="w-10 h-10 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-500 hover:bg-gray-50 active:scale-95 duration-200 transition-all shadow-sm"
        >
          <Search size={18} />
        </Link>
      </header>

      {/* Wallet Snapshot Widget */}
      <section className="relative overflow-hidden rounded-[2.5rem] bg-white p-8 border border-gray-200/80 shadow-md group">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-primary opacity-5 blur-3xl rounded-full pointer-events-none"></div>
        <div className="relative z-10 flex flex-col gap-6">
          <div className="flex justify-between items-end">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                Total Points
              </p>
              <h2 className="text-5xl font-extrabold tracking-tight mt-1 text-transparent bg-clip-text bg-gradient-to-r from-primary to-[#ff843a] leading-none">
                {isBalanceLoading ? (
                  <Skeleton className="h-12 w-32 bg-gray-200" />
                ) : (
                  globalPoints.toLocaleString()
                )}
              </h2>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                Cashback
              </p>
              <h3 className="text-2xl font-bold text-green-600 mt-1">
                £
                {cashbackVal.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </h3>
            </div>
          </div>

          <div className="space-y-2 border-t border-gray-100 pt-4">
            <div className="flex justify-between text-xs font-bold">
              <span className="text-gray-500">{progressLabel}</span>
              <span className="text-primary">{progressPercent}%</span>
            </div>
            <div className="h-2.5 w-full bg-gray-100 rounded-full overflow-hidden">
              <div
                style={{ width: `${Math.min(100, progressPercent)}%` }}
                className="h-full bg-gradient-to-r from-primary to-[#ff843a] rounded-full shadow-[0_0_8px_rgba(245,73,0,0.2)]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Featured Offers */}
      <section className="space-y-4">
        <div className="flex justify-between items-center">
          <h3 className="text-xl font-extrabold text-gray-900 tracking-tight">
            Featured Offers
          </h3>
          <DropdownMenu>
            <DropdownMenuTrigger className="text-primary font-bold text-xs uppercase hover:underline flex items-center gap-1 cursor-pointer outline-none select-none">
              See All <ChevronDown size={14} className="text-primary" />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-48 bg-white border border-gray-200 shadow-lg rounded-2xl p-1.5 z-[100] mt-1">
              <DropdownMenuLabel className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-2.5 py-1">
                Rewards Directory
              </DropdownMenuLabel>
              <DropdownMenuSeparator className="bg-gray-100 my-1" />
              <DropdownMenuItem asChild className="focus:bg-orange-50 focus:text-primary rounded-xl cursor-pointer">
                <Link
                  href="/participant/partner-rewards"
                  className="w-full h-full px-2.5 py-2 text-xs font-bold text-gray-700 hover:text-primary flex items-center"
                >
                  All Rewards
                </Link>
              </DropdownMenuItem>
              {access.canAccessPage('customer.market') && (
                <DropdownMenuItem asChild className="focus:bg-orange-50 focus:text-primary rounded-xl cursor-pointer">
                  <Link
                    href="/participant/market"
                    className="w-full h-full px-2.5 py-2 text-xs font-bold text-gray-700 hover:text-primary flex items-center"
                  >
                    Online Brands
                  </Link>
                </DropdownMenuItem>
              )}
              {access.canAccessPage('customer.local-discovery') && (
                <DropdownMenuItem asChild className="focus:bg-orange-50 focus:text-primary rounded-xl cursor-pointer">
                  <Link
                    href="/participant/local-discovery"
                    className="w-full h-full px-2.5 py-2 text-xs font-bold text-gray-700 hover:text-primary flex items-center"
                  >
                    Local Brands
                  </Link>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {isDealsLoading ? (
          <div className="flex gap-6">
            {[1, 2].map((i) => (
              <Skeleton key={i} className="h-44 w-72 rounded-3xl bg-gray-200" />
            ))}
          </div>
        ) : featuredDeals.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-gray-200 bg-white p-10 text-center">
            <Sparkles className="mx-auto mb-3 h-8 w-8 text-gray-300" />
            <p className="font-semibold text-gray-600">No live offers yet</p>
            <p className="mt-1 text-xs text-gray-400">
              Deals and rewards published by businesses will appear here.
            </p>
          </div>
        ) : (
          <div className="flex gap-6 overflow-x-auto pb-4 no-scrollbar">
            {featuredDeals.map((deal) => (
              <Link
                key={deal.id}
                href={`/deals/${deal.id}`}
                className="flex-shrink-0 w-72 h-44 rounded-3xl bg-white border border-gray-200 relative overflow-hidden group shadow-sm cursor-pointer transition-transform hover:-translate-y-1"
              >
                {deal.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={deal.imageUrl}
                    alt={deal.title}
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-orange-100 via-orange-50 to-amber-100" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                <div className="absolute bottom-0 left-0 p-5 w-full">
                  <span className="bg-orange-500 text-white px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider mb-2 inline-block">
                    {deal.isReward
                      ? 'Reward'
                      : (deal.type || 'Offer').replace(/_/g, ' ')}
                  </span>
                  <h4 className="font-bold text-lg text-white line-clamp-1">
                    {deal.title}
                  </h4>
                  <p className="text-[11px] font-medium text-gray-200 line-clamp-1">
                    {deal.business?.name}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Explore Categories */}
      <section className="space-y-4">
        <h3 className="text-xl font-extrabold text-gray-900 tracking-tight">
          Explore Categories
        </h3>
        {isCategoriesLoading ? (
          <div className="grid grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-28 rounded-3xl bg-gray-200" />
            ))}
          </div>
        ) : categories.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
            No categories are available yet.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-6">
            {categories.map((category) => (
              <Link
                key={category.id}
                href="/deals"
                className="bg-white border border-gray-200 rounded-3xl p-6 flex flex-col items-center gap-3 hover:bg-gray-50 hover:border-primary/20 transition-all shadow-sm active:scale-95 duration-200"
              >
                <div className="w-12 h-12 rounded-full bg-primary/5 text-primary border border-primary/10 flex items-center justify-center">
                  <Tag className="h-5 w-5" />
                </div>
                <span className="text-xs font-bold text-gray-600 text-center">
                  {category.name}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Near You Section */}
      <section className="space-y-4 pb-12">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-extrabold text-gray-900 tracking-tight">
            Near You
          </h3>
          {access.canAccessPage('customer.local-discovery') && (
            <Link
              href="/participant/local-discovery"
              className="text-orange-600 font-bold text-xs uppercase hover:underline flex items-center gap-0.5"
            >
              Open Map
            </Link>
          )}
        </div>
        {isDealsLoading ? (
          <Skeleton className="h-24 w-full rounded-3xl bg-gray-200" />
        ) : nearbyDeals.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-gray-200 bg-white p-10 text-center">
            <MapPin className="h-8 w-8 text-gray-300" />
            <p className="font-semibold text-gray-600">
              No nearby offers available
            </p>
            <p className="text-xs text-gray-400">
              Discover local deals in the Marketplace Hub.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {nearbyDeals.map((deal) => (
              <Link
                key={deal.id}
                href={`/deals/${deal.id}`}
                className="bg-white rounded-3xl border border-gray-200 p-4 flex gap-4 items-center group hover:bg-gray-50 hover:border-primary/20 transition-all shadow-sm"
              >
                <div className="w-20 h-20 rounded-2xl overflow-hidden flex-shrink-0 border border-gray-100 bg-gray-50">
                  {deal.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      className="w-full h-full object-cover"
                      src={deal.imageUrl}
                      alt={deal.title}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <Store className="h-7 w-7 text-gray-300" />
                    </div>
                  )}
                </div>
                <div className="flex-grow min-w-0">
                  <h4 className="font-bold text-base text-gray-900 truncate">
                    {deal.title}
                  </h4>
                  <p className="text-gray-500 text-xs mt-0.5 truncate">
                    {deal.business?.name}
                    {deal.category?.name ? ` • ${deal.category.name}` : ''}
                  </p>
                  {(deal.location || deal.business?.address) && (
                    <p className="text-gray-400 text-xs mt-1 flex items-center gap-1 truncate">
                      <MapPin className="h-3 w-3 shrink-0" />
                      {deal.location || deal.business?.address}
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
      <CustomerBottomNav />
    </div>
  );
}
