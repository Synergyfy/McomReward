'use client';

import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { PaymentProvider } from '@/services/payment/types';
import { StampPackage } from '@/services/business-stamp-rewards/types-stamp-packages';
import {
  useBuyStampPackage,
  useConfirmStampPackagePurchase,
} from '@/services/business-stamp-rewards/hook-stamp-packages';
import { Elements } from '@stripe/react-stripe-js';
import { stripePromise } from '@/components/stripe-provider';
import StripePaymentForm from '@/components/stripe-payment-form';
import { toast } from 'sonner';
import { Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface BuyStampPackageModalProps {
  isOpen: boolean;
  onClose: () => void;
  stampPackage: StampPackage | null;
  onPurchaseSuccess: () => void;
}

const BuyStampPackageModal: React.FC<BuyStampPackageModalProps> = ({
  isOpen,
  onClose,
  stampPackage,
  onPurchaseSuccess,
}) => {
  const router = useRouter();
  const [selectedProvider, setSelectedProvider] = useState<PaymentProvider>(
    PaymentProvider.STRIPE,
  );
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [approvalUrl, setApprovalUrl] = useState<string | null>(null);
  const [checkoutId, setCheckoutId] = useState<string | null>(null);

  const { mutate: buyPackage, isPending: isInitiatingBuy } =
    useBuyStampPackage();
  const { mutate: confirmPurchase, isPending: isConfirmingPurchase } =
    useConfirmStampPackagePurchase();

  useEffect(() => {
    if (!isOpen) {
      setSelectedProvider(PaymentProvider.STRIPE);
      setClientSecret(null);
      setApprovalUrl(null);
      setCheckoutId(null);
    }
  }, [isOpen]);

  const handleBuyPackage = () => {
    if (!stampPackage) return;

    buyPackage(
      { packageId: stampPackage.id, provider: selectedProvider },
      {
        onSuccess: (data) => {
          if (data.checkoutId) setCheckoutId(data.checkoutId);

          if (selectedProvider === PaymentProvider.STRIPE && data.clientSecret) {
            setClientSecret(data.clientSecret);
            toast.info(
              'Stripe payment initiated. Please complete the payment details.',
            );
          } else if (
            selectedProvider === PaymentProvider.PAYPAL &&
            data.approvalUrl
          ) {
            setApprovalUrl(data.approvalUrl);
            toast.info('Redirecting to PayPal...');
            window.location.href = data.approvalUrl;
          } else {
            toast.error(
              'Failed to initiate payment. No payment handle was returned.',
            );
          }
        },
        onError: (error) => {
          console.error('Failed to initiate stamp package purchase:', error);
          toast.error('Failed to initiate payment. Please try again.');
        },
      },
    );
  };

  const handleStripePaymentSuccess = (transactionId: string) => {
    if (!stampPackage) return;

    confirmPurchase(
      {
        transactionId,
        provider: PaymentProvider.STRIPE,
        checkoutId: checkoutId || undefined,
      },
      {
        onSuccess: () => {
          toast.success('Stamp package purchased successfully!');
          onPurchaseSuccess();
          onClose();
          router.refresh();
        },
        onError: (error) => {
          console.error('Failed to confirm stamp purchase:', error);
          toast.error('Failed to confirm purchase. Please contact support.');
        },
      },
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>Purchase Stamps: {stampPackage?.name}</DialogTitle>
          <DialogDescription>
            {stampPackage
              ? `Get ${stampPackage.stamps} stamps for £${Number(stampPackage.price).toFixed(2)}.`
              : 'Select a package to purchase.'}
          </DialogDescription>
        </DialogHeader>

        {!stampPackage ? (
          <p className="text-center text-gray-500">No package selected.</p>
        ) : (
          <div className="space-y-4 py-4 overflow-y-auto max-h-[60vh] pr-2">
            <h3 className="text-lg font-semibold">Payment Method</h3>
            <RadioGroup
              value={selectedProvider}
              onValueChange={(value: PaymentProvider) => {
                setSelectedProvider(value);
                setClientSecret(null);
                setApprovalUrl(null);
                setCheckoutId(null);
              }}
              className="grid grid-cols-2 gap-4"
            >
              <Label
                htmlFor="stamp-stripe"
                className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer transition-all"
              >
                <RadioGroupItem
                  id="stamp-stripe"
                  value={PaymentProvider.STRIPE}
                  className="sr-only"
                />
                <span className="text-sm font-medium">Stripe</span>
              </Label>
              <Label
                htmlFor="stamp-paypal"
                className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary cursor-pointer transition-all"
              >
                <RadioGroupItem
                  id="stamp-paypal"
                  value={PaymentProvider.PAYPAL}
                  className="sr-only"
                />
                <span className="text-sm font-medium">PayPal</span>
              </Label>
            </RadioGroup>

            {isInitiatingBuy && (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Initiating
                payment...
              </div>
            )}

            {selectedProvider === PaymentProvider.STRIPE &&
              !clientSecret &&
              !isInitiatingBuy && (
                <Button onClick={handleBuyPackage} className="w-full">
                  Proceed with Stripe
                </Button>
              )}

            {selectedProvider === PaymentProvider.STRIPE &&
              clientSecret &&
              stripePromise && (
                <Elements stripe={stripePromise} options={{ clientSecret }}>
                  <StripePaymentForm
                    onSuccess={handleStripePaymentSuccess}
                    returnUrl={
                      typeof window !== 'undefined'
                        ? `${window.location.origin}/payment/point-package/callback${
                            checkoutId
                              ? `?checkoutId=${encodeURIComponent(checkoutId)}`
                              : ''
                          }&kind=stamp`
                        : undefined
                    }
                  />
                </Elements>
              )}

            {selectedProvider === PaymentProvider.PAYPAL &&
              !approvalUrl &&
              !isInitiatingBuy && (
                <Button onClick={handleBuyPackage} className="w-full">
                  Proceed with PayPal
                </Button>
              )}

            {selectedProvider === PaymentProvider.PAYPAL && approvalUrl && (
              <a
                href={approvalUrl}
                className="w-full py-3 px-4 bg-[#0070BA] hover:bg-[#003087] text-white rounded-lg font-semibold text-center block"
              >
                Continue to PayPal
              </a>
            )}

            {isConfirmingPurchase && (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Confirming
                purchase...
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          <Button
            variant="outline"
            onClick={onClose}
            disabled={isInitiatingBuy || isConfirmingPurchase}
          >
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default BuyStampPackageModal;
