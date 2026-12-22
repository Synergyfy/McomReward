'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Crown,
  KeyRound,
  Minus,
  Rocket,
  Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AdminPlan } from '@/services/admin/plans';
import type { AccessPassPlan } from '@/services/admin/access-passes';
import {
  formatTierLevelName,
  getActivePlanVariants,
} from '@/lib/plan-variants';

interface PlanVariantSelectorProps {
  plans: AdminPlan[];
  selectedVariantIds: string[];
  onChange: (variantIds: string[]) => void;
  isLoading?: boolean;
  emptyMessage?: string;
  className?: string;
  maxHeightClassName?: string;
  columns?: 1 | 2;
  accessPasses?: AccessPassPlan[];
  selectedAccessPassIds?: string[];
  onAccessPassChange?: (accessPassIds: string[]) => void;
  accessPassesLoading?: boolean;
}

const TIER_STYLES: Record<
  string,
  {
    icon: React.ComponentType<{ className?: string }>;
    selectedClass: string;
  }
> = {
  STANDARD: {
    icon: Zap,
    selectedClass:
      'border-orange-500 bg-orange-500 text-white shadow-sm shadow-orange-200',
  },
  PRO: {
    icon: Rocket,
    selectedClass:
      'border-blue-600 bg-blue-600 text-white shadow-sm shadow-blue-200',
  },
  PRO_PLUS: {
    icon: Crown,
    selectedClass:
      'border-amber-500 bg-amber-500 text-white shadow-sm shadow-amber-200',
  },
};

const DEFAULT_TIER_STYLE = {
  icon: Zap,
  selectedClass: 'border-slate-700 bg-slate-700 text-white shadow-sm',
};

function SelectionBox({
  state,
  onClick,
  disabled,
  label,
}: {
  state: 'all' | 'some' | 'none';
  onClick: () => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={state === 'all' ? true : state === 'some' ? 'mixed' : false}
      aria-label={label}
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      className={cn(
        'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-all',
        state === 'none'
          ? 'border-gray-300 bg-white hover:border-blue-400'
          : 'border-blue-600 bg-blue-600 text-white',
        disabled && 'cursor-not-allowed opacity-50',
      )}
    >
      {state === 'all' && <Check className="h-3.5 w-3.5 stroke-[3]" />}
      {state === 'some' && <Minus className="h-3.5 w-3.5 stroke-[3]" />}
    </button>
  );
}

function SectionLabel({
  children,
  icon: Icon,
}: {
  children: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
      {Icon && <Icon className="h-3.5 w-3.5" />}
      {children}
    </div>
  );
}

/**
 * Grouped plan → variant picker with optional access pass targeting.
 *
 * Each plan is a card; selecting the plan reveals its variants as tier chips
 * (Standard / Pro / Pro+). Access passes have no variants and are rendered as
 * standalone selectable cards. Only IDs are emitted to the caller.
 */
export function PlanVariantSelector({
  plans,
  selectedVariantIds,
  onChange,
  isLoading = false,
  emptyMessage = 'No plans available.',
  className,
  maxHeightClassName = 'max-h-80',
  columns = 1,
  accessPasses,
  selectedAccessPassIds = [],
  onAccessPassChange,
  accessPassesLoading = false,
}: PlanVariantSelectorProps) {
  const [expandedPlanIds, setExpandedPlanIds] = useState<string[]>([]);

  const activePlans = useMemo(
    () =>
      (plans || [])
        .filter((plan) => plan.isActive !== false)
        .map((plan) => ({ plan, variants: getActivePlanVariants(plan) })),
    [plans],
  );

  const activeAccessPasses = useMemo(
    () =>
      (accessPasses || []).filter((accessPass) => accessPass.isActive !== false),
    [accessPasses],
  );

  const selectedSet = useMemo(
    () => new Set(selectedVariantIds || []),
    [selectedVariantIds],
  );

  const selectedAccessPassSet = useMemo(
    () => new Set(selectedAccessPassIds || []),
    [selectedAccessPassIds],
  );

  const showAccessPasses = accessPasses !== undefined;
  const gridClass = cn(
    'grid gap-3',
    columns === 2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1',
  );

  const toggleExpanded = (planId: string) => {
    setExpandedPlanIds((prev) =>
      prev.includes(planId)
        ? prev.filter((id) => id !== planId)
        : [...prev, planId],
    );
  };

  const togglePlan = (planId: string, variantIds: string[]) => {
    if (variantIds.length === 0) return;

    const allSelected = variantIds.every((id) => selectedSet.has(id));
    if (allSelected) {
      const removeSet = new Set(variantIds);
      onChange(selectedVariantIds.filter((id) => !removeSet.has(id)));
      return;
    }

    const next = new Set(selectedVariantIds);
    variantIds.forEach((id) => next.add(id));
    onChange(Array.from(next));
    setExpandedPlanIds((prev) =>
      prev.includes(planId) ? prev : [...prev, planId],
    );
  };

  const toggleVariant = (variantId: string) => {
    if (selectedSet.has(variantId)) {
      onChange(selectedVariantIds.filter((id) => id !== variantId));
    } else {
      onChange([...selectedVariantIds, variantId]);
    }
  };

  const toggleAccessPass = (accessPassId: string) => {
    if (!onAccessPassChange) return;
    if (selectedAccessPassSet.has(accessPassId)) {
      onAccessPassChange(
        selectedAccessPassIds.filter((id) => id !== accessPassId),
      );
    } else {
      onAccessPassChange([...selectedAccessPassIds, accessPassId]);
    }
  };

  const loading = isLoading || accessPassesLoading;

  if (loading) {
    return (
      <div
        className={cn(
          'flex items-center justify-center rounded-xl border border-dashed border-gray-200 bg-gray-50/60 p-6 text-sm text-muted-foreground',
          className,
        )}
      >
        Loading targets...
      </div>
    );
  }

  if (activePlans.length === 0 && activeAccessPasses.length === 0) {
    return (
      <div
        className={cn(
          'flex items-center justify-center rounded-xl border border-dashed border-gray-200 bg-gray-50/60 p-6 text-sm text-muted-foreground',
          className,
        )}
      >
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className={cn('overflow-y-auto pr-0.5', maxHeightClassName, className)}>
      <div className="space-y-4">
        {activePlans.length > 0 && (
          <section>
            {showAccessPasses && (
              <SectionLabel>Plans &amp; Variants</SectionLabel>
            )}
            <div className={gridClass}>
              {activePlans.map(({ plan, variants }) => {
                const variantIds = variants.map((variant) => variant.id);
                const selectedInPlan = variantIds.filter((id) =>
                  selectedSet.has(id),
                );
                const selectionState: 'all' | 'some' | 'none' =
                  variantIds.length > 0 &&
                  selectedInPlan.length === variantIds.length
                    ? 'all'
                    : selectedInPlan.length > 0
                      ? 'some'
                      : 'none';
                const isExpanded =
                  expandedPlanIds.includes(plan.id) ||
                  selectedInPlan.length > 0;

                return (
                  <div
                    key={plan.id}
                    className={cn(
                      'overflow-hidden rounded-xl border bg-white transition-all',
                      selectionState === 'none'
                        ? 'border-gray-200 hover:border-gray-300 hover:shadow-sm'
                        : 'border-blue-300 bg-blue-50/30 shadow-sm ring-1 ring-blue-100',
                    )}
                  >
                    <div className="flex items-start gap-3 p-3">
                      <SelectionBox
                        state={selectionState}
                        disabled={variantIds.length === 0}
                        onClick={() => togglePlan(plan.id, variantIds)}
                        label={`Select all variants of ${plan.name}`}
                      />
                      <button
                        type="button"
                        onClick={() => toggleExpanded(plan.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-gray-900">
                            {plan.name}
                          </span>
                          <span className="flex shrink-0 items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600">
                            {selectedInPlan.length}/{variantIds.length}
                            <ChevronDown
                              className={cn(
                                'h-3.5 w-3.5 transition-transform',
                                isExpanded && 'rotate-180',
                              )}
                            />
                          </span>
                        </div>
                        {plan.description && (
                          <p className="mt-0.5 line-clamp-1 text-xs text-gray-500">
                            {plan.description}
                          </p>
                        )}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="px-3 pb-3 pl-11">
                        {variants.length === 0 ? (
                          <p className="text-xs text-muted-foreground">
                            No active variants for this plan.
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {variants.map((variant) => {
                              const tierName = variant.tierLevel?.name || '';
                              const tierStyle =
                                TIER_STYLES[tierName] || DEFAULT_TIER_STYLE;
                              const TierIcon = tierStyle.icon;
                              const isSelected = selectedSet.has(variant.id);
                              const durationLabel =
                                variant.tierLevel?.isCalendarYear
                                  ? '1 year'
                                  : variant.tierLevel?.durationDays
                                    ? `${variant.tierLevel.durationDays} days`
                                    : undefined;

                              return (
                                <button
                                  type="button"
                                  key={variant.id}
                                  onClick={() => toggleVariant(variant.id)}
                                  aria-pressed={isSelected}
                                  title={
                                    durationLabel
                                      ? `${formatTierLevelName(tierName)} · ${durationLabel}`
                                      : formatTierLevelName(tierName)
                                  }
                                  className={cn(
                                    'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all',
                                    isSelected
                                      ? tierStyle.selectedClass
                                      : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:bg-gray-50 hover:text-gray-900',
                                  )}
                                >
                                  <TierIcon className="h-3.5 w-3.5" />
                                  <span>{formatTierLevelName(tierName)}</span>
                                  {isSelected && (
                                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {showAccessPasses && activeAccessPasses.length > 0 && (
          <section>
            <SectionLabel icon={KeyRound}>Access Passes</SectionLabel>
            <div className={gridClass}>
              {activeAccessPasses.map((accessPass) => {
                const isSelected = selectedAccessPassSet.has(accessPass.id);
                return (
                  <div
                    role="button"
                    tabIndex={0}
                    key={accessPass.id}
                    onClick={() => toggleAccessPass(accessPass.id)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        toggleAccessPass(accessPass.id);
                      }
                    }}
                    aria-pressed={isSelected}
                    className={cn(
                      'flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2',
                      isSelected
                        ? 'border-violet-300 bg-violet-50/40 shadow-sm ring-1 ring-violet-100'
                        : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm',
                    )}
                  >
                    <SelectionBox
                      state={isSelected ? 'all' : 'none'}
                      onClick={() => toggleAccessPass(accessPass.id)}
                      label={`Select access pass ${accessPass.name}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <KeyRound className="h-3.5 w-3.5 shrink-0 text-violet-600" />
                          <span className="truncate text-sm font-semibold text-gray-900">
                            {accessPass.name}
                          </span>
                        </span>
                        <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600">
                          {accessPass.durationDays} days
                        </span>
                      </div>
                      {accessPass.description && (
                        <p className="mt-0.5 line-clamp-1 text-xs text-gray-500">
                          {accessPass.description}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

export default PlanVariantSelector;
