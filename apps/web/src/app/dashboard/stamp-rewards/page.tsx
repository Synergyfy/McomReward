'use client';

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import {
    Stamp,
    Search,
    Gift,
    Users,
    BarChart3,
    Award,
    Plus,
    RefreshCw,
    Library,
    Zap,
    Star,
    Filter
} from 'lucide-react';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import LoadingSpinner from '@/components/ui/Loading';
import PointRewardCard from '@/components/dashboard/rewards/PointRewardCard';
import ClaimRewardModal from '@/components/dashboard/rewards/ClaimRewardModal';
import UnifiedViewCustomersModal from '@/components/dashboard/rewards/UnifiedViewCustomersModal';
import RewardTypeSelectionDialog from '@/components/dashboard/rewards/RewardTypeSelectionDialog';
import CreateRewardWizardModal from '@/components/dashboard/rewards/CreateRewardWizardModal';
import UnifiedRewardWizardModal from '@/components/admin/rewards/UnifiedRewardWizardModal';
import TierLimitModal from '@/components/dashboard/campaigns/TierLimitModal';
import PlanLimitNotice from '@/components/dashboard/shared/PlanLimitNotice';
import {
    useGetGeneralAnalytics,
} from '@/services/business-dashboard/hook';
import {
    useCreateBusinessReward,
    useGetBusinessRewards,
    useUpdateBusinessReward,
    useAddBusinessReward,
    useRemoveBusinessReward,
    useGetMallCatalog,
    useGetBusinessMallTemplates
} from '@/services/business-reward/hooks';
import { useBusinessCapabilities } from '@/hooks/use-business-capabilities';
import { Reward, BusinessReward, CreateBusinessRewardDto, RewardStatus } from '@/services/business-reward/types';
import { buildBusinessRewardPayload } from '@/services/business-reward/payload';
import {
    getRewardCardDetails,
    RewardLookups,
} from '@/components/dashboard/rewards/reward-details';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import { AxiosError } from 'axios';

type ActiveRewardFilter = 'all' | 'stamps' | 'points' | 'hybrid';

export default function BusinessStampRewardsPage() {
    const [searchTerm, setSearchTerm] = useState('');
    const [activeTab, setActiveTab] = useState('active');
    const [activeRewardFilter, setActiveRewardFilter] = useState<ActiveRewardFilter>('all');
    const [rewardToDeactivate, setRewardToDeactivate] = useState<string | null>(null);

    // New modal states for merged rewards functionality
    const [selectedRewardForView, setSelectedRewardForView] = useState<BusinessReward | null>(null);
    const [isViewCustomersModalOpen, setIsViewCustomersModalOpen] = useState(false);
    const [isClaimModalOpen, setIsClaimModalOpen] = useState(false);
    const [isRewardTypeSelectionOpen, setIsRewardTypeSelectionOpen] = useState(false);
    const [isCreatePointRewardModalOpen, setIsCreatePointRewardModalOpen] = useState(false);
    const [isCreateStampRewardModalOpen, setIsCreateStampRewardModalOpen] = useState(false);
    const [isTierLimitModalOpen, setIsTierLimitModalOpen] = useState(false);

    // Auto-open claim reward modal from query param
    useEffect(() => {
      const params = new URLSearchParams(window.location.search);
      if (params.get('action') === 'claimReward') {
        setIsClaimModalOpen(true);
      }
    }, []);
    const [tierLimitMessage, setTierLimitMessage] = useState('');
    const [editingReward, setEditingReward] = useState<Reward | null>(null);
    const [selectedTemplate, setSelectedTemplate] = useState<Reward | null>(null);
    const [editingBusinessRewardId, setEditingBusinessRewardId] = useState<string | null>(null);
    const [creationModes, setCreationModes] = useState<('point' | 'stamp')[]>(['point']);

    // Delete confirmation for point rewards
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [pointRewardToDelete, setPointRewardToDelete] = useState<BusinessReward | null>(null);

    // API hooks
    const { data: analytics } = useGetGeneralAnalytics();
    const { data: pointRewardsData, isLoading: isLoadingPointRewards, refetch: refetchPointRewards } = useGetBusinessRewards(1, 100);
    const { mutateAsync: createBusinessReward } = useCreateBusinessReward();
    const { mutate: updateBusinessReward } = useUpdateBusinessReward();
    const { mutateAsync: addBusinessReward } = useAddBusinessReward();
    const { mutate: removeBusinessReward, isPending: isDeletingReward } = useRemoveBusinessReward();
    const {
        isLoading: isLoadingCapabilities,
        canCreateRewardFromScratch,
        canUpdateReward,
        planLabel,
    } = useBusinessCapabilities();

    const pointRewards = pointRewardsData?.data || [];

    // ─── Mall details shown on each reward card ────────────────────────────
    // Only fetch the lookups actually needed by the rewards on this page.
    const templateKinds = useMemo(() => {
        let giftCards = false;
        let vouchers = false;
        let coupons = false;

        pointRewards.forEach((reward) => {
            const kind = reward.fulfilmentKind ?? reward.fulfilment_kind;
            const mallType = reward.mallRewardType ?? reward.mall_reward_type;
            const hasTemplate = Boolean(
                reward.fulfilmentTemplateId ?? reward.fulfilment_template_id,
            );
            if (!hasTemplate) return;

            if (kind === 'MALL_GIFT_CARD' || mallType === 'GIFT_CARD') {
                giftCards = true;
            } else if (kind === 'MALL_COUPON' || mallType === 'COUPON') {
                coupons = true;
            } else {
                vouchers = true;
            }
        });

        return { giftCards, vouchers, coupons };
    }, [pointRewards]);

    const needsMallCatalog = useMemo(
        () =>
            pointRewards.some((reward) => {
                const config =
                    reward.fulfilmentConfig ?? reward.fulfilment_config;
                return Boolean(
                    config?.scope?.productIds?.length ||
                        config?.scope?.serviceIds?.length ||
                        reward.mallTargetProductIds?.length ||
                        reward.mallTargetServiceIds?.length ||
                        reward.mall_target_product_ids?.length ||
                        reward.mall_target_service_ids?.length,
                );
            }),
        [pointRewards],
    );

    const { data: giftCardTemplates } = useGetBusinessMallTemplates(
        'gift-cards',
        templateKinds.giftCards,
    );
    const { data: voucherTemplates } = useGetBusinessMallTemplates(
        'vouchers',
        templateKinds.vouchers,
    );
    const { data: couponTemplates } = useGetBusinessMallTemplates(
        'coupons',
        templateKinds.coupons,
    );
    const { data: mallCatalog } = useGetMallCatalog(needsMallCatalog);

    const rewardLookups = useMemo<RewardLookups>(() => {
        const templateNames: Record<string, string> = {};
        [giftCardTemplates, voucherTemplates, couponTemplates].forEach(
            (response) => {
                (response?.templates ?? []).forEach((template) => {
                    if (!template.id) return;
                    templateNames[template.id] =
                        template.name ||
                        template.title ||
                        `Template ${template.id.slice(0, 8)}`;
                });
            },
        );

        const productNames: Record<string, string> = {};
        (mallCatalog?.products ?? []).forEach((product) => {
            productNames[product.id] = product.title;
        });

        const serviceNames: Record<string, string> = {};
        (mallCatalog?.services ?? []).forEach((service) => {
            serviceNames[service.id] = service.name;
        });

        return { templateNames, productNames, serviceNames };
    }, [giftCardTemplates, voucherTemplates, couponTemplates, mallCatalog]);

    // Combine counts for stats
    const totalActiveRewards = pointRewards.filter(r => !r.disabled).length;

    // Wizard-based rewards filtered by type
    // Hybrid rewards: have BOTH stamps and points enabled
    const wizardHybridRewards = useMemo(() => {
        return pointRewards.filter(r => {
            const hasStamps = r.isStampsEnabled === true || r.is_stamps_enabled === true || (Number(r.stampsRequired) > 0) || (Number(r.stamps_required) > 0);
            const hasPoints = r.isPointsEnabled === true || r.is_points_enabled === true || (Number(r.pointsRequired) > 0) || (Number(r.points_required) > 0) || (Number(r.pointRequired) > 0);
            return hasStamps && hasPoints;
        });
    }, [pointRewards]);

    // Stamp-only rewards (exclude hybrids)
    const wizardStampRewards = useMemo(() => {
        return pointRewards.filter(r => {
            const hasStamps = r.isStampsEnabled === true || r.is_stamps_enabled === true || (Number(r.stampsRequired) > 0) || (Number(r.stamps_required) > 0);
            const hasPoints = r.isPointsEnabled === true || r.is_points_enabled === true || (Number(r.pointsRequired) > 0) || (Number(r.points_required) > 0) || (Number(r.pointRequired) > 0);
            // Only stamps, not hybrid
            return hasStamps && !hasPoints;
        });
    }, [pointRewards]);

    // Point-only rewards (exclude hybrids)
    const wizardPointRewards = useMemo(() => {
        return pointRewards.filter(r => {
            const hasStamps = r.isStampsEnabled === true || r.is_stamps_enabled === true || (Number(r.stampsRequired) > 0) || (Number(r.stamps_required) > 0);
            const hasPoints = r.isPointsEnabled === true || r.is_points_enabled === true || (Number(r.pointsRequired) > 0) || (Number(r.points_required) > 0) || (Number(r.pointRequired) > 0);
            // Only points, not hybrid - also include rewards with neither flag as point rewards (legacy)
            if (hasPoints && !hasStamps) return true;
            if (!hasStamps && !hasPoints) return true; // Legacy fallback
            return false;
        });
    }, [pointRewards]);

    // Filtered lists for UI
    const filteredWizardStampRewards = useMemo(() => {
        if (!searchTerm) return wizardStampRewards;
        return wizardStampRewards.filter(r =>
            r.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
            r.description.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [wizardStampRewards, searchTerm]);

    const filteredWizardPointRewards = useMemo(() => {
        if (!searchTerm) return wizardPointRewards;
        return wizardPointRewards.filter(r =>
            r.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
            r.description.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [wizardPointRewards, searchTerm]);

    const filteredWizardHybridRewards = useMemo(() => {
        if (!searchTerm) return wizardHybridRewards;
        return wizardHybridRewards.filter(r =>
            r.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
            r.description.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [wizardHybridRewards, searchTerm]);

    const handleViewCustomers = useCallback((reward: BusinessReward) => {
        setSelectedRewardForView(reward);
        setIsViewCustomersModalOpen(true);
    }, []);

    // Handlers for rewards status
    const handlePause = (id: string) => {
        updateBusinessReward({
            rewardId: id,
            payload: { disabled: true }
        });
    };

    const handleResume = (id: string) => {
        updateBusinessReward({
            rewardId: id,
            payload: { disabled: false }
        });
    };

    const handleDeactivate = (id: string) => {
        setRewardToDeactivate(id);
    };

    const confirmDeactivate = () => {
        if (rewardToDeactivate) {
            removeBusinessReward(rewardToDeactivate, {
                onSuccess: () => {
                    toast.success('Reward deactivated successfully');
                    setRewardToDeactivate(null);
                    refetchPointRewards();
                },
                onError: (error: Error) => {
                    const axiosError = error as AxiosError<{ message: string }>;
                    const errorMessage = axiosError?.response?.data?.message || 'Failed to deactivate reward';
                    toast.error(errorMessage);
                },
            });
        }
    };

    // Handlers for point rewards
    const handleEditPointReward = useCallback((businessReward: BusinessReward) => {
        if (!canUpdateReward) {
            setTierLimitMessage(
                `Updating rewards isn't included in ${planLabel}. Upgrade your plan to edit rewards.`,
            );
            setIsTierLimitModalOpen(true);
            return;
        }
        setSelectedTemplate(null);
        setEditingBusinessRewardId(businessReward.id);
        const mergedReward: Reward = {
            ...businessReward.reward,
            title: businessReward.title,
            description: businessReward.description,
            image: businessReward.image,
            gallery: businessReward.gallery,
            value: businessReward.value,
            disabled: businessReward.disabled,
            pointsRequired:
                businessReward.points_required ??
                businessReward.pointsRequired ??
                businessReward.pointRequired,
            stampsRequired: businessReward.stamps_required ?? businessReward.stampsRequired,
            rewardType: businessReward.reward_type ?? businessReward.rewardType,
            is_points_enabled: businessReward.is_points_enabled || businessReward.isPointsEnabled,
            is_stamps_enabled: businessReward.is_stamps_enabled || businessReward.isStampsEnabled,
            quantity: businessReward.quantity || 0,
            is_mall_integrated:
                businessReward.isMallIntegrated ?? businessReward.is_mall_integrated,
            mall_reward_type:
                businessReward.mallRewardType ?? businessReward.mall_reward_type,
            mall_reward_value:
                businessReward.mallRewardValue ?? businessReward.mall_reward_value,
            mall_target_scope:
                businessReward.mallTargetScope ?? businessReward.mall_target_scope,
            mall_target_product_ids:
                businessReward.mallTargetProductIds ?? businessReward.mall_target_product_ids,
            mall_target_service_ids:
                businessReward.mallTargetServiceIds ?? businessReward.mall_target_service_ids,
            mall_discount_type:
                businessReward.mallDiscountType ?? businessReward.mall_discount_type,
            mall_discount_value:
                businessReward.mallDiscountValue ?? businessReward.mall_discount_value,
            mall_max_discount:
                businessReward.mallMaxDiscount ?? businessReward.mall_max_discount,
            mall_min_spend:
                businessReward.mallMinSpend ?? businessReward.mall_min_spend,
            fulfilmentProvider:
                businessReward.fulfilmentProvider ?? businessReward.fulfilment_provider,
            fulfilmentKind:
                businessReward.fulfilmentKind ?? businessReward.fulfilment_kind,
            fulfilmentConfig:
                businessReward.fulfilmentConfig ?? businessReward.fulfilment_config,
            fulfilmentTemplateId:
                businessReward.fulfilmentTemplateId ?? businessReward.fulfilment_template_id,
            fulfilmentBusinessRef:
                businessReward.fulfilmentBusinessRef ?? businessReward.fulfilment_business_ref,
            image_source_type: businessReward.image_source_type,
            stamp_emoji: businessReward.stamp_emoji,
            emoji: businessReward.emoji,
        };
        setEditingReward(mergedReward);

        // Construct modes from current reward state
        const modes: ('point' | 'stamp')[] = [];
        if (businessReward.is_points_enabled || businessReward.isPointsEnabled) modes.push('point');
        if (businessReward.is_stamps_enabled || businessReward.isStampsEnabled) modes.push('stamp');
        if (modes.length === 0) {
            // Fallback: If no flags but has stamps required, it's a stamp reward
            if (Number(businessReward.stampsRequired) > 0 || Number(businessReward.stamps_required) > 0) modes.push('stamp');
            // If no flags but has point required, it's a point reward
            if (Number(businessReward.pointRequired) > 0 || Number(businessReward.pointsRequired) > 0 || Number(businessReward.points_required) > 0) modes.push('point');

            // Final fallback if still empty
            if (modes.length === 0) modes.push('point');
        }

        setCreationModes(modes);
        setIsCreatePointRewardModalOpen(true);
    }, [canUpdateReward, planLabel]);

    const handleDeletePointReward = useCallback((businessReward: BusinessReward) => {
        setPointRewardToDelete(businessReward);
        setDeleteDialogOpen(true);
    }, []);

    const confirmDeletePointReward = useCallback(() => {
        if (!pointRewardToDelete) return;

        removeBusinessReward(pointRewardToDelete.id, {
            onSuccess: () => {
                toast.success('Reward deleted successfully');
                setDeleteDialogOpen(false);
                setPointRewardToDelete(null);
                refetchPointRewards();
            },
            onError: (error: Error) => {
                const axiosError = error as AxiosError<{ message: string }>;
                const errorMessage = axiosError?.response?.data?.message || 'Failed to delete reward';
                toast.error(errorMessage);
            },
        });
    }, [pointRewardToDelete, removeBusinessReward, refetchPointRewards]);

    // Handlers for merged rewards functionality
    const handleOpenClaimModal = useCallback(() => {
        setIsClaimModalOpen(true);
    }, []);

    const handleCreateFromScratch = useCallback(() => {
        setIsClaimModalOpen(false);
        if (canCreateRewardFromScratch) {
            setIsRewardTypeSelectionOpen(true);
        } else {
            setTierLimitMessage(
                `Creating rewards from scratch isn't included in ${planLabel}. Upgrade your plan to unlock custom rewards, or add a template reward instead.`,
            );
            setIsTierLimitModalOpen(true);
        }
    }, [canCreateRewardFromScratch, planLabel]);

    const handleContinueRewardCreation = useCallback((modes: ('point' | 'stamp')[]) => {
        setIsRewardTypeSelectionOpen(false);
        setCreationModes(modes);
        setEditingReward(null);
        setSelectedTemplate(null);
        setEditingBusinessRewardId(null);
        setIsCreatePointRewardModalOpen(true);
    }, []);

    const handleSelectStampReward = useCallback(() => {
        setIsRewardTypeSelectionOpen(false);
        setIsCreateStampRewardModalOpen(true);
    }, []);

    const handleSelectTemplate = useCallback((reward: Reward) => {
        setIsClaimModalOpen(false);
        setEditingReward(reward);
        setSelectedTemplate(reward);

        // Determine modes based on reward properties
        const modes: ('point' | 'stamp')[] = [];
        if (reward.is_points_enabled || reward.isPointsEnabled) modes.push('point');
        if (reward.is_stamps_enabled || reward.isStampsEnabled || (Number(reward.stampsRequired) > 0) || (Number(reward.stamps_required) > 0)) modes.push('stamp');

        // Default to point if no clear signal, or if it's a legacy point reward
        if (modes.length === 0) modes.push('point');

        setCreationModes(modes);
        setEditingBusinessRewardId(null);
        setIsCreatePointRewardModalOpen(true);
    }, []);

    const handleSavePointReward = useCallback(async (rewardData: Reward): Promise<void> => {
        return new Promise((resolve, reject) => {
            if (editingBusinessRewardId && !canUpdateReward) {
                setTierLimitMessage(
                    `Updating rewards isn't included in ${planLabel}. Upgrade your plan to edit rewards.`,
                );
                setIsTierLimitModalOpen(true);
                setIsCreatePointRewardModalOpen(false);
                reject(new Error('Reward updates are not included in the current plan'));
                return;
            }
            if (
                !editingBusinessRewardId &&
                !selectedTemplate &&
                !canCreateRewardFromScratch
            ) {
                setTierLimitMessage(
                    `Creating rewards from scratch isn't included in ${planLabel}. Upgrade your plan to unlock custom rewards, or add a template reward instead.`,
                );
                setIsTierLimitModalOpen(true);
                setIsCreatePointRewardModalOpen(false);
                reject(new Error('Reward creation from scratch is not included in the current plan'));
                return;
            }
            if (editingBusinessRewardId) {
                // Update existing reward
                updateBusinessReward({
                    rewardId: editingBusinessRewardId,
                    payload: buildBusinessRewardPayload(rewardData),
                }, {
                    onSuccess: () => {
                        toast.success('Reward updated successfully');
                        setIsCreatePointRewardModalOpen(false);
                        setEditingBusinessRewardId(null);
                        setEditingReward(null);
                        refetchPointRewards();
                        resolve();
                    },
                    onError: (error: Error) => {
                        const axiosError = error as AxiosError<{ message: string }>;
                        const errorMessage = axiosError?.response?.data?.message || 'Failed to update reward';

                        if (
                            errorMessage.includes("Points required cannot exceed the maximum points set by admin") ||
                            errorMessage.includes('does not allow') ||
                            errorMessage.includes('has reached')
                        ) {
                            setTierLimitMessage(errorMessage);
                            setIsTierLimitModalOpen(true);
                        } else {
                            toast.error(errorMessage);
                        }
                        reject(error);
                    }
                });
            } else if (selectedTemplate) {
                // Add an admin template reward to the business
                const payload: CreateBusinessRewardDto = buildBusinessRewardPayload(rewardData, {
                    status: RewardStatus.ACTIVE,
                });

                addBusinessReward({ rewardId: selectedTemplate.id, payload }).then(() => {
                    toast.success('Reward added successfully');
                    setIsCreatePointRewardModalOpen(false);
                    setSelectedTemplate(null);
                    refetchPointRewards();
                    resolve();
                }).catch((error) => {
                    console.error("Error adding reward:", error);
                    const axiosError = error as AxiosError<{ message: string }>;
                    const errorMessage = axiosError?.response?.data?.message || 'Failed to add reward';

                    if (
                        errorMessage.includes("Points required cannot exceed the maximum points set by admin") ||
                        errorMessage.includes('does not allow') ||
                        errorMessage.includes('has reached')
                    ) {
                        setTierLimitMessage(errorMessage);
                        setIsTierLimitModalOpen(true);
                    } else {
                        toast.error(errorMessage);
                    }
                    reject(error);
                });
            } else {
                // Create new reward from scratch
                const payload: CreateBusinessRewardDto = buildBusinessRewardPayload(rewardData, {
                    status: RewardStatus.ACTIVE,
                    includeExpiry: true,
                });

                createBusinessReward(payload).then(() => {
                    toast.success('Reward created successfully');
                    setIsCreatePointRewardModalOpen(false);
                    refetchPointRewards();
                    resolve();
                }).catch((error) => {
                    console.error("Error creating reward:", error);
                    const axiosError = error as AxiosError<{ message: string }>;
                    const errorMessage = axiosError?.response?.data?.message || 'Failed to create reward';

                    if (
                        errorMessage.includes("Points required cannot exceed the maximum points set by admin") ||
                        errorMessage.includes('does not allow') ||
                        errorMessage.includes('has reached')
                    ) {
                        setTierLimitMessage(errorMessage);
                        setIsTierLimitModalOpen(true);
                    } else {
                        toast.error(errorMessage);
                    }
                    reject(error);
                });
            }
        });
    }, [
        editingBusinessRewardId,
        selectedTemplate,
        updateBusinessReward,
        createBusinessReward,
        addBusinessReward,
        refetchPointRewards,
        canUpdateReward,
        canCreateRewardFromScratch,
        planLabel,
    ]);

    const handleStampRewardSuccess = useCallback(() => {
        refetchPointRewards();
    }, [refetchPointRewards]);

    const isLoading = isLoadingPointRewards;

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <LoadingSpinner />
            </div>
        );
    }

    // Determine what to show based on filter
    const showStampRewards = activeRewardFilter === 'all' || activeRewardFilter === 'stamps';
    const showPointRewards = activeRewardFilter === 'all' || activeRewardFilter === 'points';
    const showHybridRewards = activeRewardFilter === 'all' || activeRewardFilter === 'hybrid';

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-orange-50/30 dark:from-gray-900 dark:to-gray-950 p-3 sm:p-6">
            <div className="max-w-7xl mx-auto space-y-6">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 sm:p-3 bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl shadow-lg shadow-orange-500/25 shrink-0">
                            <Award className="h-6 w-6 sm:h-7 sm:w-7 text-white" />
                        </div>
                        <div>
                            <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-orange-600 to-orange-500 bg-clip-text text-transparent">
                                All Rewards
                            </h1>
                            <p className="text-gray-500 dark:text-gray-400 text-xs sm:text-sm mt-0.5">
                                Manage your stamp cards and point rewards for customers
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-2 sm:gap-3">
                        <Button
                            onClick={handleOpenClaimModal}
                            className="w-full sm:w-auto gap-2 bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 shadow-lg shadow-orange-500/25 h-10 text-sm font-semibold"
                        >
                            <Plus className="h-4 w-4" />
                            Add Reward
                        </Button>
                    </div>
                </div>

                {/* Capability notices */}
                {!isLoadingCapabilities && (!canUpdateReward || !canCreateRewardFromScratch) && (
                    <div className="space-y-3">
                        {!canCreateRewardFromScratch && (
                            <PlanLimitNotice
                                tone="blue"
                                title="Creating rewards from scratch is locked"
                                description={
                                    <>
                                        <strong>{planLabel}</strong> doesn&apos;t include creating
                                        new rewards from scratch. You can still add rewards from
                                        the admin catalogue, or upgrade to unlock custom rewards.
                                    </>
                                }
                            />
                        )}
                        {!canUpdateReward && (
                            <PlanLimitNotice
                                tone="blue"
                                title="Editing rewards is locked"
                                description={
                                    <>
                                        <strong>{planLabel}</strong> doesn&apos;t include updating
                                        rewards. You can still add template rewards and remove
                                        rewards you no longer need, or upgrade to edit rewards.
                                    </>
                                }
                            />
                        )}
                    </div>
                )}

                {/* Stats Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-4">
                    <Card className="bg-white dark:bg-gray-800 border-0 shadow-sm rounded-xl">
                        <CardContent className="p-3 sm:p-4">
                            <div className="flex items-center gap-2.5 sm:gap-3">
                                <div className="p-2 bg-orange-100 dark:bg-orange-900/50 rounded-xl shrink-0">
                                    <Award className="h-4 w-4 sm:h-5 sm:w-5 text-orange-600" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-lg sm:text-2xl font-bold text-gray-900 dark:text-white truncate">{totalActiveRewards}</p>
                                    <p className="text-[11px] sm:text-xs text-gray-500 truncate">Total Active</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="bg-white dark:bg-gray-800 border-0 shadow-sm rounded-xl">
                        <CardContent className="p-3 sm:p-4">
                            <div className="flex items-center gap-2.5 sm:gap-3">
                                <div className="p-2 bg-blue-100 dark:bg-blue-900/50 rounded-xl shrink-0">
                                    <Users className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-lg sm:text-2xl font-bold text-gray-900 dark:text-white truncate">{analytics?.totalCustomers || 0}</p>
                                    <p className="text-[11px] sm:text-xs text-gray-500 truncate">Total Customers</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="bg-white dark:bg-gray-800 border-0 shadow-sm rounded-xl">
                        <CardContent className="p-3 sm:p-4">
                            <div className="flex items-center gap-2.5 sm:gap-3">
                                <div className="p-2 bg-amber-100 dark:bg-amber-900/50 rounded-xl shrink-0">
                                    <BarChart3 className="h-4 w-4 sm:h-5 sm:w-5 text-amber-600" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-lg sm:text-2xl font-bold text-gray-900 dark:text-white truncate">{totalActiveRewards}</p>
                                    <p className="text-[11px] sm:text-xs text-gray-500 truncate">Active Rewards</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="bg-white dark:bg-gray-800 border-0 shadow-sm rounded-xl">
                        <CardContent className="p-3 sm:p-4">
                            <div className="flex items-center gap-2.5 sm:gap-3">
                                <div className="p-2 bg-purple-100 dark:bg-purple-900/50 rounded-xl shrink-0">
                                    <Stamp className="h-4 w-4 sm:h-5 sm:w-5 text-purple-600" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-lg sm:text-2xl font-bold text-gray-900 dark:text-white truncate">{wizardStampRewards.length}</p>
                                    <p className="text-[11px] sm:text-xs text-gray-500 truncate">Stamp Cards</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="bg-white dark:bg-gray-800 border-0 shadow-sm rounded-xl col-span-2 sm:col-span-1">
                        <CardContent className="p-3 sm:p-4">
                            <div className="flex items-center gap-2.5 sm:gap-3">
                                <div className="p-2 bg-green-100 dark:bg-green-900/50 rounded-xl shrink-0">
                                    <Gift className="h-4 w-4 sm:h-5 sm:w-5 text-green-600" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-lg sm:text-2xl font-bold text-gray-900 dark:text-white truncate">{analytics?.totalRewardsRedeemed || 0}</p>
                                    <p className="text-[11px] sm:text-xs text-gray-500 truncate">Total Redeemed</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Tabs */}
                <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4 sm:space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <TabsList className="bg-white dark:bg-gray-800 p-1 shadow-sm rounded-xl w-full sm:w-auto">
                            <TabsTrigger value="active" className="w-full sm:w-auto gap-2 data-[state=active]:bg-orange-500 data-[state=active]:text-white">
                                <Zap className="h-4 w-4" />
                                Active Rewards
                                {totalActiveRewards > 0 && (
                                    <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-orange-100 text-orange-600 data-[state=active]:bg-white/20 data-[state=active]:text-white">
                                        {totalActiveRewards}
                                    </span>
                                )}
                            </TabsTrigger>
                        </TabsList>

                        {/* Search */}
                        <div className="relative w-full sm:w-72">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                            <Input
                                placeholder="Search..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="pl-10 h-10 sm:h-11 bg-white dark:bg-gray-800 shadow-sm border-0 rounded-xl"
                            />
                        </div>
                    </div>

                    {/* Active Rewards Tab */}
                    <TabsContent value="active" className="mt-4 sm:mt-6 space-y-6">
                        {/* Sub-filter for reward types */}
                        <div className="w-full overflow-x-auto pb-1 scrollbar-none">
                            <div className="inline-flex items-center gap-1.5 p-1 bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 min-w-max">
                                <Button
                                    variant={activeRewardFilter === 'all' ? 'default' : 'ghost'}
                                    size="sm"
                                    onClick={() => setActiveRewardFilter('all')}
                                    className={`gap-1.5 text-xs sm:text-sm shrink-0 h-8 sm:h-9 ${activeRewardFilter === 'all' ? 'bg-gray-900 text-white hover:bg-gray-800' : ''}`}
                                >
                                    <Filter className="h-3.5 w-3.5" />
                                    All
                                    <Badge variant="secondary" className="ml-0.5 text-[10px] px-1.5 py-0">
                                        {filteredWizardStampRewards.length + filteredWizardPointRewards.length + filteredWizardHybridRewards.length}
                                    </Badge>
                                </Button>
                                <Button
                                    variant={activeRewardFilter === 'stamps' ? 'default' : 'ghost'}
                                    size="sm"
                                    onClick={() => setActiveRewardFilter('stamps')}
                                    className={`gap-1.5 text-xs sm:text-sm shrink-0 h-8 sm:h-9 ${activeRewardFilter === 'stamps' ? 'bg-orange-500 hover:bg-orange-600 text-white' : ''}`}
                                >
                                    <Stamp className="h-3.5 w-3.5" />
                                    Stamp Cards
                                    <Badge variant="secondary" className="ml-0.5 text-[10px] px-1.5 py-0">
                                        {filteredWizardStampRewards.length}
                                    </Badge>
                                </Button>
                                <Button
                                    variant={activeRewardFilter === 'points' ? 'default' : 'ghost'}
                                    size="sm"
                                    onClick={() => setActiveRewardFilter('points')}
                                    className={`gap-1.5 text-xs sm:text-sm shrink-0 h-8 sm:h-9 ${activeRewardFilter === 'points' ? 'bg-blue-500 hover:bg-blue-600 text-white' : ''}`}
                                >
                                    <Gift className="h-3.5 w-3.5" />
                                    Point Rewards
                                    <Badge variant="secondary" className="ml-0.5 text-[10px] px-1.5 py-0">
                                        {filteredWizardPointRewards.length}
                                    </Badge>
                                </Button>
                                <Button
                                    variant={activeRewardFilter === 'hybrid' ? 'default' : 'ghost'}
                                    size="sm"
                                    onClick={() => setActiveRewardFilter('hybrid')}
                                    className={`gap-1.5 text-xs sm:text-sm shrink-0 h-8 sm:h-9 ${activeRewardFilter === 'hybrid' ? 'bg-purple-500 hover:bg-purple-600 text-white' : ''}`}
                                >
                                    <Star className="h-3.5 w-3.5" />
                                    Hybrid
                                    <Badge variant="secondary" className="ml-0.5 text-[10px] px-1.5 py-0">
                                        {filteredWizardHybridRewards.length}
                                    </Badge>
                                </Button>
                            </div>
                        </div>

                        {/* Empty state when no rewards at all */}
                        {filteredWizardStampRewards.length === 0 && filteredWizardPointRewards.length === 0 && filteredWizardHybridRewards.length === 0 && (
                            <Card className="border-0 shadow-lg">
                                <CardContent className="py-16 text-center">
                                    <div className="p-4 bg-orange-100 dark:bg-orange-900/30 rounded-full w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                                        <Award className="h-8 w-8 text-orange-500" />
                                    </div>
                                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                                        No active rewards yet
                                    </h3>
                                    <p className="text-gray-500 dark:text-gray-400 mb-4">
                                        Start by adding a reward from the library or creating your own.
                                    </p>
                                    <div className="flex justify-center gap-3">

                                        <Button
                                            onClick={handleOpenClaimModal}
                                            className="gap-2 bg-orange-600 hover:bg-orange-700"
                                        >
                                            <Plus className="h-4 w-4" />
                                            Add Reward
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {/* Stamp Rewards Section */}
                        {showStampRewards && (filteredWizardStampRewards.length > 0) && (
                            <div className="space-y-4">
                                {activeRewardFilter === 'all' && (
                                    <div className="flex items-center gap-2">
                                        <div className="p-1.5 bg-orange-100 dark:bg-orange-900/50 rounded-lg">
                                            <Stamp className="h-4 w-4 text-orange-600" />
                                        </div>
                                        <h3 className="font-semibold text-gray-900 dark:text-white">Stamp Cards</h3>
                                        <Badge variant="outline" className="text-orange-600 border-orange-300">
                                            {filteredWizardStampRewards.length}
                                        </Badge>
                                    </div>
                                )}
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {/* Wizard-based stamp rewards */}
                                    {filteredWizardStampRewards.map((reward) => (
                                        <PointRewardCard
                                            key={reward.id}
                                            reward={reward}
                                            details={getRewardCardDetails(reward, rewardLookups)}
                                            onEdit={handleEditPointReward}
                                            onDelete={handleDeletePointReward}
                                            onView={handleViewCustomers}
                                            variant="stamp-card"
                                            onPause={handlePause}
                                            onResume={handleResume}
                                            onDeactivate={handleDeactivate}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Point Rewards Section */}
                        {showPointRewards && filteredWizardPointRewards.length > 0 && (
                            <div className="space-y-4">
                                {activeRewardFilter === 'all' && (
                                    <div className="flex items-center gap-2">
                                        <div className="p-1.5 bg-blue-100 dark:bg-blue-900/50 rounded-lg">
                                            <Gift className="h-4 w-4 text-blue-600" />
                                        </div>
                                        <h3 className="font-semibold text-gray-900 dark:text-white">Point Rewards</h3>
                                        <Badge variant="outline" className="text-blue-600 border-blue-300">
                                            {filteredWizardPointRewards.length}
                                        </Badge>
                                    </div>
                                )}
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {filteredWizardPointRewards.map((reward) => (
                                        <PointRewardCard
                                            key={reward.id}
                                            reward={reward}
                                            details={getRewardCardDetails(reward, rewardLookups)}
                                            onEdit={handleEditPointReward}
                                            onDelete={handleDeletePointReward}
                                            onView={handleViewCustomers}
                                            onPause={handlePause}
                                            onResume={handleResume}
                                            onDeactivate={handleDeactivate}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Hybrid Rewards Section */}
                        {showHybridRewards && filteredWizardHybridRewards.length > 0 && (
                            <div className="space-y-4">
                                {activeRewardFilter === 'all' && (
                                    <div className="flex items-center gap-2">
                                        <div className="p-1.5 bg-purple-100 dark:bg-purple-900/50 rounded-lg">
                                            <Star className="h-4 w-4 text-purple-600" />
                                        </div>
                                        <h3 className="font-semibold text-gray-900 dark:text-white">Hybrid Rewards</h3>
                                        <Badge variant="outline" className="text-purple-600 border-purple-300">
                                            {filteredWizardHybridRewards.length}
                                        </Badge>
                                    </div>
                                )}
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {filteredWizardHybridRewards.map((reward) => (
                                        <PointRewardCard
                                            key={reward.id}
                                            reward={reward}
                                            details={getRewardCardDetails(reward, rewardLookups)}
                                            onEdit={handleEditPointReward}
                                            onDelete={handleDeletePointReward}
                                            onView={handleViewCustomers}
                                            variant="hybrid"
                                            onPause={handlePause}
                                            onResume={handleResume}
                                            onDeactivate={handleDeactivate}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Show empty states for individual filters */}
                        {activeRewardFilter === 'stamps' && filteredWizardStampRewards.length === 0 && (
                            <Card className="border-0 shadow-lg border-orange-100">
                                <CardContent className="py-12 text-center">
                                    <Stamp className="h-10 w-10 text-orange-300 mx-auto mb-3" />
                                    <h3 className="font-semibold text-gray-900 dark:text-white mb-1">No stamp cards</h3>
                                    <p className="text-sm text-gray-500">Create a new stamp reward to get started.</p>
                                </CardContent>
                            </Card>
                        )}

                        {activeRewardFilter === 'points' && filteredWizardPointRewards.length === 0 && (
                            <Card className="border-0 shadow-lg border-blue-100">
                                <CardContent className="py-12 text-center">
                                    <Gift className="h-10 w-10 text-blue-300 mx-auto mb-3" />
                                    <h3 className="font-semibold text-gray-900 dark:text-white mb-1">No point rewards</h3>
                                    <p className="text-sm text-gray-500">Add point rewards for customers to redeem.</p>
                                </CardContent>
                            </Card>
                        )}

                        {activeRewardFilter === 'hybrid' && filteredWizardHybridRewards.length === 0 && (
                            <Card className="border-0 shadow-lg border-purple-100">
                                <CardContent className="py-12 text-center">
                                    <Star className="h-10 w-10 text-purple-300 mx-auto mb-3" />
                                    <h3 className="font-semibold text-gray-900 dark:text-white mb-1">No hybrid rewards</h3>
                                    <p className="text-sm text-gray-500">Create a reward with both stamps and points enabled.</p>
                                </CardContent>
                            </Card>
                        )}
                    </TabsContent>
                </Tabs>
            </div>

            {/* Deactivate Stamp Confirmation Dialog */}
            <AlertDialog open={!!rewardToDeactivate} onOpenChange={() => setRewardToDeactivate(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                            <Stamp className="h-5 w-5 text-red-500" />
                            Deactivate Reward?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            This will remove the reward from your business. Customers will no longer be able to earn or redeem this reward.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={confirmDeactivate}
                            disabled={isDeletingReward}
                            className="bg-red-600 hover:bg-red-700"
                        >
                            {isDeletingReward ? 'Deactivating...' : 'Deactivate'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Delete Point Reward Confirmation Dialog */}
            <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                            <Gift className="h-5 w-5 text-red-500" />
                            Delete Reward?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Are you sure you want to delete &quot;{pointRewardToDelete?.title}&quot;? This action cannot be undone.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={isDeletingReward}>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={confirmDeletePointReward}
                            disabled={isDeletingReward}
                            className="bg-red-600 hover:bg-red-700"
                        >
                            {isDeletingReward ? 'Deleting...' : 'Delete'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Claim Reward Modal (Enhanced with filter tabs) */}
            <ClaimRewardModal
                isOpen={isClaimModalOpen}
                onClose={() => setIsClaimModalOpen(false)}
                onCreateFromScratch={handleCreateFromScratch}
                onSelectTemplate={(reward) => {
                    handleSelectTemplate(reward);
                }}
            />

            {/* Reward Type Selection Dialog */}
            <RewardTypeSelectionDialog
                isOpen={isRewardTypeSelectionOpen}
                onClose={() => setIsRewardTypeSelectionOpen(false)}
                onContinue={handleContinueRewardCreation}
            />

            {/* Create Point Reward Modal */}
            <CreateRewardWizardModal
                isOpen={isCreatePointRewardModalOpen}
                onClose={() => {
                    setIsCreatePointRewardModalOpen(false);
                    setEditingReward(null);
                    setSelectedTemplate(null);
                    setEditingBusinessRewardId(null);
                }}
                reward={editingReward}
                onSave={handleSavePointReward}
                enabledModes={creationModes}
            />

            {/* Create Stamp Reward Modal -> Unified Wizard */}
            <UnifiedRewardWizardModal
                isOpen={isCreateStampRewardModalOpen}
                onClose={() => setIsCreateStampRewardModalOpen(false)}
                mode="create"
                initialRewardTypes={['stamp']}
                onSuccess={() => {
                    handleStampRewardSuccess();
                    // Also refresh point rewards just in case
                    refetchPointRewards();
                }}
            />

            {/* Tier Limit Modal */}
            <TierLimitModal
                isOpen={isTierLimitModalOpen}
                onClose={() => setIsTierLimitModalOpen(false)}
                message={tierLimitMessage}
            />
            {/* Unified View Customers Modal */}
            <UnifiedViewCustomersModal
                isOpen={isViewCustomersModalOpen}
                onClose={() => {
                    setIsViewCustomersModalOpen(false);
                    setSelectedRewardForView(null);
                }}
                reward={selectedRewardForView}
            />
        </div>
    );
}
