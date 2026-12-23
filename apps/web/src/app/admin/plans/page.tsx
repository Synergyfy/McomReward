'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Plus,
  Layers,
  Zap,
  Rocket,
  Crown,
  CheckCircle2,
  XCircle,
  Tag,
  Loader2,
  Calendar,
  AlertCircle,
  ChevronRight,
  TrendingUp,
  Sliders,
  Pencil,
  Trash2,
  GripVertical,
} from 'lucide-react';
import {
  useGetAdminPlans,
  useAddVariantPrice,
  useDeletePlan,
  useGetPlanOrderMode,
  useSetPlanOrderMode,
  useReorderPlans,
  AdminPlan,
  AdminPlanVariant,
  PlanOrderMode,
} from '@/services/admin/plans';
import { sortPlanVariantsByTier } from '@/lib/plan-variants';
import { toast } from 'sonner';

const ORDER_OPTIONS: {
  value: PlanOrderMode;
  label: string;
  hint: string;
}[] = [
  {
    value: 'price_asc',
    label: 'Standard price: lowest to highest',
    hint: 'Plans are sorted by each plan’s Standard (90-day) price, lowest first everywhere plans are fetched.',
  },
  {
    value: 'created_at',
    label: 'Created date: newest first',
    hint: 'Newest created plans appear first everywhere plans are fetched.',
  },
  {
    value: 'updated_at',
    label: 'Updated date: recently updated first',
    hint: 'Most recently updated plans appear first everywhere plans are fetched.',
  },
  {
    value: 'custom',
    label: 'Custom order (drag plans)',
    hint: 'Drag plans using the handle to set the order shown on the public page and everywhere MCOM Rewards plans are fetched.',
  },
];

export default function AdminPlansListPage() {
  const { data: plans, isLoading, error } = useGetAdminPlans();
  const { mutateAsync: addPrice, isPending: isAddingPrice } = useAddVariantPrice();
  const { mutateAsync: deletePlan, isPending: isDeletingPlan } = useDeletePlan();
  const { data: orderMode = 'custom', isLoading: isLoadingOrderMode } = useGetPlanOrderMode();
  const { mutateAsync: setOrderMode, isPending: isSavingOrderMode } = useSetPlanOrderMode();
  const { mutateAsync: reorderPlans, isPending: isReorderingPlans } = useReorderPlans();

  const orderedPlans = plans ?? [];
  const isOrderBusy = isSavingOrderMode || isReorderingPlans;
  const activeOrderOption =
    ORDER_OPTIONS.find((option) => option.value === orderMode) ??
    ORDER_OPTIONS[ORDER_OPTIONS.length - 1];

  const [draggedPlanId, setDraggedPlanId] = useState<string | null>(null);
  const [dragOverPlanId, setDragOverPlanId] = useState<string | null>(null);

  const handleOrderModeChange = async (mode: PlanOrderMode) => {
    if (mode === orderMode || isOrderBusy) return;
    try {
      if (mode === 'custom') {
        const currentIds = orderedPlans.map((plan) => plan.id);
        if (currentIds.length > 0) {
          await reorderPlans(currentIds);
        } else {
          await setOrderMode('custom');
        }
      } else {
        await setOrderMode(mode);
      }
      toast.success('Plan display order updated.');
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || 'Failed to update plan display order.'
      );
    }
  };

  const handleReorderDrop = async (sourceId: string, targetId: string) => {
    if (
      orderMode !== 'custom' ||
      isOrderBusy ||
      !sourceId ||
      sourceId === targetId
    ) {
      return;
    }
    const currentIds = orderedPlans.map((plan) => plan.id);
    const from = currentIds.indexOf(sourceId);
    const to = currentIds.indexOf(targetId);
    if (from === -1 || to === -1) return;

    const nextIds = [...currentIds];
    const [movedId] = nextIds.splice(from, 1);
    nextIds.splice(to, 0, movedId);
    setDraggedPlanId(null);
    setDragOverPlanId(null);

    try {
      await reorderPlans(nextIds);
      toast.success('Plan order saved.');
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || 'Failed to save custom plan order.'
      );
    }
  };

  const formatCreatedAt = (value?: string | null) => {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString();
  };

  const [selectedVariant, setSelectedVariant] = useState<AdminPlanVariant | null>(null);
  const [newPriceAmount, setNewPriceAmount] = useState<string>('');
  const [isPriceModalOpen, setIsPriceModalOpen] = useState(false);

  const [planToDelete, setPlanToDelete] = useState<AdminPlan | null>(null);

  const handleConfirmDelete = async () => {
    if (!planToDelete) return;

    try {
      await deletePlan(planToDelete.id);
      toast.success(
        `Plan "${planToDelete.name}" was deleted (deactivated). You can restore it from Edit.`
      );
      setPlanToDelete(null);
    } catch (err: unknown) {
      const response = err as { response?: { data?: { message?: string | string[] } } };
      const rawMessage = response?.response?.data?.message;
      toast.error(
        Array.isArray(rawMessage)
          ? rawMessage.join(', ')
          : rawMessage || 'Failed to delete plan. Please try again.'
      );
    }
  };

  const handleOpenPriceModal = (variant: AdminPlanVariant) => {
    setSelectedVariant(variant);
    const activePrice = variant.prices?.find((p) => p.isActive) || variant.prices?.[0];
    setNewPriceAmount(activePrice ? String(activePrice.amount) : '');
    setIsPriceModalOpen(true);
  };

  const handleSavePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVariant || !newPriceAmount) return;

    const amountNum = parseFloat(newPriceAmount);
    if (isNaN(amountNum) || amountNum < 0) {
      toast.error('Please enter a valid positive price amount');
      return;
    }

    try {
      await addPrice({
        variantId: selectedVariant.id,
        amount: amountNum,
        currency: 'GBP',
      });
      toast.success('Versioned price updated successfully! Previous price archived.');
      setIsPriceModalOpen(false);
      setSelectedVariant(null);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update price');
    }
  };

  const getTierIcon = (name?: string) => {
    switch (name) {
      case 'PRO_PLUS':
      case 'PRO+':
        return <Crown className="w-4 h-4 text-amber-500" />;
      case 'PRO':
        return <Rocket className="w-4 h-4 text-blue-500" />;
      default:
        return <Zap className="w-4 h-4 text-orange-500" />;
    }
  };

  const getTierBadge = (name?: string) => {
    switch (name) {
      case 'PRO_PLUS':
      case 'PRO+':
        return 'bg-amber-100 text-amber-800 border-amber-300';
      case 'PRO':
        return 'bg-blue-100 text-blue-800 border-blue-300';
      default:
        return 'bg-orange-100 text-orange-800 border-orange-300';
    }
  };

  return (
    <div className="p-6 md:p-8 space-y-8 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <Layers className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-black text-gray-900">Plans & Tiers Management</h1>
          </div>
          <p className="text-sm text-gray-500 mt-1">
            Manage unified commercial plan families. Each plan contains atomic 90d, 180d, and 1-year variants with versioned immutable pricing.
          </p>
        </div>

        <Link
          href="/admin/plans/new"
          className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm font-bold px-5 py-3 rounded-xl shadow-sm hover:shadow transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Create New Plan</span>
        </Link>
      </div>

      {/* Plan Display Order Control */}
      <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Sliders className="w-4 h-4 text-blue-600" />
            <h2 className="text-sm font-black text-gray-900">Plan display order</h2>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-100">
              Applies everywhere
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-1 max-w-2xl">{activeOrderOption.hint}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <label htmlFor="plan-order-mode" className="text-xs font-semibold text-gray-500">
            Order by
          </label>
          <select
            id="plan-order-mode"
            value={orderMode}
            disabled={isLoading || isLoadingOrderMode || isOrderBusy || orderedPlans.length === 0}
            onChange={(e) => void handleOrderModeChange(e.target.value as PlanOrderMode)}
            className="px-3 py-2 border border-gray-200 rounded-lg text-xs font-semibold bg-white text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
          >
            {ORDER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {isOrderBusy && <span className="text-xs text-gray-400">Saving…</span>}
        </div>
      </div>

      {/* Plans List */}
      {isLoading ? (
        <div className="py-24 flex flex-col items-center justify-center text-gray-500 space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          <span className="text-sm font-medium">Loading commercial plans...</span>
        </div>
      ) : error ? (
        <div className="p-6 bg-red-50 border border-red-200 rounded-2xl text-red-700 text-sm">
          Failed to load plans. Please verify database connectivity.
        </div>
      ) : orderedPlans.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-gray-200 shadow-sm space-y-4 max-w-lg mx-auto">
          <Layers className="w-12 h-12 text-gray-400 mx-auto" />
          <div>
            <h3 className="text-lg font-bold text-gray-900">No Plans Configured Yet</h3>
            <p className="text-sm text-gray-500 mt-1">
              Create your first plan family to allow businesses to subscribe across Standard, Pro, and Pro+ commitment levels.
            </p>
          </div>
          <Link
            href="/admin/plans/new"
            className="inline-flex items-center gap-2 bg-blue-600 text-white text-sm font-bold px-4 py-2.5 rounded-xl shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Create Plan</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          {orderedPlans.map((plan: AdminPlan) => {
            const isDropTarget =
              orderMode === 'custom' &&
              Boolean(draggedPlanId) &&
              dragOverPlanId === plan.id &&
              draggedPlanId !== plan.id;

            return (
            <motion.div
              key={plan.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              onDragOver={(e) => {
                if (orderMode !== 'custom' || !draggedPlanId || draggedPlanId === plan.id) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                setDragOverPlanId(plan.id);
              }}
              onDragLeave={() => {
                if (dragOverPlanId === plan.id) setDragOverPlanId(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (orderMode !== 'custom') return;
                const sourceId = draggedPlanId || e.dataTransfer.getData('text/plain');
                if (sourceId) void handleReorderDrop(sourceId, plan.id);
              }}
              className={`bg-white rounded-2xl border shadow-sm overflow-hidden transition-all ${
                isDropTarget ? 'border-blue-400 ring-2 ring-blue-100' : 'border-gray-200'
              }`}
            >
              {/* Plan Family Header */}
              <div className="p-6 bg-slate-50/80 border-b border-gray-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <div className="flex items-center gap-3">
                    {orderMode === 'custom' && (
                      <span
                        draggable={!isOrderBusy}
                        onDragStart={(e) => {
                          e.stopPropagation();
                          setDraggedPlanId(plan.id);
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', plan.id);
                        }}
                        onDragEnd={() => {
                          setDraggedPlanId(null);
                          setDragOverPlanId(null);
                        }}
                        title="Drag to reorder plan"
                        aria-label={`Drag ${plan.name} to reorder`}
                        className={`inline-flex items-center justify-center w-7 h-8 -ml-2 shrink-0 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 ${
                          isOrderBusy
                            ? 'cursor-not-allowed opacity-50'
                            : 'cursor-grab active:cursor-grabbing'
                        }`}
                      >
                        <GripVertical className="w-4 h-4" />
                      </span>
                    )}
                    <h2 className="text-xl font-extrabold text-gray-900">{plan.name}</h2>
                    <span className="text-xs bg-slate-200 text-slate-700 font-mono px-2 py-0.5 rounded-md">
                      {plan.slug}
                    </span>
                    {plan.isActive ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-gray-600 bg-gray-100 border border-gray-300 px-2.5 py-0.5 rounded-full">
                        <XCircle className="w-3.5 h-3.5" />
                        Inactive
                      </span>
                    )}
                  </div>
                  {plan.description && (
                    <p className="text-sm text-gray-600 mt-1">{plan.description}</p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <span className="text-xs text-gray-500 font-medium">
                    Created {formatCreatedAt(plan.createdAt)}
                  </span>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/admin/plans/${plan.id}/edit`}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-3 py-1.5 rounded-lg transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => setPlanToDelete(plan)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 px-3 py-1.5 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              </div>

              {/* 3 Side-by-Side Variants Grid */}
              <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6 bg-white">
                {sortPlanVariantsByTier(plan.variants || []).map((variant: AdminPlanVariant) => {
                  const activePrice = variant.prices?.find((p) => p.isActive) || variant.prices?.[0];
                  const tierName = variant.tierLevel?.name || 'STANDARD';
                  const label =
                    tierName === 'PRO_PLUS'
                      ? 'Pro+ (1 Year)'
                      : tierName === 'PRO'
                      ? 'Pro (180 Days)'
                      : 'Standard (90 Days)';

                  return (
                    <div
                      key={variant.id}
                      className="border border-gray-200 rounded-xl p-5 flex flex-col justify-between bg-slate-50/30 hover:border-blue-300 transition-all space-y-4"
                    >
                      <div>
                        {/* Variant Header */}
                        <div className="flex justify-between items-center mb-3">
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-lg border ${getTierBadge(
                              tierName
                            )}`}
                          >
                            {getTierIcon(tierName)}
                            <span>{label}</span>
                          </span>

                          <button
                            onClick={() => handleOpenPriceModal(variant)}
                            className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-bold bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded-md transition-colors"
                          >
                            <TrendingUp className="w-3.5 h-3.5" />
                            <span>Reprice</span>
                          </button>
                        </div>

                        {/* Price */}
                        <div className="my-2">
                          <span className="text-3xl font-black text-gray-900">
                            £{Number(activePrice?.amount || 0).toFixed(2)}
                          </span>
                          <span className="text-xs text-gray-500 ml-1.5 font-medium">
                            / {variant.tierLevel?.isCalendarYear ? '1 year' : `${variant.tierLevel?.durationDays || 90} days`}
                          </span>
                        </div>

                        {/* Features List */}
                        <div className="mt-4 space-y-2">
                          <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                            Features & Benefits
                          </div>
                          {variant.features && variant.features.length > 0 ? (
                            <ul className="space-y-1.5 text-xs text-gray-600">
                              {variant.features.slice(0, 4).map((f, idx) => (
                                <li key={idx} className="flex items-start gap-1.5">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                  <span>{f}</span>
                                </li>
                              ))}
                              {variant.features.length > 4 && (
                                <li className="text-[11px] text-gray-400 italic">
                                  +{variant.features.length - 4} more benefits
                                </li>
                              )}
                            </ul>
                          ) : (
                            <div className="text-xs text-gray-400 italic">No features listed</div>
                          )}
                        </div>

                        {/* Quotas & Flags Summary */}
                        <div className="mt-4 pt-3 border-t border-gray-200/60 text-xs text-gray-600 space-y-1">
                          <div className="flex justify-between">
                            <span className="text-gray-500">Max Campaigns:</span>
                            <span className="font-bold">
                              {variant.configuration?.quotas?.maxActiveCampaigns === -1
                                ? 'Unlimited'
                                : variant.configuration?.quotas?.maxActiveCampaigns ?? 'N/A'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-500">Monthly Points:</span>
                            <span className="font-bold">
                              {variant.configuration?.quotas?.monthlyPointsAllowance ?? 'N/A'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-500">Advanced Analytics:</span>
                            <span className="font-bold">
                              {variant.configuration?.featureFlags?.hasAccessToAdvancedAnalytics
                                ? 'Yes'
                                : 'No'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Price History Tag */}
                      <div className="pt-2 border-t border-gray-100 flex justify-between items-center text-[11px] text-gray-400">
                        <span>Price ID: {activePrice?.id?.slice(0, 8)}...</span>
                        <span>{variant.prices?.length || 1} price revision(s)</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
            );
          })}
        </div>
      )}

      {/* Versioned Repricing Modal */}
      {isPriceModalOpen && selectedVariant && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 border border-gray-100 space-y-5"
          >
            <div>
              <h3 className="text-lg font-black text-gray-900">
                Update Variant Price (Immutable)
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                Creating a new price retires the existing active price row for future subscribers, while preserving historical snapshots for current members.
              </p>
            </div>

            <form onSubmit={handleSavePrice} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                  New Price (£ GBP)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-gray-500">
                    £
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={newPriceAmount}
                    onChange={(e) => setNewPriceAmount(e.target.value)}
                    placeholder="49.99"
                    className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 font-bold text-gray-900"
                  />
                </div>
              </div>

              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <span>
                  This change is effective immediately for new checkouts. Existing subscribed businesses will remain on their current price snapshot until renewal.
                </span>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPriceModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAddingPrice}
                  className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 transition-all flex items-center gap-2 disabled:opacity-50"
                >
                  {isAddingPrice && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Save New Price</span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {planToDelete && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 border border-gray-100 space-y-5"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-plan-title"
          >
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-red-50 text-red-600 border border-red-100">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 id="delete-plan-title" className="text-lg font-black text-gray-900">
                  Delete “{planToDelete.name}”?
                </h3>
                <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                  This performs a soft delete by deactivating the plan. It immediately disappears
                  from checkout, but the plan, its three variants and all pricing/history are kept.
                  It will stay in this admin list marked as <span className="font-semibold">Inactive</span>{' '}
                  so you can restore it later via Edit.
                </p>
              </div>
            </div>

            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>
                Existing subscribers keep their access and billing history. You can restore the plan
                anytime by editing it and switching visibility back on.
              </span>
            </div>

            <div className="flex justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setPlanToDelete(null)}
                disabled={isDeletingPlan}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-100 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeletingPlan}
                className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-red-600 hover:bg-red-700 active:bg-red-800 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isDeletingPlan ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                <span>{isDeletingPlan ? 'Deleting...' : 'Delete plan'}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
