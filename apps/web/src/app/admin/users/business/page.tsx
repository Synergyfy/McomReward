'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { UserDataTable } from '@/components/admin/users/UserDataTable';
import { createBusinessColumns } from '@/components/admin/users/columns';
import { BusinessUser, ConsumerUser } from '@/services/admin/types';
import { useAdminBusinesses } from '@/services/admin/hook';
import { Loader2, ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSearchParams } from 'next/navigation';
import { useGuide } from '@/context/GuideContext';
import { Suspense, useEffect } from 'react';
import { useImpersonation } from '@/context/ImpersonationContext';
import { useQueryClient } from '@tanstack/react-query';
import api from '@/services/api';
import { getAccessToken } from '@/lib/auth-cookies';
import { toast } from 'sonner';

function getAdminIdFromToken(): string {
  try {
    const token = getAccessToken();
    if (!token) return 'admin';
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.sub || payload.id || payload.adminId || 'admin';
  } catch {
    return 'admin';
  }
}

function BusinessUsersContent() {
  const router = useRouter();
  const { startImpersonation } = useImpersonation();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [suspendingId, setSuspendingId] = useState<string | null>(null);
  const { data: response, isLoading, isError, refetch } = useAdminBusinesses(page, limit);

  const searchParams = useSearchParams();
  const shouldStartTour = searchParams.get('tour') === 'true';
  const { startGuide } = useGuide();

  useEffect(() => {
    if (shouldStartTour) {
        startGuide('STAFF');
    }
  }, [shouldStartTour, startGuide]);

  // Map API data to BusinessUser type
  const businessUsers: BusinessUser[] = response?.data.map((business) => ({
    id: business.id,
    name: business.name,
    email: business.email,
    tier: business.tier || '-', // Handle null tier
    sector: business.sector,
    referralCapacity: business.referralCapacity || 0,
    activityStatus: (business.activityStatus as 'Active' | 'Disabled') || 'Active',
    campaignsCreated: business.campaignsCreated || 0, // Default to 0 if missing
    rewardsAttached: business.rewardsAttached || 0, // Default to 0 if missing
    pointsBalance: business.pointsBalance,
    memberSince: new Date(business.memberSince),
    isSuperBusiness: business.isSuperBusiness === true,
  })) || [];

  const handleUpdateUser = (updatedUser: BusinessUser | ConsumerUser) => {
    console.log('Update user', updatedUser);
  };

  const handleDeleteUser = (userId: string, userType: 'business' | 'consumer') => {
    console.log('Delete user', userId);
  };

  const handleAdjustUserPoints = (userId: string, userType: 'business' | 'consumer', amount: number, reason: string) => {
    console.log('Adjust points', userId, amount, reason);
  };

  const handleSuspendUser = async (userId: string, userType: 'business' | 'consumer') => {
    if (userType !== 'business') {
      toast.info('Suspension is currently supported for business accounts only.');
      return;
    }
    if (!confirm('Suspend / toggle-disable this business?')) return;
    setSuspendingId(userId);
    try {
      await api.patch(`/admin/businesses/${userId}/disable`);
      toast.success('Business suspension toggled.');
      queryClient.invalidateQueries({ queryKey: ['admin-businesses'] });
      refetch();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to suspend business.');
    } finally {
      setSuspendingId(null);
    }
  };

  const handleViewDetails = (userId: string) => {
    router.push(`/admin/users/business/${userId}`);
  };

  const handleToggleSuperBusiness = async (
    businessId: string,
    isSuperBusiness: boolean
  ) => {
    try {
      await api.patch(`/admin/businesses/${businessId}/super-business`, {
        isSuperBusiness,
      });
      toast.success(
        isSuperBusiness
          ? 'Super Business privilege granted.'
          : 'Super Business privilege revoked.'
      );
      queryClient.invalidateQueries({ queryKey: ['admin-businesses'] });
      refetch();
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message ||
          'Failed to update Super Business privilege.'
      );
    }
  };

  const handleImpersonate = (businessId: string) => {
    startImpersonation(businessId, getAdminIdFromToken());
  };

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-gray-500" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-4 md:p-6 2xl:p-10">
        <div className="text-red-500">Error loading business users. Please try again later.</div>
      </div>
    );
  }

  const totalPages = response?.totalPages || 1;

  const renderPaginationItems = () => {
    const items = [];
    const maxVisiblePages = 5; // Adjust as needed
    const ellipsis = <MoreHorizontal className="h-4 w-4" />;

    if (totalPages <= maxVisiblePages + 2) {
      for (let i = 1; i <= totalPages; i++) {
        items.push(
          <Button
            key={i}
            variant={page === i ? "default" : "outline"}
            size="icon"
            className="w-8 h-8"
            onClick={() => setPage(i)}
          >
            {i}
          </Button>
        );
      }
    } else {
      // Always show first page
      items.push(
        <Button
          key={1}
          variant={page === 1 ? "default" : "outline"}
          size="icon"
          className="w-8 h-8"
          onClick={() => setPage(1)}
        >
          1
        </Button>
      );

      if (page > 3) {
        items.push(<div key="start-ellipsis" className="flex items-center justify-center w-8 h-8 text-muted-foreground">{ellipsis}</div>);
      }

      const startPage = Math.max(2, page - 1);
      const endPage = Math.min(totalPages - 1, page + 1);

      for (let i = startPage; i <= endPage; i++) {
        items.push(
          <Button
            key={i}
            variant={page === i ? "default" : "outline"}
            size="icon"
            className="w-8 h-8"
            onClick={() => setPage(i)}
          >
            {i}
          </Button>
        );
      }

      if (page < totalPages - 2) {
        items.push(<div key="end-ellipsis" className="flex items-center justify-center w-8 h-8 text-muted-foreground">{ellipsis}</div>);
      }

      // Always show last page
      items.push(
        <Button
          key={totalPages}
          variant={page === totalPages ? "default" : "outline"}
          size="icon"
          className="w-8 h-8"
          onClick={() => setPage(totalPages)}
        >
          {totalPages}
        </Button>
      );
    }

    return items;
  };


  return (
    <div className="p-4 md:p-6 2xl:p-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Business Owners Management</h1>
        <p className="text-gray-600 mt-1">Monitor and manage all business accounts on the platform.</p>
      </div>
      <div className="p-6 border rounded-lg bg-white shadow-sm flex flex-col min-h-[600px]">
        <h2 className="text-xl font-semibold mb-4">Business User Data Table</h2>
        <div className="flex-grow" id="business-table">
          <UserDataTable
            columns={createBusinessColumns}
            data={businessUsers}
            onUpdateUser={handleUpdateUser}
            onDeleteUser={handleDeleteUser}
            onAdjustUserPoints={handleAdjustUserPoints}
            onSuspendUser={handleSuspendUser}
            onToggleSuperBusiness={handleToggleSuperBusiness}
            onViewDetails={handleViewDetails}
            onImpersonate={handleImpersonate}
            router={router}
          />
        </div>

        {/* Pagination Controls */}
        <div className="flex items-center justify-between mt-4 border-t pt-4">
          <div className="text-sm text-gray-500">
            Showing {((page - 1) * limit) + 1} to {Math.min(page * limit, response?.total || 0)} of {response?.total || 0} entries
          </div>
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="icon"
              className="w-8 h-8"
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>

            <div className="flex items-center space-x-1">
              {renderPaginationItems()}
            </div>

            <Button
              variant="outline"
              size="icon"
              className="w-8 h-8"
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminBusinessUsersPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <BusinessUsersContent />
    </Suspense>
  );
}
