'use client';

import { CustomerBottomNav } from '@/components/dashboard-access/CustomerBottomNav';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useGetParticipantProgression } from '@/services/progression/hook';
import { useGetParticipantProfile } from '@/services/customer-campaigns/hook';
import {
  Loader2,
  Rocket,
  ShieldAlert,
  CheckCircle2,
  Lock,
  Check,
  Star,
  Award,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';

export default function CustomerProgressionPage() {
  const router = useRouter();
  const { data: progression, isLoading, isError } = useGetParticipantProgression();
  const { data: profile } = useGetParticipantProfile();

  const [strokeOffset, setStrokeOffset] = useState(276.46);

  const totalPoints = progression?.currentPoints ?? 0;
  const currentBadge = progression?.currentBadge ?? null;
  const nextBadge = progression?.nextBadge ?? null;
  const milestones = [...(progression?.allBadges ?? [])].sort(
    (a, b) => a.minPoints - b.minPoints,
  );
  const hasBadges = milestones.length > 0;
  const currentBadgeName =
    currentBadge?.name ||
    profile?.customerBadge ||
    profile?.customer_badge ||
    'Member';

  const nextPoints = nextBadge?.minPoints ?? progression?.pointsNeeded ?? 0;
  const progressPercent = !hasBadges
    ? 0
    : nextBadge
      ? (progression?.progressPercentage ?? 0)
      : currentBadge
        ? 100
        : 0;

  const userName = profile?.name;
  const initials = userName
    ? userName
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : '';

  useEffect(() => {
    const circumference = 276.46;
    const offset = circumference - (progressPercent / 100) * circumference;
    setStrokeOffset(offset);
  }, [progressPercent]);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-[#f9fafb] text-gray-550">
        <div className="relative">
          <Loader2 className="h-12 w-12 animate-spin text-orange-500 opacity-20" />
          <Rocket className="h-6 w-6 text-orange-500 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-bounce" />
        </div>
        <p className="mt-6 font-bold text-gray-400 animate-pulse tracking-widest uppercase text-xs">
          Synchronizing Journey...
        </p>
      </div>
    );
  }

  if (isError || !progression) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-[#f9fafb] text-gray-800 text-center px-6">
        <div className="bg-red-500/10 p-6 rounded-3xl mb-6 border border-red-500/20">
          <ShieldAlert className="h-10 w-10 text-red-500" />
        </div>
        <h2 className="text-2xl font-black text-gray-900 mb-2">
          Connection Interrupted
        </h2>
        <p className="text-gray-500 max-w-sm mx-auto mb-8 bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
          We couldn&apos;t retrieve your progression data.
        </p>
        <Button
          onClick={() => window.location.reload()}
          className="bg-orange-650 hover:bg-orange-700 text-white font-bold px-8 py-6 rounded-2xl shadow-lg transition-all hover:scale-105"
        >
          Try Reconnecting
        </Button>
      </div>
    );
  }

  const memberLabel =
    currentBadgeName.trim().toLowerCase() === 'member'
      ? 'Member'
      : `${currentBadgeName} Member`;
  const benefits = currentBadge?.benefits ?? [];

  return (
    <div className="min-h-screen bg-[#f9fafb] text-gray-800 pb-32 pt-4 px-4 max-w-md mx-auto font-sans relative">
      {/* Top App Bar */}
      <header className="flex items-center justify-between w-full py-4 border-b border-gray-200 bg-[#f9fafb] sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div
            onClick={() => router.push('/participant/settings')}
            className="w-10 h-10 rounded-full border-2 border-orange-500 overflow-hidden cursor-pointer active:scale-95 duration-200 transition-transform"
          >
            <Avatar className="h-full w-full">
              <AvatarFallback className="bg-orange-100 text-orange-600 font-bold">
                {initials || 'ME'}
              </AvatarFallback>
            </Avatar>
          </div>
          <span className="font-extrabold text-lg text-gray-900">
            {memberLabel}
          </span>
        </div>
      </header>

      <main className="pt-6 space-y-6">
        {/* Hero: Status Section */}
        <section className="relative overflow-hidden rounded-2xl bg-white border border-gray-200 p-6 space-y-4 shadow-md">
          <div className="relative z-10 flex flex-col items-center text-center">
            <div className="w-32 h-32 relative flex items-center justify-center">
              <svg
                className="w-full h-full transform -rotate-90"
                viewBox="0 0 100 100"
              >
                <circle
                  className="text-gray-100"
                  cx="50"
                  cy="50"
                  fill="transparent"
                  r="44"
                  stroke="currentColor"
                  strokeWidth="6"
                />
                <circle
                  className="text-orange-500 transition-all duration-500"
                  cx="50"
                  cy="50"
                  fill="transparent"
                  r="44"
                  stroke="currentColor"
                  strokeWidth="6"
                  strokeDasharray="276.46"
                  strokeDashoffset={strokeOffset}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <Star className="w-12 h-12 text-orange-500 fill-current" />
              </div>
            </div>
            <div className="mt-4">
              <h2 className="text-2xl font-extrabold text-orange-600 tracking-wider uppercase">
                {currentBadgeName} TIER
              </h2>
              {nextBadge ? (
                <p className="text-sm text-gray-500 font-semibold mt-1">
                  {totalPoints.toLocaleString()} /{' '}
                  {nextPoints.toLocaleString()} pts to {nextBadge.name}
                </p>
              ) : currentBadge ? (
                <p className="text-sm text-gray-500 font-semibold mt-1">
                  {totalPoints.toLocaleString()} pts • Top tier reached
                </p>
              ) : (
                <p className="text-sm text-gray-500 font-semibold mt-1">
                  {totalPoints.toLocaleString()} pts • No badge tiers configured
                  yet
                </p>
              )}
            </div>
            {hasBadges && (
              <div className="w-full mt-6 space-y-2">
                <div className="flex justify-between text-[10px] font-bold text-gray-500 uppercase tracking-widest">
                  <span>{currentBadgeName}</span>
                  <span className="text-orange-500">
                    {nextBadge ? nextBadge.name : 'Max'}
                  </span>
                </div>
                <div className="h-3 w-full bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-orange-400 to-orange-600 rounded-full transition-all duration-500"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Your Benefits Section */}
        <section className="space-y-3">
          <h3 className="text-base font-bold text-gray-900 px-1">
            Your Active Benefits
          </h3>
          <div className="grid grid-cols-1 gap-3">
            {benefits.map((benefit, idx) => (
              <div
                key={idx}
                className="flex items-center p-4 bg-white rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors shadow-sm"
              >
                <div className="w-12 h-12 rounded-lg bg-orange-50 flex items-center justify-center mr-4 shrink-0 text-orange-655">
                  <Award className="w-6 h-6 text-orange-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-gray-800 truncate">
                    {benefit}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Active benefit at {currentBadgeName} tier
                  </p>
                </div>
                <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
              </div>
            ))}

            {benefits.length === 0 && (
              <div className="p-4 bg-white opacity-70 rounded-xl border border-dashed border-gray-200 text-sm text-gray-500">
                No active benefits are configured for your current tier yet.
              </div>
            )}

            {/* Locked Next Badge Preview */}
            {nextBadge && nextBadge.benefits && nextBadge.benefits.length > 0 && (
              <div className="flex items-center p-4 bg-white opacity-60 rounded-xl border border-gray-200">
                <div className="w-12 h-12 rounded-lg bg-gray-50 flex items-center justify-center mr-4 shrink-0 text-gray-400">
                  <Lock className="w-6 h-6" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-gray-400 truncate">
                    {nextBadge.benefits[0]}
                  </p>
                  <p className="text-xs text-gray-450 mt-0.5">
                    Available at {nextBadge.name} Tier
                  </p>
                </div>
                <Lock className="w-5 h-5 text-gray-400 shrink-0" />
              </div>
            )}
          </div>
        </section>

        {/* Milestone Progress Timeline */}
        {milestones.length > 0 && (
          <section className="space-y-3">
            <h3 className="text-base font-bold text-gray-900 px-1">
              Milestone Progress
            </h3>
            <div className="relative pl-2 space-y-6">
              <div className="absolute left-[27px] top-4 bottom-4 w-1 bg-gray-200 rounded-full z-0" />

              {milestones.map((badge) => {
                const isReached = badge.minPoints <= totalPoints;
                const isCurrent = badge.id === currentBadge?.id;
                return (
                  <div
                    key={badge.id}
                    className="relative flex items-start gap-4 z-10"
                  >
                    {isReached ? (
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 border-4 border-white flex items-center justify-center shadow-md shrink-0">
                        <Check className="w-4 h-4 text-white stroke-[3]" />
                      </div>
                    ) : isCurrent ? (
                      <div className="w-10 h-10 rounded-full bg-white border-4 border-orange-500 flex items-center justify-center shadow-md shrink-0">
                        <Award className="w-4 h-4 text-orange-500" />
                      </div>
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-gray-50 border-4 border-gray-200 flex items-center justify-center shrink-0 opacity-50">
                        <Lock className="w-4 h-4 text-gray-400" />
                      </div>
                    )}
                    <div
                      className={`flex-1 pt-1 ${
                        isCurrent ? '' : isReached ? '' : 'opacity-50'
                      }`}
                    >
                      <p
                        className={`text-sm font-bold ${
                          isReached ? 'text-orange-600' : 'text-gray-800'
                        }`}
                      >
                        {badge.name} · {badge.minPoints.toLocaleString()} Points
                      </p>
                      {isCurrent && (
                        <div className="mt-2 h-1 w-32 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-orange-500"
                            style={{ width: `${progressPercent}%` }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Subscription / Navigation Controls */}
        <section className="space-y-3 pb-8">
          <button
            onClick={() => router.push('/participant/settings')}
            className="w-full bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-bold py-4 rounded-2xl shadow-md active:scale-[0.98] transition-all duration-200 text-sm uppercase tracking-wider"
          >
            View Profile &amp; Preferences
          </button>
          <Link
            href="/terms"
            className="block text-center font-semibold text-xs text-gray-550 hover:underline"
          >
            View Terms &amp; Conditions
          </Link>
        </section>
      </main>
      <CustomerBottomNav />
    </div>
  );
}
