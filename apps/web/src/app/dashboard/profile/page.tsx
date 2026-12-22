'use client';

import React from 'react';
import {
  Building2,
  CalendarDays,
  Clock,
  ExternalLink,
  Globe2,
  Link2,
  Loader2,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useGetBusinessProfile } from '@/services/business/hook';

function displayValue(value?: string | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : 'Not specified';
}

function externalHref(value?: string | null) {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function formatBusinessHours(value?: string | null) {
  const trimmed = value?.trim();
  if (!trimmed) return [];
  return trimmed
    .split(/\s*,\s*(?=[A-Z][a-z]+:)/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function InfoRow({
  icon: Icon,
  label,
  value,
  hint,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value?: string | null;
  hint?: string;
  children?: React.ReactNode;
}) {
  const fallback = !value?.trim();
  return (
    <div>
      <p className="mb-1.5 text-xs font-bold uppercase tracking-widest text-gray-400">
        {label}
      </p>
      {children ?? (
        <div className="flex items-start gap-2.5">
          <Icon className="mt-0.5 h-4 w-4 shrink-0 text-gray-300" />
          <span
            className={`text-sm ${
              fallback ? 'font-medium italic text-gray-400' : 'font-semibold text-gray-800'
            }`}
          >
            {displayValue(value)}
          </span>
        </div>
      )}
      {hint && <p className="mt-1.5 text-[11px] text-gray-400">{hint}</p>}
    </div>
  );
}

export default function BusinessProfilePage() {
  const { data: profile, isLoading, isError, isFetching, refetch } = useGetBusinessProfile();

  const centralHubBase = (
    process.env.NEXT_PUBLIC_CENTRAL_HUB_URL ||
    process.env.NEXT_PUBLIC_MCOM_SOLUTIONS_URL ||
    'http://localhost:3000'
  ).replace(/\/$/, '');
  const centralProfileUrl = `${centralHubBase}/dashboard/business-profile`;

  if (isLoading) {
    return (
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-center rounded-2xl border border-gray-200 bg-white px-6 py-20 shadow-sm">
        <Loader2 className="mb-3 h-8 w-8 animate-spin text-orange-500" />
        <p className="text-sm font-medium text-gray-500">Loading business profile...</p>
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <div className="mx-auto max-w-6xl rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        <p className="font-semibold">Could not load your business profile.</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          className="mt-4 rounded-xl border-red-200 bg-white text-red-700 hover:bg-red-100"
        >
          <RefreshCw className="h-4 w-4" />
          Try again
        </Button>
      </div>
    );
  }

  const businessHours = formatBusinessHours(profile.openingHours);
  const websiteHref = externalHref(profile.website);
  const logoUrl = profile.logoUrl || profile.profileImage;
  const bannerUrl = profile.bannerUrl || profile.banner;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 md:text-3xl">Business Profile</h1>
          <p className="mt-1 text-sm text-gray-500">
            Read-only view of your business details, synced automatically from MCOM Central Hub.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="h-9 gap-2 rounded-xl border-gray-200 bg-white"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            {isFetching ? 'Syncing...' : 'Refresh'}
          </Button>
          <Button
            asChild
            size="sm"
            className="h-9 gap-2 rounded-xl bg-orange-500 text-white hover:bg-orange-600"
          >
            <a href={centralProfileUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-4 w-4" />
              Edit in Central Hub
            </a>
          </Button>
        </div>
      </div>

      {/* Read-only notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-orange-200 bg-orange-50/70 px-4 py-3">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-orange-500" />
        <p className="text-xs leading-relaxed text-orange-900 sm:text-sm">
          Your business profile is managed in <strong>MCOM Central Hub</strong>. Updates made there
          automatically sync here. Profile editing is disabled in MCOM Rewards.
        </p>
      </div>

      {/* Identity card */}
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        {bannerUrl && (
          <div className="h-40 w-full overflow-hidden bg-gray-100 sm:h-52">
            <img src={bannerUrl} alt={`${profile.name || 'Business'} cover`} className="h-full w-full object-cover" />
          </div>
        )}
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-gray-200 bg-gray-50 shadow-sm">
            {logoUrl ? (
              <img src={logoUrl} alt={`${profile.name || 'Business'} logo`} className="h-full w-full bg-white object-contain p-1.5" />
            ) : (
              <Building2 className="h-8 w-8 text-orange-500" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-bold text-gray-900">{profile.name || 'Business Name'}</h2>
              {profile.businessType && (
                <span className="rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-orange-600">
                  {profile.businessType}
                </span>
              )}
            </div>
            {profile.description && (
              <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-gray-500">
                {profile.description}
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {profile.centralProfileSyncedAt ? (
                <>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <ShieldCheck className="h-3 w-3" />
                    Synced from Central Hub
                  </span>
                  <span className="text-xs text-gray-400">
                    Updated {new Date(profile.centralProfileSyncedAt).toLocaleString()}
                  </span>
                </>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                  Central Hub profile not synced
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Information cards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Business Information */}
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
          <h3 className="mb-6 flex items-center gap-2 text-base font-bold text-gray-900">
            <Building2 className="h-5 w-5 text-orange-500" />
            Business Information
          </h3>
          <div className="space-y-5">
            <InfoRow
              icon={Building2}
              label="Industry"
              value={profile.industry || profile.sector?.name}
            />
            <InfoRow
              icon={Tag}
              label="Category"
              value={profile.categoryLabel || profile.category?.name}
            />
            {(profile.subCategoryLabel || profile.subCategory?.name) && (
              <InfoRow
                icon={Tag}
                label="Subcategory"
                value={profile.subCategoryLabel || profile.subCategory?.name}
              />
            )}
            <InfoRow icon={Globe2} label="Country" value={profile.country} />

            <InfoRow
              icon={Clock}
              label="Business Hours"
              value={profile.openingHours}
            >
              {businessHours.length > 0 ? (
                <div className="space-y-1">
                  {businessHours.map((line) => (
                    <div key={line} className="flex items-start gap-2.5">
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-gray-300" />
                      <span className="text-sm font-semibold text-gray-800">{line}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-gray-300" />
                  <span className="text-sm font-medium italic text-gray-400">Not specified</span>
                </div>
              )}
            </InfoRow>

            <InfoRow
              icon={MapPin}
              label="Business Address"
              value={profile.address}
            />
            <InfoRow
              icon={MapPin}
              label="Postcode (UK only)"
              value={profile.postalCode}
              hint="Used to match you with nearby agents, consultants and account managers."
            />
          </div>
        </div>

        {/* Contact Details */}
        <div className="h-fit rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
          <h3 className="mb-6 flex items-center gap-2 text-base font-bold text-gray-900">
            <Phone className="h-5 w-5 text-orange-500" />
            Contact Details
          </h3>
          <div className="space-y-5">
            <InfoRow icon={Mail} label="Email Address" value={profile.email}>
              {profile.email ? (
                <a
                  href={`mailto:${profile.email}`}
                  className="flex items-start gap-2.5 text-sm font-semibold text-gray-800 hover:text-orange-600"
                >
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-gray-300" />
                  <span className="break-all">{profile.email}</span>
                </a>
              ) : (
                <div className="flex items-start gap-2.5">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-gray-300" />
                  <span className="text-sm font-medium italic text-gray-400">Not specified</span>
                </div>
              )}
            </InfoRow>

            <InfoRow icon={Phone} label="Phone Number" value={profile.phone}>
              {profile.phone ? (
                <a
                  href={`tel:${profile.phone}`}
                  className="flex items-start gap-2.5 text-sm font-semibold text-gray-800 hover:text-orange-600"
                >
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-gray-300" />
                  <span>{profile.phone}</span>
                </a>
              ) : (
                <div className="flex items-start gap-2.5">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-gray-300" />
                  <span className="text-sm font-medium italic text-gray-400">Not specified</span>
                </div>
              )}
            </InfoRow>

            <InfoRow icon={Link2} label="Website" value={profile.website}>
              {websiteHref ? (
                <a
                  href={websiteHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-2.5 text-sm font-semibold text-orange-600 hover:underline"
                >
                  <Link2 className="mt-0.5 h-4 w-4 shrink-0 text-gray-300" />
                  <span className="break-all">{profile.website}</span>
                  <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                </a>
              ) : (
                <div className="flex items-start gap-2.5">
                  <Link2 className="mt-0.5 h-4 w-4 shrink-0 text-gray-300" />
                  <span className="text-sm font-medium italic text-gray-400">Not specified</span>
                </div>
              )}
            </InfoRow>

            <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50/60 p-4">
              <p className="text-xs leading-relaxed text-gray-500">
                Need to change any of these details? Update your business profile in MCOM Central
                Hub and refresh this page.
              </p>
              <Button
                asChild
                variant="outline"
                size="sm"
                className="mt-3 rounded-xl border-orange-200 bg-white text-orange-600 hover:bg-orange-50"
              >
                <a href={centralProfileUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4" />
                  Open Central Hub profile
                </a>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex flex-col gap-2 px-1 text-xs text-gray-500 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5" />
          Joined{' '}
          {profile.createdAt
            ? new Date(profile.createdAt).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
              })
            : 'N/A'}
        </p>
        <p>Profile data syncs from MCOM Central Hub every time this page loads.</p>
      </div>
    </div>
  );
}
