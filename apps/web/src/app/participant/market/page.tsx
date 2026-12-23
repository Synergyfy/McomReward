'use client';

import { CustomerBottomNav } from '@/components/dashboard-access/CustomerBottomNav';
import { useDashboardAccess } from '@/context/DashboardAccessContext';
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  Gift,
  Store,
  MapPin,
  Award,
  Percent,
  ChevronRight,
  Tag,
} from 'lucide-react';
import { useGetPublicDeals } from '@/services/deals/hook';
import { useGetCategories } from '@/services/wishlist/hook';
import { Skeleton } from '@/components/ui/skeleton';

export default function MarketplaceHub() {
  const access = useDashboardAccess();
  const [searchQuery, setSearchQuery] = useState('');
  const { data: dealsData, isLoading: isDealsLoading } = useGetPublicDeals({
    page: 1,
    limit: 20,
  });
  const { data: categoriesData, isLoading: isCategoriesLoading } =
    useGetCategories();

  const mainCategories = [
    {
      title: 'Brand Partners',
      description: 'Earn points at partner brands',
      icon: Store,
      color: 'bg-blue-50 text-blue-600 border-blue-100',
      link: '/participant/partner-rewards',
    },
    {
      title: 'Local Shops',
      description: 'Discover businesses near you',
      icon: MapPin,
      color: 'bg-green-50 text-green-600 border-green-100',
      link: '/participant/local-discovery',
    },
    {
      title: 'Points Rewards',
      description: 'Redeem points for rewards',
      icon: Award,
      color: 'bg-purple-50 text-purple-600 border-purple-100',
      link: '/participant/redemption',
    },
    {
      title: 'Hot Deals',
      description: 'Limited-time offers and promos',
      icon: Percent,
      color: 'bg-red-50 text-red-600 border-red-100',
      link: '/deals',
    },
  ];

  const deals = useMemo(
    () => (dealsData?.data ?? []).filter((deal) => deal.isActive !== false),
    [dealsData],
  );
  const categories = categoriesData ?? [];
  const query = searchQuery.trim().toLowerCase();

  const visibleCategories = mainCategories.filter(
    (category) =>
      (category.link !== '/participant/local-discovery' ||
        access.canAccessPage('customer.local-discovery')) &&
      (!query ||
        category.title.toLowerCase().includes(query) ||
        category.description.toLowerCase().includes(query)),
  );

  const matchingCategories = categories.filter(
    (category) => !query || category.name.toLowerCase().includes(query),
  );

  const matchingDeals = deals.filter((deal) => {
    if (!query) return true;
    return (
      deal.title.toLowerCase().includes(query) ||
      (deal.description || '').toLowerCase().includes(query) ||
      (deal.business?.name || '').toLowerCase().includes(query) ||
      (deal.category?.name || '').toLowerCase().includes(query)
    );
  });

  const nearbyDeals = matchingDeals.filter(
    (deal) => deal.location || deal.business?.address,
  );
  const hasResults =
    visibleCategories.length > 0 ||
    matchingCategories.length > 0 ||
    matchingDeals.length > 0;

  return (
    <div className="text-gray-800 pb-32 max-w-6xl mx-auto space-y-6">
      {/* Search Bar */}
      <div className="relative max-w-md">
        <input
          type="text"
          placeholder="Search offers, brands, categories, or deals..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-white border border-gray-200 rounded-2xl py-3.5 pl-12 pr-4 text-sm font-semibold focus:outline-none focus:border-orange-500 transition-all shadow-sm"
        />
        <Search className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
      </div>

      {query && !hasResults && (
        <div className="rounded-3xl border border-dashed border-gray-200 bg-white p-12 text-center">
          <p className="font-semibold text-gray-700">
            No results for “{searchQuery}”
          </p>
          <p className="mt-1 text-xs text-gray-400">
            Try a different brand, category, or offer name.
          </p>
        </div>
      )}

      {/* Main Categories Bento Grid */}
      {visibleCategories.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-extrabold text-gray-900 tracking-tight">
            Explore Categories
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {visibleCategories.map((cat) => {
              const Icon = cat.icon;
              return (
                <Link
                  key={cat.link}
                  href={cat.link}
                  className="flex items-center p-5 bg-white rounded-3xl border border-gray-200 shadow-sm hover:shadow-md hover:border-orange-500/20 transition-all duration-300 group"
                >
                  <div
                    className={`w-12 h-12 rounded-2xl ${cat.color} flex items-center justify-center mr-4 shrink-0 border`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-bold text-gray-900 group-hover:text-orange-600 transition-colors">
                      {cat.title}
                    </h3>
                    <p className="text-[11px] text-gray-400 mt-0.5 truncate">
                      {cat.description}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-orange-500 transition-colors ml-2" />
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Real Categories */}
      {(isCategoriesLoading || matchingCategories.length > 0) && (
        <section className="space-y-4">
          <h2 className="text-lg font-extrabold text-gray-900 tracking-tight">
            Browse by Category
          </h2>
          {isCategoriesLoading ? (
            <div className="flex gap-2">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-9 w-28 rounded-full bg-gray-200" />
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {matchingCategories.map((category) => (
                <Link
                  key={category.id}
                  href="/deals"
                  className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-2 text-xs font-bold text-gray-600 shadow-sm transition-colors hover:border-orange-500/30 hover:text-orange-600"
                >
                  <Tag className="h-3.5 w-3.5" />
                  {category.name}
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Featured Offers */}
      <section className="space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="text-lg font-extrabold text-gray-900 tracking-tight">
            {query ? 'Matching Offers' : 'Featured Offers'}
          </h2>
          <Link
            href="/deals"
            className="text-orange-600 font-bold text-xs uppercase hover:underline flex items-center gap-0.5"
          >
            See All <ChevronRight size={12} />
          </Link>
        </div>
        {isDealsLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[1, 2].map((i) => (
              <Skeleton key={i} className="h-44 rounded-3xl bg-gray-200" />
            ))}
          </div>
        ) : matchingDeals.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-gray-200 bg-white p-10 text-center">
            <Gift className="mx-auto mb-3 h-8 w-8 text-gray-300" />
            <p className="font-semibold text-gray-600">
              {query ? 'No matching offers' : 'No live offers yet'}
            </p>
            <p className="mt-1 text-xs text-gray-400">
              {query
                ? 'Try another search term.'
                : 'Offers published by businesses will appear here.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {matchingDeals.slice(0, 6).map((deal) => (
              <Link
                key={deal.id}
                href={`/deals/${deal.id}`}
                className="flex-shrink-0 h-44 rounded-3xl bg-white border border-gray-200 relative overflow-hidden group shadow-sm cursor-pointer transition-transform hover:-translate-y-0.5"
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
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent"></div>
                <div className="absolute bottom-0 left-0 p-5 w-full flex justify-between items-end">
                  <div className="min-w-0">
                    <span className="bg-orange-600 text-white px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider mb-2 inline-block">
                      {deal.isReward
                        ? 'Reward'
                        : (deal.type || 'Offer').replace(/_/g, ' ')}
                    </span>
                    <h4 className="font-bold text-base text-white truncate">
                      {deal.title}
                    </h4>
                    <p className="text-[11px] font-medium text-gray-200 truncate">
                      {deal.business?.name}
                      {deal.category?.name ? ` • ${deal.category.name}` : ''}
                    </p>
                  </div>
                  <div className="bg-white/20 backdrop-blur-md rounded-full p-2 text-white group-hover:bg-orange-600 transition-colors shrink-0">
                    <ChevronRight size={16} />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Nearby Preview */}
      {access.canAccessPage('customer.local-discovery') &&
        nearbyDeals.length > 0 && (
          <section className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-extrabold text-gray-900 tracking-tight">
                Near You
              </h2>
              <Link
                href="/participant/local-discovery"
                className="text-orange-600 font-bold text-xs uppercase hover:underline flex items-center gap-0.5"
              >
                Open Map <ChevronRight size={12} />
              </Link>
            </div>
            <Link
              href={`/deals/${nearbyDeals[0].id}`}
              className="bg-white rounded-3xl border border-gray-200 p-4 flex gap-4 items-center group cursor-pointer hover:bg-gray-50 hover:border-orange-500/20 transition-all shadow-sm"
            >
              <div className="w-16 h-16 rounded-2xl overflow-hidden flex-shrink-0 border border-gray-100 bg-gray-50">
                {nearbyDeals[0].imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    className="w-full h-full object-cover"
                    src={nearbyDeals[0].imageUrl}
                    alt={nearbyDeals[0].title}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <Store className="h-6 w-6 text-gray-300" />
                  </div>
                )}
              </div>
              <div className="flex-grow min-w-0">
                <h4 className="font-bold text-sm text-gray-900 truncate">
                  {nearbyDeals[0].title}
                </h4>
                <p className="text-gray-500 text-xs mt-0.5 truncate">
                  {nearbyDeals[0].business?.name}
                  {nearbyDeals[0].category?.name
                    ? ` • ${nearbyDeals[0].category.name}`
                    : ''}
                </p>
                <p className="text-gray-400 text-xs mt-1 flex items-center gap-1 truncate">
                  <MapPin className="h-3 w-3 shrink-0" />
                  {nearbyDeals[0].location ||
                    nearbyDeals[0].business?.address}
                </p>
              </div>
            </Link>
          </section>
        )}
      <CustomerBottomNav />
    </div>
  );
}
