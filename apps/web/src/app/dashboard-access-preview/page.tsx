'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getPageNode,
  getSection,
  getRouteGate,
  normalizePathname,
  resolveRoute,
  type DashboardAccessState,
  type Surface,
} from '@mcom/dashboard-access';
import { DashboardNav } from '@/components/dashboard-access/DashboardNav';
import { AccessDenied } from '@/components/dashboard-access/AccessDenied';
import {
  PREVIEW_MESSAGE_SOURCE,
  getAllowedPreviewAdminOrigins,
  parsePreviewMessage,
  type PreviewDraftMessage,
  type PreviewViewport,
} from '@/lib/dashboard-access-preview';
import { verifyDashboardAccessPreviewToken } from '@/services/dashboard-access';

type VerifyState =
  | { status: 'verifying' }
  | { status: 'verified'; expiresAt: string | null }
  | { status: 'error'; message: string };

function isValidDraftState(surface: Surface, state: DashboardAccessState): boolean {
  if (state.surface !== surface) return false;
  if (state.entityType === 'section') return Boolean(getSection(surface, state.entityKey));
  return Boolean(getPageNode(surface, state.entityKey));
}

export default function DashboardAccessPreviewPage() {
  const [verifyState, setVerifyState] = useState<VerifyState>({ status: 'verifying' });
  const [surface, setSurface] = useState<Surface>('business');
  const [states, setStates] = useState<DashboardAccessState[]>([]);
  const [viewport, setViewport] = useState<PreviewViewport>('desktop');
  const [pathname, setPathname] = useState<string>('/dashboard');
  const [draftReceived, setDraftReceived] = useState(false);
  const [urlInput, setUrlInput] = useState('/dashboard');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [messageError, setMessageError] = useState<string | null>(null);
  const iframeParentOriginRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const rawHash = window.location.hash.startsWith('#')
      ? window.location.hash.slice(1)
      : window.location.hash;
    const params = new URLSearchParams(rawHash);
    const token = params.get('token');
    // Clear the token fragment from history immediately.
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}`,
    );

    if (!token) {
      setVerifyState({
        status: 'error',
        message: 'This preview link is missing its preview token.',
      });
      return;
    }

    verifyDashboardAccessPreviewToken(token)
      .then((result) => {
        if (cancelled) return;
        setVerifyState({ status: 'verified', expiresAt: result.expiresAt });
        const allowedOrigins = getAllowedPreviewAdminOrigins();
        let targetOrigin = allowedOrigins[0] || window.location.origin;
        try {
          const referrerOrigin = document.referrer
            ? new URL(document.referrer).origin
            : null;
          if (referrerOrigin && allowedOrigins.includes(referrerOrigin)) {
            targetOrigin = referrerOrigin;
          }
        } catch {
          // Fall back to the configured allowed origin.
        }
        iframeParentOriginRef.current = targetOrigin;
        window.parent.postMessage(
          {
            source: PREVIEW_MESSAGE_SOURCE,
            type: 'ready',
            expiresAt: result.expiresAt,
          },
          targetOrigin,
        );
      })
      .catch((error: Error) => {
        if (cancelled) return;
        setVerifyState({
          status: 'error',
          message: error.message || 'Preview token is invalid or expired.',
        });
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const allowedOrigins = getAllowedPreviewAdminOrigins();
    const onMessage = (event: MessageEvent) => {
      // Explicit origin + source validation; ignore anything else.
      if (!allowedOrigins.includes(event.origin)) return;
      if (event.source !== window.parent) return;
      const parsed = parsePreviewMessage(event.data);
      if (!parsed || parsed.type !== 'draft') return;
      const draft = parsed as PreviewDraftMessage;
      if (!draft.states.every((state) => isValidDraftState(draft.surface, state))) {
        setMessageError('Ignored an invalid preview draft payload.');
        return;
      }
      setMessageError(null);
      setSurface(draft.surface);
      setStates(draft.states);
      setViewport(draft.viewport);
      setDraftReceived(true);
      setUrlInput((previous) => {
        const normalizedPrevious = normalizePathname(previous);
        const owner = resolveRoute(draft.surface, normalizedPrevious);
        const root = draft.surface === 'business' ? '/dashboard' : '/participant';
        return owner || normalizedPrevious === root ? previous : root;
      });
      setPathname((previous) => {
        const normalizedPrevious = normalizePathname(previous);
        const owner = resolveRoute(draft.surface, normalizedPrevious);
        const root = draft.surface === 'business' ? '/dashboard' : '/participant';
        return owner || normalizedPrevious === root ? normalizedPrevious : root;
      });
      const targetOrigin = iframeParentOriginRef.current || event.origin;
      window.parent.postMessage(
        {
          source: PREVIEW_MESSAGE_SOURCE,
          type: 'draft-applied',
          requestId: draft.requestId,
        },
        targetOrigin,
      );
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const rootPath = surface === 'business' ? '/dashboard' : '/participant';

  const navigate = useCallback((href: string) => {
    const normalized = normalizePathname(href);
    setPathname(normalized);
    setUrlInput(normalized);
    setDrawerOpen(false);
  }, []);

  const gate = useMemo(() => {
    if (!draftReceived) return null;
    const otherSurface = surface === 'business' ? 'customer' : 'business';
    return getRouteGate(surface, states, pathname, {
      otherSurfaceRouteExists: Boolean(resolveRoute(otherSurface, pathname)),
    });
  }, [draftReceived, stateKey(states), surface, pathname]);

  const submitSimulatedUrl = (event: React.FormEvent) => {
    event.preventDefault();
    const normalized = normalizePathname(urlInput || rootPath);
    setUrlInput(normalized);
    setPathname(normalized);
    setDrawerOpen(false);
  };

  if (verifyState.status === 'verifying') {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-600 shadow-sm">
          Verifying preview link…
        </div>
      </div>
    );
  }

  if (verifyState.status === 'error') {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div
          role="alert"
          className="max-w-md rounded-xl border border-red-200 bg-white p-6 text-center shadow-sm"
        >
          <h1 className="text-lg font-semibold text-gray-900">Preview unavailable</h1>
          <p className="mt-2 text-sm text-gray-600">{verifyState.message}</p>
        </div>
      </div>
    );
  }

  const renderContent = () => {
    if (!draftReceived || !gate) {
      return (
        <div className="space-y-4 p-4" data-testid="preview-waiting">
          <div className="h-7 w-40 rounded bg-gray-200 animate-pulse" />
          <div className="h-24 rounded-xl bg-white border border-gray-200 animate-pulse" />
          <div className="h-24 rounded-xl bg-white border border-gray-200 animate-pulse" />
          <p className="text-xs text-gray-500">Waiting for the admin draft to sync…</p>
        </div>
      );
    }

    if (gate.status === 'disabled') {
      return (
        <AccessDenied
          variant="disabled"
          surface={surface}
          pageLabel={gate.page.label}
          onBackToDashboard={() => navigate(rootPath)}
        />
      );
    }

    if (gate.status === 'unavailable') {
      return (
        <AccessDenied
          variant="unavailable"
          surface={surface}
          onBackToDashboard={() => navigate(rootPath)}
        />
      );
    }

    return (
      <div className="space-y-4 p-4" data-testid="preview-page-placeholder">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
              {gate.section.label}
            </p>
            <h1 className="text-2xl font-bold text-gray-900">{gate.page.label}</h1>
            <p className="mt-1 text-xs text-gray-500">
              {gate.page.href} · {gate.page.key}
            </p>
          </div>
          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-800">
            Data-free preview
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="h-28 rounded-xl border border-gray-200 bg-white p-4">
            <div className="h-3 w-20 rounded bg-gray-200" />
            <div className="mt-4 h-7 w-28 rounded bg-gray-100" />
          </div>
          <div className="h-28 rounded-xl border border-gray-200 bg-white p-4">
            <div className="h-3 w-24 rounded bg-gray-200" />
            <div className="mt-4 h-7 w-24 rounded bg-gray-100" />
          </div>
        </div>
        <div className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-sm text-gray-500">
          This page is a placeholder. No account, business, or participant data is loaded in preview mode.
        </div>
      </div>
    );
  };

  const shell = (
    <div
      className="flex min-h-screen bg-gray-50 text-gray-900"
      data-testid="dashboard-access-preview"
      data-preview-viewport={viewport}
      data-preview-surface={surface}
    >
      {viewport === 'desktop' ? (
        <aside className="w-64 shrink-0 border-r border-gray-200 bg-white p-4">
          <div className="mb-4 text-lg font-bold text-orange-600">Preview navigation</div>
          <DashboardNav
            surface={surface}
            states={states}
            pathname={pathname}
            onNavigate={navigate}
            listClassName="space-y-1 text-sm font-medium"
          />
        </aside>
      ) : (
        <>
          {drawerOpen && (
            <div
              className="fixed inset-0 z-40 bg-black/30"
              onClick={() => setDrawerOpen(false)}
              aria-hidden="true"
            />
          )}
          <aside
            className={`fixed inset-y-0 left-0 z-50 w-64 border-r border-gray-200 bg-white p-4 transition-transform ${
              drawerOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
            aria-label="Mobile preview navigation"
          >
            <div className="mb-4 text-lg font-bold text-orange-600">Preview navigation</div>
            <DashboardNav
              surface={surface}
              states={states}
              pathname={pathname}
              onNavigate={navigate}
              listClassName="space-y-1 text-sm font-medium"
            />
          </aside>
        </>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-gray-200 bg-white px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              {viewport === 'mobile' && (
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="rounded-md border border-gray-300 px-2.5 py-1.5 text-xs font-semibold text-gray-700"
                  aria-label="Open navigation drawer"
                >
                  Menu
                </button>
              )}
              <span className="whitespace-nowrap rounded-full bg-gray-900 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                Preview · no real data
              </span>
              <span className="hidden whitespace-nowrap text-[10px] font-semibold uppercase tracking-wider text-gray-400 sm:inline">
                {surface} · {viewport}
              </span>
            </div>
            <form
              onSubmit={submitSimulatedUrl}
              className="flex min-w-0 flex-1 items-center justify-end gap-2 sm:flex-none"
            >
              <label
                htmlFor="simulate-direct-url"
                className="hidden whitespace-nowrap text-xs font-semibold text-gray-600 md:inline"
              >
                Simulate direct URL
              </label>
              <input
                id="simulate-direct-url"
                value={urlInput}
                onChange={(event) => setUrlInput(event.target.value)}
                placeholder={rootPath}
                aria-label="Simulate direct URL"
                className="min-w-0 w-full flex-1 rounded-md border border-gray-300 px-2.5 py-1.5 text-xs focus:border-orange-500 focus:outline-none sm:w-64 sm:flex-none"
              />
              <button
                type="submit"
                className="rounded-md bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-gray-800"
              >
                Go
              </button>
            </form>
          </div>
          {messageError && (
            <p role="alert" className="mt-2 text-xs text-red-600">
              {messageError}
            </p>
          )}
        </header>

        <main className="flex-1 pb-24">{renderContent()}</main>

        {viewport === 'mobile' && (
          <DashboardNav
            surface={surface}
            states={states}
            pathname={pathname}
            variant="bottom"
            onNavigate={navigate}
            className="sticky bottom-0 z-30 border-t border-gray-200 bg-white"
          />
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen justify-center bg-gray-100 p-0 sm:p-4">
      <div
        className={`w-full overflow-hidden bg-white shadow-sm ${
          viewport === 'mobile' ? 'max-w-[390px] rounded-none border-gray-300 sm:rounded-2xl sm:border' : 'max-w-none'
        }`}
      >
        {shell}
      </div>
    </div>
  );
}

function stateKey(states: DashboardAccessState[]): string {
  return states
    .map((state) => `${state.surface}:${state.entityType}:${state.entityKey}:${state.enabled}`)
    .join('|');
}
