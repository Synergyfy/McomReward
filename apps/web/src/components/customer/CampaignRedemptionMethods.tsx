'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import Image from 'next/image';
import { CheckCircle2, Hash, Hand, Loader2, QrCode, User } from 'lucide-react';
import { toast } from 'sonner';
import { hasAuthSession } from '@/lib/auth-cookies';
import { useRouter } from 'next/navigation';
import {
  useClaimCode,
  useGetParticipantProfile,
  useGetUniqueCode,
  useUpdateCustomerNumber,
} from '@/services/customer-campaigns/hook';

interface CampaignRedemptionMethodsProps {
  campaignId: string;
}

function normalizeUkPhoneNumber(value: string): string | null {
  const digits = value.replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('00')) return normalizeUkPhoneNumber(digits.slice(2));
  if (digits.startsWith('44') && digits.length === 12) return `+${digits}`;
  if (digits.startsWith('0') && digits.length === 11) return `+44${digits.slice(1)}`;
  if (digits.length === 10 && /^[1-9]/.test(digits)) return `+44${digits}`;
  return null;
}

function formatUkLocalNumber(value?: string | null): string {
  if (!value) return '';
  const normalized = normalizeUkPhoneNumber(value) || value;
  return normalized.startsWith('+44') ? normalized.slice(3) : normalized;
}

export default function CampaignRedemptionMethods({
  campaignId,
}: CampaignRedemptionMethodsProps) {
  const router = useRouter();
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [isEnterCodeModalOpen, setIsEnterCodeModalOpen] = useState(false);
  const [isMerchantEnterCodeModalOpen, setIsMerchantEnterCodeModalOpen] = useState(false);
  const [isCustomerNumberModalOpen, setIsCustomerNumberModalOpen] = useState(false);
  const [enteredCode, setEnteredCode] = useState('');
  const [customerNumber, setCustomerNumber] = useState('');
  const [savedCustomerNumber, setSavedCustomerNumber] = useState<string | null>(null);

  const { data: uniqueCodeData } = useGetUniqueCode();
  const { data: participantProfile } = useGetParticipantProfile();
  const { mutateAsync: claimCode, isPending: isClaimingCode } = useClaimCode();
  const { mutateAsync: saveCustomerNumber, isPending: isSavingCustomerNumber } =
    useUpdateCustomerNumber();

  const requireAuth = () => {
    if (!hasAuthSession()) {
      router.push(`/login?campaignId=${campaignId}&redirect=/campaigns/${campaignId}/redeem-points`);
      return false;
    }
    return true;
  };

  const openQrModal = () => {
    if (!requireAuth()) return;
    setIsQrModalOpen(true);
  };

  const openEnterCodeModal = () => {
    if (!requireAuth()) return;
    setEnteredCode('');
    setIsEnterCodeModalOpen(true);
  };

  const openMerchantEnterCodeModal = () => {
    if (!requireAuth()) return;
    setEnteredCode('');
    setIsMerchantEnterCodeModalOpen(true);
  };

  const openCustomerNumberModal = () => {
    if (!requireAuth()) return;
    const existingNumber = savedCustomerNumber || participantProfile?.phoneNumber;
    setCustomerNumber(formatUkLocalNumber(existingNumber));
    setSavedCustomerNumber(null);
    setIsCustomerNumberModalOpen(true);
  };

  const methods = [
    {
      icon: QrCode,
      title: 'QR Code',
      description: 'Show your QR code to the merchant to redeem in store.',
      action: openQrModal,
    },
    {
      icon: Hash,
      title: 'Enter Code',
      description: 'Enter the redemption code provided by the merchant.',
      action: openEnterCodeModal,
    },
    {
      icon: Hand,
      title: 'Merchant Enters Code',
      description: 'Hand your device to the merchant to enter the redemption code.',
      action: openMerchantEnterCodeModal,
    },
    {
      icon: User,
      title: 'Customer Number',
      description: 'Provide your customer number to the merchant to redeem.',
      action: openCustomerNumberModal,
    },
  ];

  const handleCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = enteredCode.trim();
    if (!code) {
      toast.error('Please enter a code.');
      return;
    }
    if (code.length !== 9) {
      toast.error('Codes are 9 characters long.');
      return;
    }

    try {
      const data = await claimCode({ code, campaignId });
      toast.success(data.message || 'Code claimed successfully.');
      setIsEnterCodeModalOpen(false);
      setIsMerchantEnterCodeModalOpen(false);
      setEnteredCode('');
    } catch (error) {
      const apiMessage = (
        error as { response?: { data?: { message?: string | string[] } } }
      )?.response?.data?.message;
      const message = Array.isArray(apiMessage) ? apiMessage[0] : apiMessage;
      toast.error(message || 'Failed to redeem code. Please try again.');
    }
  };

  const handleCustomerNumberSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeUkPhoneNumber(customerNumber);
    if (!normalized) {
      toast.error('Enter a valid UK phone number, e.g. 07700 900123.');
      return;
    }

    try {
      const data = await saveCustomerNumber(normalized);
      setSavedCustomerNumber(data.customerNumber);
      setCustomerNumber(formatUkLocalNumber(data.customerNumber));
      toast.success(data.message);
    } catch (error) {
      const apiMessage = (
        error as { response?: { data?: { message?: string | string[] } } }
      )?.response?.data?.message;
      const message = Array.isArray(apiMessage) ? apiMessage[0] : apiMessage;
      toast.error(message || 'Failed to save customer number. Please try again.');
    }
  };

  return (
    <Card className="mt-12 shadow-sm border-gray-100">
      <CardHeader>
        <CardTitle className="text-2xl font-bold text-gray-900">
          Redeem with a merchant or code
        </CardTitle>
        <CardDescription className="text-base text-gray-600">
          Redeem in person by showing your QR code or customer number, or use a
          redemption code from the merchant.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {methods.map((method) => (
            <div
              key={method.title}
              className="rounded-xl border border-gray-100 bg-gray-50/60 p-4 flex flex-col gap-3"
            >
              <div className="flex items-center gap-2">
                <div className="bg-orange-600 text-white p-2 rounded-full">
                  <method.icon className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-gray-900">{method.title}</h3>
              </div>
              <p className="text-sm text-gray-600 flex-1">{method.description}</p>
              <Button onClick={method.action} className="w-full bg-orange-600 hover:bg-orange-700 text-white">
                Use {method.title}
              </Button>
            </div>
          ))}
        </div>
      </CardContent>

      {/* QR Code Modal */}
      <Dialog open={isQrModalOpen} onOpenChange={setIsQrModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Your QR Code</DialogTitle>
            <DialogDescription>
              Show this QR code to the merchant to redeem your reward.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center justify-center p-4">
            {uniqueCodeData?.uniqueCode ? (
              <>
                <Image
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(uniqueCodeData.uniqueCode)}`}
                  alt="QR Code"
                  width={200}
                  height={200}
                  className="w-48 h-48 mb-4"
                />
                <p className="text-lg font-bold tracking-widest">
                  {uniqueCodeData.uniqueCode}
                </p>
              </>
            ) : (
              <p>Loading QR Code...</p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Enter Code Modal */}
      <Dialog
        open={isEnterCodeModalOpen}
        onOpenChange={(open) => {
          setIsEnterCodeModalOpen(open);
          if (!open) setEnteredCode('');
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Enter Redemption Code</DialogTitle>
            <DialogDescription>
              Enter the 9-character redemption code provided by the merchant.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCodeSubmit} className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="redeem-code">Code</Label>
              <Input
                id="redeem-code"
                value={enteredCode}
                onChange={(e) => setEnteredCode(e.target.value)}
                placeholder="e.g., AB12CD34E"
                maxLength={9}
                autoCapitalize="off"
                autoCorrect="off"
                className="font-mono tracking-widest text-center text-lg"
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsEnterCodeModalOpen(false)}
                disabled={isClaimingCode}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isClaimingCode}>
                {isClaimingCode ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Redeeming...
                  </>
                ) : (
                  'Submit Code'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Merchant Enters Code Modal */}
      <Dialog
        open={isMerchantEnterCodeModalOpen}
        onOpenChange={(open) => {
          setIsMerchantEnterCodeModalOpen(open);
          if (!open) setEnteredCode('');
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Merchant Enters Code</DialogTitle>
            <DialogDescription>
              Hand your device to the merchant so they can enter the 9-character
              redemption code from their dashboard or receipt.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCodeSubmit} className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="merchant-redemption-code">Merchant Code</Label>
              <Input
                id="merchant-redemption-code"
                value={enteredCode}
                onChange={(e) => setEnteredCode(e.target.value)}
                placeholder="e.g., AB12CD34E"
                maxLength={9}
                autoCapitalize="off"
                autoCorrect="off"
                className="font-mono tracking-widest text-center text-lg"
                required
              />
              <p className="text-xs text-gray-500">
                The merchant generates this code when redeeming a reward.
              </p>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsMerchantEnterCodeModalOpen(false)}
                disabled={isClaimingCode}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isClaimingCode}>
                {isClaimingCode ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Redeeming...
                  </>
                ) : (
                  'Submit Code'
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Customer Number Modal */}
      <Dialog
        open={isCustomerNumberModalOpen}
        onOpenChange={(open) => {
          setIsCustomerNumberModalOpen(open);
          if (!open) {
            setSavedCustomerNumber(null);
            setCustomerNumber('');
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Customer Number</DialogTitle>
            <DialogDescription>
              Enter your UK phone number. The merchant can use this customer
              number to redeem rewards for you.
            </DialogDescription>
          </DialogHeader>

          {savedCustomerNumber ? (
            <>
              <div className="flex flex-col items-center gap-3 py-6 text-center">
                <CheckCircle2 className="h-10 w-10 text-green-600" />
                <p className="font-semibold text-gray-900">Customer number saved</p>
                <p className="text-xl font-bold tracking-wide text-orange-600">
                  {savedCustomerNumber}
                </p>
                <p className="text-sm text-gray-500">
                  Provide this number to the merchant to redeem your reward.
                </p>
              </div>
              <DialogFooter>
                <Button onClick={() => setIsCustomerNumberModalOpen(false)}>
                  Done
                </Button>
              </DialogFooter>
            </>
          ) : (
            <form onSubmit={handleCustomerNumberSubmit} className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="redeem-customer-number">UK Phone Number</Label>
                <div className="flex items-center">
                  <span className="inline-flex h-10 items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm font-medium text-muted-foreground">
                    +44
                  </span>
                  <Input
                    id="redeem-customer-number"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    value={customerNumber}
                    onChange={(e) => setCustomerNumber(e.target.value)}
                    placeholder="7700 900123"
                    className="rounded-l-none"
                    required
                  />
                </div>
                <p className="text-xs text-gray-500">
                  UK numbers only. You can enter 07700 900123 or 7700 900123.
                </p>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsCustomerNumberModalOpen(false)}
                  disabled={isSavingCustomerNumber}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isSavingCustomerNumber}>
                  {isSavingCustomerNumber ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    'Save Customer Number'
                  )}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
