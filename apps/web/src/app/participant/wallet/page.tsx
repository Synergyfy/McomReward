'use client';

import { CustomerBottomNav } from '@/components/dashboard-access/CustomerBottomNav';
import React from 'react';
import { useGetWallet, useGetWalletTransactions } from '@/services/wallet/hook';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  AlertCircle,
  ExternalLink,
  History,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Wallet as WalletIcon,
} from 'lucide-react';
import { format } from 'date-fns';

export default function ParticipantWalletPage() {
  const {
    data: wallet,
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useGetWallet();
  const { data: centralTransactions = [], isLoading: isTransactionsLoading } =
    useGetWalletTransactions();

  const hasCentralWallet =
    wallet?.centralBalance !== undefined ||
    wallet?.centralAvailableBalance !== undefined;
  const centralUnavailable =
    Boolean(wallet?.centralConfigured) && !hasCentralWallet;
  const centralFallbackUrl = `${(
    process.env.NEXT_PUBLIC_CENTRAL_HUB_URL ||
    process.env.NEXT_PUBLIC_MCOM_SOLUTIONS_URL ||
    'http://localhost:3000'
  ).replace(/\/$/, '')}/dashboard/wallet`;
  const centralWalletUrl = wallet?.topUpUrl || centralFallbackUrl;

  const transactions = centralTransactions
    .map((tx) => {
      const rawAmount = Number(tx.amount ?? 0);
      const isDebit = String(tx.type || '').toUpperCase() === 'DEBIT';
      return {
        id: tx.id,
        type: tx.type || tx.category || 'TRANSACTION',
        reference: tx.reference || tx.description || 'Wallet transaction',
        amount: isDebit ? -Math.abs(rawAmount) : rawAmount,
        date: tx.processedAt || tx.createdAt || '',
      };
    })
    .sort((a, b) => {
      const dateA = new Date(a.date).getTime();
      const dateB = new Date(b.date).getTime();
      return (isNaN(dateB) ? 0 : dateB) - (isNaN(dateA) ? 0 : dateA);
    });

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 rounded-3xl border border-red-200 bg-white p-10 text-center">
        <AlertCircle className="mx-auto h-10 w-10 text-red-500" />
        <h1 className="text-2xl font-extrabold text-gray-900">
          Unable to load your wallet
        </h1>
        <p className="text-sm text-gray-500">
          We could not reach the MCOM wallet service. Please try again.
        </p>
        <Button onClick={() => refetch()} className="gap-2">
          <RefreshCw className="h-4 w-4" /> Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-32 text-gray-800">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-gray-900">
            My Wallet
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Your MCOM Central wallet is shared across all MCOM applications.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => refetch()}
          disabled={isRefetching}
          className="gap-2 self-start sm:self-auto"
        >
          <RefreshCw
            className={`h-4 w-4 ${isRefetching ? 'animate-spin' : ''}`}
          />
          Sync Balance
        </Button>
      </div>

      {wallet?.centralError && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">MCOM Central wallet unavailable</p>
            <p className="mt-0.5">{wallet.centralError}</p>
          </div>
        </div>
      )}

      {!wallet?.centralConfigured && (
        <div className="flex items-start gap-3 rounded-2xl border border-gray-200 bg-white p-4 text-sm text-gray-600">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-gray-400" />
          <div>
            <p className="font-semibold text-gray-800">
              MCOM Central wallet is not configured
            </p>
            <p className="mt-0.5">
              Contact your administrator to enable the shared MCOM wallet for
              this platform.
            </p>
          </div>
        </div>
      )}

      <Card className="relative overflow-hidden border-indigo-200/60 bg-gradient-to-br from-indigo-950 via-slate-900 to-indigo-900 text-white shadow-xl">
        <div className="pointer-events-none absolute -bottom-10 -right-10 h-48 w-48 rounded-full bg-indigo-500/15 blur-2xl" />
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-indigo-300" />
            <CardTitle className="text-sm font-semibold text-indigo-100">
              MCOM Central Wallet
            </CardTitle>
          </div>
          {wallet?.centralLinked && (
            <Badge
              variant="outline"
              className={
                hasCentralWallet
                  ? 'border-emerald-400/30 bg-emerald-500/20 text-emerald-200'
                  : 'border-amber-400/30 bg-amber-500/20 text-amber-100'
              }
            >
              {hasCentralWallet
                ? wallet?.centralStatus || 'ACTIVE'
                : 'UNAVAILABLE'}
            </Badge>
          )}
        </CardHeader>
        <CardContent className="space-y-6 pt-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-indigo-200/80">
              Available Balance
            </p>
            <p className="mt-1 text-5xl font-black tracking-tight text-white">
              {hasCentralWallet
                ? `£${Number(
                    wallet?.centralAvailableBalance ??
                      wallet?.centralBalance ??
                      0,
                  ).toFixed(2)}`
                : '—'}
            </p>
            {hasCentralWallet && (
              <p className="mt-2 text-xs text-indigo-200/80">
                Total Balance: £
                {Number(wallet?.centralBalance ?? 0).toFixed(2)}{' '}
                {wallet?.centralCurrency || 'GBP'}
              </p>
            )}
            {!hasCentralWallet && centralUnavailable && (
              <p className="mt-2 text-xs text-amber-200">
                {wallet?.centralLinked
                  ? 'Unable to load the central balance right now.'
                  : 'Your MCOM account is not linked to this profile yet.'}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-3 border-t border-indigo-800/60 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-indigo-200/80">
              Top-ups, refunds, and ecosystem purchases are managed in MCOM
              Central.
            </p>
            <a
              href={centralWalletUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-indigo-950 transition-colors hover:bg-indigo-50"
            >
              Open MCOM Central Wallet
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-3xl border-gray-200 shadow-sm">
        <CardHeader className="flex flex-row items-center gap-2">
          <History className="h-5 w-5 text-orange-600" />
          <CardTitle className="text-lg font-bold text-gray-900">
            Central Wallet Transactions
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isTransactionsLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
            </div>
          ) : transactions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50/60 py-12 text-center">
              <WalletIcon className="mx-auto mb-3 h-8 w-8 text-gray-300" />
              <p className="font-semibold text-gray-600">
                No wallet transactions yet
              </p>
              <p className="mt-1 text-xs text-gray-400">
                Transactions from MCOM applications will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {transactions.map((tx) => {
                const date = new Date(tx.date);
                const dateLabel = isNaN(date.getTime())
                  ? '—'
                  : format(date, 'dd MMM yyyy, HH:mm');
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-4 py-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-gray-900">
                        {tx.reference}
                      </p>
                      <p className="mt-0.5 text-xs capitalize text-gray-400">
                        {String(tx.type).replace(/_/g, ' ').toLowerCase()} •{' '}
                        {dateLabel}
                      </p>
                    </div>
                    <p
                      className={`shrink-0 text-sm font-extrabold ${
                        tx.amount > 0 ? 'text-green-600' : 'text-red-500'
                      }`}
                    >
                      {tx.amount > 0 ? '+' : tx.amount < 0 ? '-' : ''}£
                      {Math.abs(tx.amount).toFixed(2)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <CustomerBottomNav />
    </div>
  );
}
