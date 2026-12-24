'use client';

import React, { useEffect, ReactNode } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  useCreateStampPackage,
  useUpdateStampPackage,
} from '@/services/financials';
import { useGetAdminPlans } from '@/services/admin/plans';
import { useGetAdminAccessPassPlans } from '@/services/admin/access-passes';
import {
  StampPackage,
  StampPackageCreateInput,
} from '@/services/financials/types';
import { PlanVariantSelector } from '@/components/admin/plans/PlanVariantSelector';
import {
  derivePlanIdsFromVariantIds,
  resolveVariantIdsFromLegacyPlanIds,
} from '@/lib/plan-variants';
import { AxiosError } from 'axios';

const stampPackageSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  stamps: z.number().int().positive('Stamps must be a positive integer'),
  price: z.number().min(0, 'Price cannot be negative'),
  plan_variant_ids: z.array(z.string()).optional(),
  access_pass_ids: z.array(z.string()).optional(),
  is_active: z.boolean().optional(),
});

type FormInput = z.infer<typeof stampPackageSchema>;

interface AddEditStampPackageModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialData?: StampPackage;
  onSave: (pkg: StampPackage) => void;
  onShowFeedback: (title: string, description: ReactNode, actionText?: string) => void;
}

export const AddEditStampPackageModal: React.FC<AddEditStampPackageModalProps> = ({
  isOpen,
  onClose,
  initialData,
  onSave,
  onShowFeedback,
}) => {
  const createMutation = useCreateStampPackage();
  const updateMutation = useUpdateStampPackage();
  const { data: plans } = useGetAdminPlans();
  const { data: accessPasses = [], isLoading: isLoadingAccessPasses } =
    useGetAdminAccessPassPlans();

  const {
    control,
    handleSubmit,
    register,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormInput>({
    resolver: zodResolver(stampPackageSchema) as any,
    defaultValues: {
      name: '',
      stamps: 10,
      price: 10,
      plan_variant_ids: [],
      access_pass_ids: [],
      is_active: true,
    },
  });

  const watchedPlanVariantIds = watch('plan_variant_ids') || [];
  const watchedAccessPassIds = watch('access_pass_ids') || [];

  useEffect(() => {
    if (!isOpen) return;
    if (initialData) {
      const variantIds =
        initialData.planVariants && initialData.planVariants.length > 0
          ? initialData.planVariants.map((variant) => variant.id)
          : resolveVariantIdsFromLegacyPlanIds(
              plans ?? [],
              (initialData.plans ?? []).map((plan) => plan.id),
            );
      reset({
        name: initialData.name,
        stamps: initialData.stamps,
        price: Number(initialData.price),
        plan_variant_ids: variantIds,
        access_pass_ids: (initialData.accessPasses ?? []).map(
          (accessPass) => accessPass.id,
        ),
        is_active: initialData.is_active ?? true,
      });
    } else {
      reset({
        name: '',
        stamps: 10,
        price: 10,
        plan_variant_ids: [],
        access_pass_ids: [],
        is_active: true,
      });
    }
  }, [initialData, isOpen, plans, reset]);

  const onSubmit = async (data: FormInput) => {
    try {
      const selectedVariantIds = data.plan_variant_ids || [];
      const selectedAccessPassIds = data.access_pass_ids || [];
      const payload: StampPackageCreateInput = {
        name: data.name,
        stamps: data.stamps,
        price: data.price,
        is_active: data.is_active ?? true,
        plan_ids: derivePlanIdsFromVariantIds(plans ?? [], selectedVariantIds),
        plan_variant_ids: selectedVariantIds,
        access_pass_ids: selectedAccessPassIds,
      };

      const savedPackage = initialData
        ? await updateMutation.mutateAsync({ id: initialData.id, ...payload })
        : await createMutation.mutateAsync(payload);
      onSave(savedPackage);
    } catch (error: unknown) {
      let errorMessage = 'An unknown error occurred.';
      if (error instanceof AxiosError) {
        errorMessage = error.response?.data?.message || error.message;
      } else if (error instanceof Error) {
        errorMessage = error.message;
      }
      onShowFeedback('Error', errorMessage, 'OK');
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>
            {initialData ? 'Edit' : 'Create'} Stamp Package
          </DialogTitle>
          <DialogDescription>
            Configure the details of the stamp package for businesses to
            purchase.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="stamp-name">Package Name</Label>
              <Input id="stamp-name" {...register('name')} />
              {errors.name && (
                <p className="text-red-500 text-sm">{errors.name.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="stamps">Stamps</Label>
              <Input
                id="stamps"
                type="number"
                {...register('stamps', { valueAsNumber: true })}
              />
              {errors.stamps && (
                <p className="text-red-500 text-sm">{errors.stamps.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="stamp-price">Price (£)</Label>
              <Input
                id="stamp-price"
                type="number"
                step="0.01"
                {...register('price', { valueAsNumber: true })}
              />
              {errors.price && (
                <p className="text-red-500 text-sm">{errors.price.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Applicable Plans, Variants &amp; Access Passes</Label>
            <p className="text-sm text-muted-foreground">
              Select a plan and variants, or standalone access passes that can
              purchase this package. If none are selected, it&apos;s available
              to all.
            </p>
            {isLoadingAccessPasses ? (
              <p>Loading targets...</p>
            ) : (
              <PlanVariantSelector
                plans={plans ?? []}
                selectedVariantIds={watchedPlanVariantIds}
                onChange={(ids) =>
                  setValue('plan_variant_ids', ids, { shouldDirty: true })
                }
                maxHeightClassName="max-h-40"
                accessPasses={accessPasses}
                selectedAccessPassIds={watchedAccessPassIds}
                onAccessPassChange={(ids) =>
                  setValue('access_pass_ids', ids, { shouldDirty: true })
                }
                accessPassesLoading={isLoadingAccessPasses}
              />
            )}
          </div>

          <div className="flex items-center space-x-2">
            <Controller
              name="is_active"
              control={control}
              render={({ field }) => (
                <Switch
                  id="stamp-is-active"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              )}
            />
            <Label htmlFor="stamp-is-active">Package is Active</Label>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending || updateMutation.isPending}
            >
              {createMutation.isPending || updateMutation.isPending
                ? 'Saving...'
                : 'Save Package'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
