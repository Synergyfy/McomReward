'use client';

import React, { useState } from 'react';
import { useGetAvailableStampPackages } from '@/services/business-stamp-rewards/hook-stamp-packages';
import { StampPackage } from '@/services/business-stamp-rewards/types-stamp-packages';
import { Sparkles, ShoppingCart, Star, Info } from 'lucide-react';
import LoadingSpinner from '@/components/ui/Loading';
import { Button } from '@/components/ui/button';
import BuyStampPackageModal from '@/components/pricing/BuyStampPackageModal';

const DashboardStampPackages: React.FC = () => {
  const { data: stampPackages, isLoading, isError } =
    useGetAvailableStampPackages();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState<StampPackage | null>(
    null,
  );

  const handleBuyClick = (pkg: StampPackage) => {
    setSelectedPackage(pkg);
    setIsModalOpen(true);
  };

  const handlePurchaseSuccess = () => {
    setIsModalOpen(false);
    setSelectedPackage(null);
  };

  if (isLoading) {
    return <LoadingSpinner />;
  }

  if (isError) {
    return (
      <div className="text-center py-8 text-red-500">
        Error loading stamp packages. Please try again later.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Star className="h-5 w-5 text-primary" />
            <h2 className="text-2xl font-bold text-foreground">
              Stamp Packages
            </h2>
          </div>
          <p className="text-sm text-foreground/70">
            Purchase additional stamps to reward your customers and keep stamp
            campaigns running.
          </p>
        </div>
      </div>

      {stampPackages && stampPackages.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {stampPackages.map((pkg, index) => {
            const isPopular = index === 1;
            const isPremium = index === stampPackages.length - 1;

            return (
              <div
                key={pkg.id}
                className={`relative rounded-xl border-2 p-6 transition-all duration-300 hover:shadow-lg ${
                  isPopular
                    ? 'border-primary bg-primary/5'
                    : isPremium
                      ? 'border-purple-500/30 bg-gradient-to-br from-purple-50/50 to-indigo-50/50 dark:from-purple-950/10 dark:to-indigo-950/10'
                      : 'border-border bg-card'
                }`}
              >
                {isPopular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-primary text-primary-foreground text-xs font-bold">
                      <Sparkles className="h-3 w-3" />
                      POPULAR
                    </span>
                  </div>
                )}

                {isPremium && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-xs font-bold">
                      <Sparkles className="h-3 w-3" />
                      BEST VALUE
                    </span>
                  </div>
                )}

                <div className="space-y-4">
                  <div>
                    <div
                      className={`inline-flex items-center justify-center w-12 h-12 rounded-xl mb-3 ${
                        isPopular
                          ? 'bg-primary/20'
                          : isPremium
                            ? 'bg-gradient-to-br from-purple-500/20 to-indigo-500/20'
                            : 'bg-primary/10'
                      }`}
                    >
                      <Star
                        className={`h-6 w-6 ${
                          isPopular
                            ? 'text-primary'
                            : isPremium
                              ? 'text-purple-600'
                              : 'text-primary/70'
                        }`}
                      />
                    </div>
                    <h3 className="text-xl font-bold text-foreground">
                      {pkg.name}
                    </h3>
                    {pkg.description && (
                      <p className="text-sm text-foreground/60 mt-1">
                        {pkg.description}
                      </p>
                    )}
                  </div>

                  <div className="py-4 border-y border-border/50">
                    <div className="flex items-baseline gap-2">
                      <span className="text-4xl font-extrabold text-primary">
                        {pkg.stamps.toLocaleString()}
                      </span>
                      <span className="text-sm font-medium text-foreground/60">
                        stamps
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-baseline gap-1">
                      <span className="text-3xl font-bold text-foreground">
                        £{Number(pkg.price).toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 p-2 rounded-lg text-xs bg-muted text-foreground/60">
                      <Info className="h-3 w-3 flex-shrink-0" />
                      <span>
                        £
                        {((Number(pkg.price) / pkg.stamps) * 1000).toFixed(2)}{' '}
                        per 1k stamps
                      </span>
                    </div>
                  </div>

                  <Button
                    onClick={() => handleBuyClick(pkg)}
                    className="w-full"
                  >
                    <ShoppingCart className="h-4 w-4 mr-2" />
                    Purchase Package
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-12 bg-muted/30 rounded-xl border-2 border-dashed border-border">
          <Star className="h-12 w-12 text-foreground/40 mx-auto mb-3" />
          <h3 className="text-lg font-semibold text-foreground mb-1">
            No Stamp Packages Available
          </h3>
          <p className="text-sm text-foreground/60">
            Stamp packages will be available soon. Check back later.
          </p>
        </div>
      )}

      <BuyStampPackageModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedPackage(null);
        }}
        stampPackage={selectedPackage}
        onPurchaseSuccess={handlePurchaseSuccess}
      />
    </div>
  );
};

export default DashboardStampPackages;
