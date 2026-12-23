'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  User,
  Mail,
  Bell,
  LogOut,
  ChevronRight,
  Gift,
  Copy,
  Activity,
  ArrowLeft,
  Check,
  Loader2,
} from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { useParams, useRouter } from 'next/navigation';
import {
  useGetParticipantProfile,
  useGetParticipantGlobalBalance,
} from '@/services/customer-campaigns/hook';
import { useGetParticipantProgression } from '@/services/progression/hook';
import { useAdminParticipantDetails } from '@/services/admin/hook';
import { useLogout } from '@/services/auth/hook';
import { toast } from 'sonner';
import { useDashboardAccessOptional } from '@/context/DashboardAccessContext';
import { format } from 'date-fns';

export default function SettingsContent({ isAdmin = false }: { isAdmin?: boolean }) {
  const router = useRouter();
  const params = useParams();
  const adminParticipantId = isAdmin ? String(params?.id ?? '') : '';
  const access = useDashboardAccessOptional();
  const canAccess = (pageKey: string) => (access ? access.canAccessPage(pageKey) : true);

  const { data: profile } = useGetParticipantProfile();
  const { data: balance } = useGetParticipantGlobalBalance();
  const { data: progression } = useGetParticipantProgression();
  const { data: adminUser } = useAdminParticipantDetails(adminParticipantId);
  const { mutate: logoutMutation, isPending: isLoggingOut } = useLogout();

  const [copied, setCopied] = useState(false);

  const userName = (isAdmin ? adminUser?.name : profile?.name) || 'Member';
  const userEmail = (isAdmin ? adminUser?.email : profile?.email) || '—';
  const globalPoints = isAdmin
    ? adminUser?.globalTotalPoints
    : (balance?.globalTotalPoints ?? profile?.globalTotalPoints);
  const tierName =
    (isAdmin ? adminUser?.badgeLevel : undefined) ||
    progression?.currentBadge?.name ||
    profile?.customerBadge ||
    profile?.customer_badge ||
    'Member';
  const memberSince = isAdmin ? adminUser?.joinedDate : profile?.createdAt || profile?.created_at;
  const uniqueCode = isAdmin ? undefined : profile?.uniqueCode;
  const referralLink = uniqueCode ? `https://mcom.io/ref/${uniqueCode}` : null;
  const membershipLabel =
    tierName.trim().toLowerCase() === 'member' ? 'Member' : `${tierName} Member`;

  const initials = userName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  let memberSinceLabel = '—';
  if (memberSince) {
    const date = new Date(memberSince);
    if (!isNaN(date.getTime())) {
      memberSinceLabel = format(date, 'MMM yyyy');
    }
  }

  const handleCopyCode = () => {
    if (!uniqueCode) {
      toast.error('Referral code unavailable');
      return;
    }
    void navigator.clipboard
      .writeText(uniqueCode)
      .then(() => {
        setCopied(true);
        toast.success('Referral code copied!');
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {
        toast.error('Unable to copy referral code. Please copy it manually.');
      });
  };

  const handleLogout = () => {
    logoutMutation(undefined, {
      onSuccess: () => {
        toast.success('Signed out successfully.');
        router.replace('/login');
      },
      onError: () => {
        router.replace('/login');
      },
    });
  };

  return (
    <div className="min-h-screen bg-[#f9fafb] text-gray-800 pb-20 sm:pb-32 pt-2 sm:pt-4 px-2 sm:px-4 max-w-md md:max-w-6xl mx-auto font-sans">
      {/* TopAppBar Section */}
      <header className="flex items-center justify-between w-full py-2 sm:py-4 border-b border-gray-200 bg-transparent">
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={() => router.push(isAdmin ? `/admin/users/consumer/${adminParticipantId}/wallet` : '/participant')}
            className="w-10 h-10 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-500 hover:bg-gray-50 hover:text-orange-600 active:scale-95 transition-all shadow-sm shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="w-10 h-10 rounded-full border-2 border-orange-500 overflow-hidden">
            <Avatar className="h-full w-full">
              <AvatarFallback className="bg-orange-100 text-orange-600 font-bold">
                {initials || 'ME'}
              </AvatarFallback>
            </Avatar>
          </div>
          <span className="font-extrabold text-lg text-gray-900">
            {membershipLabel}
          </span>
        </div>
      </header>

      <main className="pt-6 grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
        {/* Left Column on Desktop */}
        <div className="space-y-6">
          {/* Profile Hero Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white border border-gray-200 rounded-2xl p-6 flex flex-col items-center text-center shadow-md"
          >
            <div className="relative mb-4">
              <div className="w-24 h-24 rounded-full border-4 border-orange-500 p-1 overflow-hidden bg-gray-50">
                <Avatar className="w-full h-full">
                  <AvatarFallback className="bg-orange-100 text-orange-600 text-2xl font-bold">
                    {initials || 'ME'}
                  </AvatarFallback>
                </Avatar>
              </div>
            </div>

            <h2 className="text-xl font-extrabold text-gray-900 mb-1">
              {userName}
            </h2>
            <p className="text-sm text-gray-500 mb-4">
              Member since {memberSinceLabel}
            </p>

            <div className="flex gap-3 w-full">
              {canAccess('customer.progression') && (
                <>
                  <div
                    onClick={() => router.push('/participant/progression')}
                    className="flex-1 bg-gray-50 rounded-xl p-3 border border-gray-200 cursor-pointer hover:bg-gray-100 transition-colors"
                  >
                    <span className="text-[10px] text-gray-500 block uppercase tracking-widest mb-1">
                      Points
                    </span>
                    <span className="text-xl font-extrabold text-orange-600">
                      {(globalPoints ?? 0).toLocaleString()}
                    </span>
                  </div>
                  <div
                    onClick={() => router.push('/participant/progression')}
                    className="flex-1 bg-gray-50 rounded-xl p-3 border border-gray-200 cursor-pointer hover:bg-gray-100 transition-colors"
                  >
                    <span className="text-[10px] text-gray-500 block uppercase tracking-widest mb-1">
                      Tier
                    </span>
                    <span className="text-lg font-extrabold text-green-600">
                      {tierName}
                    </span>
                  </div>
                </>
              )}
            </div>
          </motion.div>

          {/* Referral Code Card */}
          {uniqueCode && (
            <section>
              <div
                onClick={() => router.push('/refer')}
                className="bg-orange-50 border border-orange-200 text-orange-950 rounded-2xl p-5 flex items-center justify-between shadow-md cursor-pointer hover:bg-orange-100/60 transition-all"
              >
                <div className="space-y-1">
                  <h3 className="text-lg font-extrabold text-orange-900">
                    Invite &amp; Earn
                  </h3>
                  <p className="text-sm text-orange-800 font-medium">
                    Earn points when friends join.
                  </p>
                  <div className="mt-3 flex items-center bg-white rounded-xl px-4 py-2 border border-orange-200/60">
                    <code className="text-base font-black tracking-wider text-orange-700">
                      {uniqueCode}
                    </code>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopyCode();
                      }}
                      aria-label="Copy referral code"
                      className="ml-6 text-orange-600 hover:text-orange-800 active:scale-90 transition-transform"
                    >
                      {copied ? (
                        <Check className="w-4 h-4 text-green-600" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  {referralLink && (
                    <p className="text-[10px] text-orange-700/70 break-all pt-1">
                      {referralLink}
                    </p>
                  )}
                </div>
                <div className="hidden sm:block text-orange-600/40">
                  <Gift className="w-12 h-12" />
                </div>
              </div>
            </section>
          )}
        </div>

        {/* Right Column on Desktop */}
        <div className="space-y-6">
          {/* Section: Personal Information */}
          <section className="space-y-3">
            <h3 className="text-lg font-bold text-gray-900 px-1">
              Personal Account
            </h3>
            <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden divide-y divide-gray-100 shadow-sm">
              <div className="flex items-center justify-between p-4">
                <div className="flex items-center gap-3">
                  <User className="w-5 h-5 text-orange-600" />
                  <div>
                    <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider">
                      Full Name
                    </p>
                    <p className="text-sm font-semibold text-gray-800">{userName}</p>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between p-4">
                <div className="flex items-center gap-3">
                  <Mail className="w-5 h-5 text-orange-600" />
                  <div>
                    <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider">
                      Email Address
                    </p>
                    <p className="text-sm font-semibold text-gray-800">{userEmail}</p>
                  </div>
                </div>
              </div>
              {canAccess('customer.activity') && (
                <button
                  type="button"
                  onClick={() => router.push('/participant/activity')}
                  className="w-full text-left flex items-center justify-between p-4 hover:bg-gray-50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <Activity className="w-5 h-5 text-orange-600" />
                    <div>
                      <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider">
                        Activity History
                      </p>
                      <p className="text-sm font-semibold text-gray-800">
                        View points logs, redemptions &amp; scans
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-400" />
                </button>
              )}
              {!isAdmin && (
                <button
                  type="button"
                  onClick={() => router.push('/refer')}
                  className="w-full text-left flex items-center justify-between p-4 hover:bg-gray-50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <Gift className="w-5 h-5 text-orange-600" />
                    <div>
                      <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider">
                        Referral Hub
                      </p>
                      <p className="text-sm font-semibold text-gray-800">
                        Invite friends &amp; track invites
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-400" />
                </button>
              )}
              {canAccess('customer.notifications') && (
                <button
                  type="button"
                  onClick={() => router.push('/participant/notifications')}
                  className="w-full text-left flex items-center justify-between p-4 hover:bg-gray-50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <Bell className="w-5 h-5 text-orange-600" />
                    <div>
                      <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider">
                        Notification Center
                      </p>
                      <p className="text-sm font-semibold text-gray-800">
                        System updates &amp; rewards alerts
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-400" />
                </button>
              )}
            </div>
          </section>

          {/* Sign Out */}
          <section>
            <div className="bg-white border border-red-100 rounded-2xl overflow-hidden shadow-sm">
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="w-full flex items-center justify-between p-4 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-60"
              >
                <div className="flex items-center gap-3 text-red-600">
                  {isLoggingOut ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <LogOut className="w-5 h-5" />
                  )}
                  <p className="text-sm font-semibold">
                    {isLoggingOut ? 'Signing out...' : 'Sign Out of Account'}
                  </p>
                </div>
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
