'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  CATALOG_VERSION,
  canAccessPage,
  filterNavigation,
  getPageDecision as getCatalogPageDecision,
  getRouteGate as getCatalogRouteGate,
  normalizePathname,
  resolveAudience,
  resolveRoute,
  type DashboardAccessState,
  type FilteredNavigation,
  type PageDecision,
  type RouteGateResult,
  type Surface,
  type SurfaceSnapshot,
} from '@mcom/dashboard-access';
import { getSessionTokenPayload } from '@/lib/auth-cookies';
import {
  fetchMyDashboardAccess,
  getApiErrorMessage,
} from '@/services/dashboard-access';

export interface DashboardAccessContextValue {
  surface: Surface;
  version: number;
  catalogVersion: string;
  states: DashboardAccessState[];
  snapshot: SurfaceSnapshot;
  isLoading: boolean;
  isRefreshing: boolean;
  error: Error | null;
  refresh: () => Promise<void>;
  canAccessPage: (pageKey: string) => boolean;
  getPageDecision: (pageKey: string) => PageDecision | null;
  getRouteGate: (pathname: string) => RouteGateResult;
  visibleNavigation: FilteredNavigation;
}

const DashboardAccessContext = createContext<DashboardAccessContextValue | null>(null);

export function DashboardAccessLoading({ surface }: { surface?: Surface }) {
  return (
    <div
      className="min-h-screen bg-gray-50 flex"
      data-testid="dashboard-access-loading"
      aria-busy="true"
      aria-label="Loading dashboard navigation"
    >
      <aside className="hidden md:flex w-64 shrink-0 flex-col gap-3 border-r border-gray-200 bg-white p-4">
        <div className="h-10 w-36 rounded-lg bg-gray-200 animate-pulse" />
        <div className="h-14 w-full rounded-lg bg-gray-100 animate-pulse" />
        {Array.from({ length: 10 }).map((_, index) => (
          <div key={index} className="h-8 w-full rounded-lg bg-gray-100 animate-pulse" />
        ))}
      </aside>
      <div className="flex-1 p-4 sm:p-6">
        <div className="h-14 w-full rounded-lg bg-white border border-gray-200 animate-pulse" />
        <div className="mt-6 space-y-4">
          <div className="h-8 w-48 rounded bg-gray-200 animate-pulse" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="h-28 rounded-xl bg-white border border-gray-200 animate-pulse"
              />
            ))}
          </div>
          <p className="sr-only">
            Loading {surface === 'customer' ? 'customer' : 'business'} dashboard navigation…
          </p>
        </div>
      </div>
    </div>
  );
}

export function DashboardAccessError({
  message,
  onRetry,
  retrying,
  retryLabel = 'Try again',
}: {
  message: string;
  onRetry: () => void;
  retrying?: boolean;
  retryLabel?: string;
}) {
  return (
    <div
      className="min-h-screen bg-gray-50 flex items-center justify-center p-6"
      data-testid="dashboard-access-error"
    >
      <div
        role="alert"
        className="max-w-md w-full rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm"
      >
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-orange-100 text-orange-600 text-xl font-bold">
          !
        </div>
        <h1 className="text-xl font-semibold text-gray-900">
          We couldn’t load your dashboard access
        </h1>
        <p className="mt-2 text-sm text-gray-600">{message}</p>
        <p className="mt-2 text-xs text-gray-500">
          For your security, dashboard pages are unavailable until access can be verified.
        </p>
        <button
          type="button"
          onClick={onRetry}
          disabled={retrying}
          className="mt-5 inline-flex items-center justify-center rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
        >
          {retrying ? 'Retrying…' : retryLabel}
        </button>
      </div>
    </div>
  );
}

export function DashboardAccessProvider({
  children,
  loadingFallback,
}: {
  children: React.ReactNode;
  loadingFallback?: React.ReactNode;
}) {
  const pathname = usePathname() || '/';
  const [forcedDeniedKeys, setForcedDeniedKeys] = useState<Set<string>>(new Set());
  const lastLoadedAtRef = useRef<number>(0);
  const previousIdentityRef = useRef<string | null>(null);

  const identity = getSessionTokenPayload();
  const userId = identity?.sub || 'anonymous';
  const role = identity?.role || 'anonymous';
  const audience = resolveAudience(role) || 'unsupported';

  const query = useQuery({
    queryKey: ['dashboard-access', 'me', userId, audience],
    queryFn: fetchMyDashboardAccess,
    staleTime: 5_000,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchOnMount: true,
    retry: 1,
  });

  useEffect(() => {
    if (query.dataUpdatedAt) {
      lastLoadedAtRef.current = Date.now();
      setForcedDeniedKeys(new Set());
    }
  }, [query.dataUpdatedAt]);

  // Re-key/clear when the authenticated user changes.
  useEffect(() => {
    const identityKey = `${userId}:${audience}`;
    if (previousIdentityRef.current && previousIdentityRef.current !== identityKey) {
      setForcedDeniedKeys(new Set());
      lastLoadedAtRef.current = 0;
    }
    previousIdentityRef.current = identityKey;
  }, [userId, audience]);

  const { refetch } = query;
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const refreshIfStale = () => {
      if (Date.now() - lastLoadedAtRef.current > 5_000) {
        void refetch();
      }
    };
    const onPageShow = () => {
      void refetch();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshIfStale();
    };
    const onFocus = () => refreshIfStale();
    const onReconnect = () => {
      void refetch();
    };
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onReconnect);
    window.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onReconnect);
      window.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refetch]);

  // Navigation clears forced 403 denial; refresh when the snapshot is stale.
  useEffect(() => {
    setForcedDeniedKeys(new Set());
    if (!query.data) return;
    if (Date.now() - lastLoadedAtRef.current > 5_000) {
      void refetch();
    }
  }, [pathname, query.data, refetch]);

  // A typed 403 from an API only force-denies the current route when that
  // rejected page is the page currently being viewed. Always trigger a refetch.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onDisabled = (event: Event) => {
      const pageKey = (event as CustomEvent<{ pageKey?: string }>).detail?.pageKey;
      if (!pageKey) return;
      const surface = query.data?.surface;
      if (surface) {
        const match = resolveRoute(surface, pathname);
        if (match?.page.key === pageKey) {
          setForcedDeniedKeys((previous) => {
            if (previous.has(pageKey)) return previous;
            const next = new Set(previous);
            next.add(pageKey);
            return next;
          });
        }
      }
      void refetch();
    };
    window.addEventListener('dashboard-access:page-disabled', onDisabled);
    return () => window.removeEventListener('dashboard-access:page-disabled', onDisabled);
  }, [pathname, query.data?.surface, refetch]);

  const snapshot = query.data;
  const remoteError = query.error
    ? getApiErrorMessage(query.error)
    : snapshot && snapshot.catalogVersion !== CATALOG_VERSION
      ? 'The dashboard catalog was updated after this page was loaded. Reload to continue safely.'
      : null;

  if (remoteError) {
    return (
      <DashboardAccessError
        message={remoteError}
        retryLabel={snapshot && snapshot.catalogVersion !== CATALOG_VERSION ? 'Reload' : 'Try again'}
        onRetry={() => {
          if (snapshot && snapshot.catalogVersion !== CATALOG_VERSION) {
            window.location.reload();
          } else {
            void query.refetch();
          }
        }}
        retrying={query.isFetching}
      />
    );
  }

  if (query.isPending || !snapshot) {
    return <>{loadingFallback ?? <DashboardAccessLoading />}</>;
  }

  const surface = snapshot.surface;
  const states = snapshot.states;

  const refresh = async () => {
    setForcedDeniedKeys(new Set());
    await query.refetch();
  };

  const canAccess = (pageKey: string) => canAccessPage(surface, states, pageKey);
  const getDecision = (pageKey: string) => getCatalogPageDecision(surface, states, pageKey);
  const getGate = (targetPathname: string): RouteGateResult => {
    const normalized = normalizePathname(targetPathname);
    const otherSurface: Surface = surface === 'business' ? 'customer' : 'business';
    const otherSurfaceRouteExists = Boolean(resolveRoute(otherSurface, normalized));
    const gate = getCatalogRouteGate(surface, states, normalized, { otherSurfaceRouteExists });
    if (gate.status === 'allowed' && forcedDeniedKeys.has(gate.pageKey)) {
      const cause = { entityType: 'page' as const, entityKey: gate.pageKey, reason: 'page' as const };
      return {
        ...gate,
        status: 'disabled',
        decision: {
          ...gate.decision,
          allowed: false,
          hiddenBy: [cause],
        },
        hiddenBy: [cause],
      };
    }
    return gate;
  };

  const value: DashboardAccessContextValue = {
    surface,
    version: snapshot.version,
    catalogVersion: snapshot.catalogVersion,
    states,
    snapshot,
    isLoading: false,
    isRefreshing: query.isFetching,
    error: null,
    refresh,
    canAccessPage: canAccess,
    getPageDecision: getDecision,
    getRouteGate: getGate,
    visibleNavigation: filterNavigation(surface, states),
  };

  return (
    <DashboardAccessContext.Provider value={value}>
      {children}
    </DashboardAccessContext.Provider>
  );
}

export function useDashboardAccess(): DashboardAccessContextValue {
  const context = useContext(DashboardAccessContext);
  if (!context) {
    throw new Error('useDashboardAccess must be used inside DashboardAccessProvider');
  }
  return context;
}

export function useDashboardAccessOptional(): DashboardAccessContextValue | null {
  return useContext(DashboardAccessContext);
}
