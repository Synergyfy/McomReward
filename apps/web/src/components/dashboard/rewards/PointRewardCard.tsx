'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import Image from 'next/image';
import { MoreVertical, Edit, Trash2, Gift, Star, Stamp, Users } from 'lucide-react';
import { BusinessReward } from '@/services/business-reward/types';
import type { RewardCardDetails } from './reward-details';

interface PointRewardCardProps {
    reward: BusinessReward;
    onEdit: (reward: BusinessReward) => void;
    onDelete: (reward: BusinessReward) => void;
    onView?: (reward: BusinessReward) => void;
    onAwardStamp?: (reward: BusinessReward) => void;
    onPause?: (id: string) => void;
    onResume?: (id: string) => void;
    onDeactivate?: (id: string) => void;
    variant?: 'standard' | 'stamp-card' | 'hybrid';
    details?: RewardCardDetails;
}

export default function PointRewardCard({
    reward,
    onEdit,
    onDelete,
    onView,
    onAwardStamp,
    onPause,
    onResume,
    onDeactivate,
    variant = 'standard',
    details,
}: PointRewardCardProps) {
    const isStampCard = variant === 'stamp-card';
    const isHybrid = variant === 'hybrid';

    // Determine colors based on variant
    let borderClass = 'border-blue-100 dark:border-blue-900/30 hover:border-blue-300 bg-gradient-to-br from-white to-blue-50/30 dark:from-gray-800 dark:to-blue-900/10';
    let headerIconBg = 'bg-gradient-to-br from-blue-100 to-blue-200 dark:from-blue-900/50 dark:to-blue-800/50';

    if (isStampCard) {
        borderClass = 'border-orange-100 dark:border-orange-900/30 hover:border-orange-300 bg-white dark:bg-gray-900';
        headerIconBg = 'bg-gradient-to-br from-orange-100 to-amber-100 dark:from-orange-900/50 dark:to-amber-900/50 ring-2 ring-white dark:ring-gray-800';
    } else if (isHybrid) {
        borderClass = 'border-purple-100 dark:border-purple-900/30 hover:border-purple-300 bg-white dark:bg-gray-900';
        headerIconBg = 'bg-gradient-to-br from-purple-100 to-fuchsia-100 dark:from-purple-900/50 dark:to-fuchsia-900/50 ring-2 ring-white dark:ring-gray-800';
    }

    // Determine Logic Flags
    const hasStamps = reward.is_stamps_enabled || reward.isStampsEnabled || (Number(reward.stampsRequired) > 0) || (Number(reward.stamps_required) > 0);
    const hasPoints = reward.is_points_enabled || reward.isPointsEnabled || (Number(reward.pointsRequired) > 0) || (Number(reward.points_required) > 0) || (Number(reward.pointRequired) > 0);

    return (
        <Card className={`group relative flex flex-col hover:shadow-xl transition-all duration-300 ${borderClass}`}>
            {isStampCard && !isHybrid && (
                <div className={`absolute top-0 left-0 right-0 h-1 rounded-t-xl ${!reward.disabled
                    ? 'bg-gradient-to-r from-emerald-500 via-green-500 to-emerald-400'
                    : 'bg-gray-400'
                    }`} />
            )}
            {isHybrid && (
                <div className={`absolute top-0 left-0 right-0 h-1 rounded-t-xl ${!reward.disabled
                    ? 'bg-gradient-to-r from-purple-500 via-fuchsia-500 to-purple-400'
                    : 'bg-gray-400'
                    }`} />
            )}
            <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-3">
                        <div className={`relative w-14 h-14 rounded-xl overflow-hidden shadow-md ${headerIconBg}`}>
                            {reward.image && (reward.image.startsWith('http') || reward.image.startsWith('/')) ? (
                                <Image
                                    src={reward.image}
                                    alt={reward.title}
                                    layout="fill"
                                    objectFit="cover"
                                />
                            ) : reward.image ? (
                                <div className="flex items-center justify-center h-full text-3xl">
                                    {reward.image}
                                </div>
                            ) : (
                                <div className="flex items-center justify-center h-full">
                                    {isStampCard ? (
                                        <Stamp className="h-7 w-7 text-orange-500" />
                                    ) : isHybrid ? (
                                        <Star className="h-7 w-7 text-purple-500" />
                                    ) : (
                                        <Gift className="h-7 w-7 text-blue-500" />
                                    )}
                                </div>
                            )}
                        </div>
                        <div className="flex-1 min-w-0">
                            <CardTitle className="text-base line-clamp-1">
                                {reward.title}
                            </CardTitle>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                <Badge
                                    variant={!reward.disabled ? 'default' : 'secondary'}
                                    className={!reward.disabled
                                        ? (isStampCard ? 'bg-emerald-500 hover:bg-emerald-600' : isHybrid ? 'bg-purple-500 hover:bg-purple-600' : 'bg-blue-500 hover:bg-blue-600')
                                        : ''
                                    }
                                >
                                    {!reward.disabled ? 'Active' : 'Disabled'}
                                </Badge>
                                {details && (
                                    <Badge variant="outline" className={`text-xs ${details.typeClass}`}>
                                        {details.typeLabel}
                                    </Badge>
                                )}
                            </div>
                        </div>
                    </div>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-gray-400 hover:text-gray-600"
                            >
                                <MoreVertical className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            {onView && (
                                <DropdownMenuItem onClick={() => onView(reward)}>
                                    <Users className="h-4 w-4 mr-2" />
                                    View Customers
                                </DropdownMenuItem>
                            )}
                            {onAwardStamp && (
                                <DropdownMenuItem onClick={() => onAwardStamp(reward)}>
                                    <Stamp className="h-4 w-4 mr-2" />
                                    Award Stamp
                                </DropdownMenuItem>
                            )}
                            {reward.disabled ? (
                                onResume && (
                                    <DropdownMenuItem onClick={() => onResume(reward.id)}>
                                        <Star className="h-4 w-4 mr-2 text-emerald-500" />
                                        Resume
                                    </DropdownMenuItem>
                                )
                            ) : (
                                onPause && (
                                    <DropdownMenuItem onClick={() => onPause(reward.id)}>
                                        <Star className="h-4 w-4 mr-2 text-orange-500" />
                                        Pause
                                    </DropdownMenuItem>
                                )
                            )}
                            {onDeactivate && (
                                <DropdownMenuItem onClick={() => onDeactivate(reward.id)} className="text-orange-600">
                                    <Star className="h-4 w-4 mr-2" />
                                    Deactivate
                                </DropdownMenuItem>
                            )}
                            <DropdownMenuItem onClick={() => onEdit(reward)}>
                                <Edit className="h-4 w-4 mr-2" />
                                Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                                onClick={() => onDelete(reward)}
                                className="text-red-600 focus:text-red-600"
                            >
                                <Trash2 className="h-4 w-4 mr-2" />
                                Delete
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </CardHeader>
            <CardContent className="flex-grow pt-0">
                {/* Gallery Preview */}
                {reward.gallery && reward.gallery.length > 0 && (
                    <div className="mb-3">
                        <div className="flex gap-1.5 overflow-x-auto pb-1">
                            {reward.gallery.slice(0, 3).map((img, index) => (
                                <div
                                    key={index}
                                    className="relative w-8 h-8 flex-shrink-0 rounded-md overflow-hidden bg-gray-100 border border-gray-200"
                                >
                                    <Image
                                        src={img}
                                        alt={`Gallery ${index + 1}`}
                                        layout="fill"
                                        objectFit="cover"
                                    />
                                </div>
                            ))}
                            {reward.gallery.length > 3 && (
                                <div className="w-8 h-8 flex-shrink-0 rounded-md bg-gray-100 border border-gray-200 flex items-center justify-center">
                                    <span className="text-xs text-gray-500">+{reward.gallery.length - 3}</span>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                <p className="text-sm text-gray-600 dark:text-gray-400 mb-2.5 line-clamp-2">
                    {reward.description}
                </p>

                {/* Reward details (type, Mall template, access, value) */}
                {details &&
                    (details.templateLabel ||
                        details.accessLabel ||
                        details.valueLabel) && (
                        <div className="mb-3 space-y-1 rounded-lg border border-gray-100 bg-gray-50/70 px-2.5 py-1.5 dark:border-gray-800 dark:bg-gray-800/40">
                            {details.templateLabel && (
                                <div className="flex items-start justify-between gap-2 text-[11px] leading-4">
                                    <span className="shrink-0 text-gray-400">Template</span>
                                    <span
                                        className="min-w-0 truncate text-right font-medium text-gray-700 dark:text-gray-300"
                                        title={details.templateLabel}
                                    >
                                        {details.templateLabel}
                                    </span>
                                </div>
                            )}
                            {details.accessLabel && (
                                <div className="flex items-start justify-between gap-2 text-[11px] leading-4">
                                    <span className="shrink-0 text-gray-400">Access</span>
                                    <span
                                        className="min-w-0 truncate text-right font-medium text-gray-700 dark:text-gray-300"
                                        title={details.accessTitle ?? details.accessLabel}
                                    >
                                        {details.accessLabel}
                                    </span>
                                </div>
                            )}
                            {details.valueLabel && (
                                <div className="flex items-start justify-between gap-2 text-[11px] leading-4">
                                    <span className="shrink-0 text-gray-400">
                                        {details.typeLabel === 'Mall Discount' ? 'Discount' : 'Value'}
                                    </span>
                                    <span
                                        className="min-w-0 truncate text-right font-medium text-gray-700 dark:text-gray-300"
                                        title={details.valueTitle ?? details.valueLabel}
                                    >
                                        {details.valueLabel}
                                    </span>
                                </div>
                            )}
                        </div>
                    )}

                {/* Stats */}
                <div className="grid grid-cols-2 gap-3">
                    {/* Stamps Requirement */}
                    {hasStamps && (
                        <div className={`p-3 rounded-lg text-center ${isStampCard || isHybrid ? 'bg-orange-50 dark:bg-orange-900/20 border border-orange-100 dark:border-orange-800/50' : 'bg-orange-50 dark:bg-orange-900/30'}`}>
                            {(isStampCard || isHybrid) ? (
                                <div className="flex flex-col items-center">
                                    <div className="flex flex-wrap items-center justify-center gap-1.5 mb-1.5 max-w-[180px]">
                                        {Array.from({ length: Math.min(Number(reward.stampsRequired ?? reward.stamps_required ?? 0), 10) }).map((_, i) => {
                                            const iconSrc = reward.stamp_emoji ?? reward.stampEmoji ?? reward.emoji;
                                            return (
                                                <div key={i} className="relative w-5 h-5 flex-shrink-0">
                                                    {iconSrc && (iconSrc.startsWith('http') || iconSrc.startsWith('/')) ? (
                                                        <div className="relative w-full h-full rounded-full overflow-hidden shadow-sm ring-1 ring-orange-200 bg-white">
                                                            <Image
                                                                src={iconSrc}
                                                                alt="Stamp"
                                                                layout="fill"
                                                                objectFit="cover"
                                                            />
                                                        </div>
                                                    ) : (
                                                        <span className="text-xl leading-none block drop-shadow-sm">{iconSrc || '⭐️'}</span>
                                                    )}
                                                </div>
                                            );
                                        })}
                                        {(Number(reward.stampsRequired ?? reward.stamps_required ?? 0) > 10) && (
                                            <div className="flex items-center justify-center h-5 w-auto px-1.5 rounded-full bg-orange-100 text-orange-700 text-[10px] font-bold">
                                                +{Number(reward.stampsRequired ?? reward.stamps_required ?? 0) - 10}
                                            </div>
                                        )}
                                        {(Number(reward.stampsRequired ?? reward.stamps_required ?? 0) === 0) && (
                                            <span className="text-gray-400 text-sm">0</span>
                                        )}
                                    </div>
                                    <p className="text-xs text-orange-600 dark:text-orange-400 font-medium">
                                        {reward.stampsRequired ?? reward.stamps_required ?? 0} Stamps Required
                                    </p>
                                </div>
                            ) : (
                                <>
                                    <div className="flex items-center justify-center gap-1 text-orange-600 dark:text-orange-400">
                                        <Stamp className="h-3.5 w-3.5" />
                                        <span className="text-lg font-bold">
                                            {reward.stampsRequired ?? reward.stamps_required ?? 0}
                                        </span>
                                    </div>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Stamps Required</p>
                                </>
                            )}
                        </div>
                    )}

                    {/* Points Requirement */}
                    {hasPoints && (
                        <div className={`p-2.5 rounded-lg text-center ${(isStampCard || isHybrid) ? 'bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800/50' : 'bg-blue-50 dark:bg-blue-900/30'}`}>
                            <div className="flex items-center justify-center gap-1 text-blue-600 dark:text-blue-400">
                                <Star className="h-3.5 w-3.5" />
                                <span className="text-lg font-bold">
                                    {reward.pointsRequired ?? reward.points_required ?? reward.pointRequired ?? 0}
                                </span>
                            </div>
                            <p className="text-xs text-gray-500 dark:text-gray-400">Points Required</p>
                        </div>
                    )}

                    {/* Fallback if neither */}
                    {!hasStamps && !hasPoints && (
                        <div className="p-2.5 bg-gray-50 dark:bg-gray-800 rounded-lg text-center">
                            <span className="text-lg font-bold text-gray-900 dark:text-white">0</span>
                            <p className="text-xs text-gray-500 dark:text-gray-400">Points Required</p>
                        </div>
                    )}

                    <div className={`p-2.5 rounded-lg text-center ${isStampCard || isHybrid ? 'bg-gray-50 dark:bg-gray-800/50 border border-gray-100 dark:border-gray-800' : 'bg-gray-50 dark:bg-gray-800'} ${hasStamps && hasPoints ? 'col-span-2' : ''}`}>
                        <span className="text-lg font-bold text-gray-900 dark:text-white">
                            {reward.quantity ?? '∞'}
                        </span>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Quantity</p>
                    </div>
                </div>



                {/* Redemption metrics (compact, keeps the card height stable) */}
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-gray-100 pt-2 text-[10px] font-semibold uppercase tracking-wider dark:border-gray-800">
                    <span className="text-purple-500 dark:text-purple-400">
                        {reward.totalRedemptions ?? 0} redeemed
                    </span>
                    <span className="text-orange-500 dark:text-orange-400">
                        {reward.totalPointsRedeemed ?? 0} pts used
                    </span>
                </div>

                {/* View Customers / Award Footer */}
                {(onView || (isStampCard && onAwardStamp)) && (
                    <div className="flex gap-2 mt-3 pt-3 border-t border-gray-100 dark:border-gray-800">
                        {onView && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => onView(reward)}
                                className="flex-1 gap-2 text-xs h-9 bg-gray-50/50 hover:bg-gray-100 dark:bg-gray-800/50 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-400 font-semibold border border-gray-100 dark:border-gray-700 rounded-xl transition-all duration-200"
                            >
                                <Users className="h-3.5 w-3.5" />
                                View Customers
                            </Button>
                        )}
                        {/* Only show Award button if explicitly for stamp card and handler exists */}
                        {isStampCard && onAwardStamp && (
                            <Button
                                size="sm"
                                onClick={() => onAwardStamp(reward)}
                                className="flex-1 text-xs h-8 bg-orange-600 hover:bg-orange-700"
                            >
                                <Stamp className="h-3.5 w-3.5 mr-1" />
                                Award
                            </Button>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
