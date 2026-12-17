'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Clock,
  Eye,
  History,
  Lock,
  Monitor,
  RefreshCw,
  RotateCcw,
  Save,
  Smartphone,
  Unlock,
} from 'lucide-react';
import {
  CATALOGS,
  CATALOG_VERSION,
  SURFACES,
  getCatalog,
  getPageNode,
  getSection,
  listAllPages,
  sectionContainsCore,
  type CatalogPage,
  type CatalogSection,
  type DashboardAccessChange,
  type DashboardAccessState,
  type Surface,
} from '@mcom/dashboard-access';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useDashboardAccessOptional } from '@/context/DashboardAccessContext';
import { extractApiError, getApiErrorMessage } from '@/services/dashboard-access';
import {
  fetchAdminDashboardAccess,
  fetchDashboardAccessAudit,
  mintDashboardAccessPreviewToken,
  previewAdminDashboardAccess,
  saveAdminDashboardAccess,
  type AdminDashboardAccessSnapshot,
  type DashboardAccessAuditLog,
  type DashboardAccessAuditResponse,
  type PreviewDashboardAccessResponse,
  type PreviewTokenResponse,
} from '@/services/dashboard-access';
import {
  PREVIEW_MESSAGE_SOURCE,
  parsePreviewMessage,
  resolvePreviewUrl,
  type PreviewViewport,
} from '@/lib/dashboard-access-preview';

const NONE = '__none__';

function entityKeyId(surface: Surface, entityType: 'section' | 'page', entityKey: string) {
  return `${surface}|${entityType}|${entityKey}`;
}

function getEntityLabel(surface: Surface, entityType: 'section' | 'page', entityKey: string) {
  if (entityType === 'section') {
    return getSection(surface, entityKey)?.label || entityKey;
  }
  return getPageNode(surface, entityKey)?.page.label || entityKey;
}

function buildDraftStates(
  surface: Surface,
  baselineMap: Map<string, boolean>,
  overrides: Record<string, boolean>,
): DashboardAccessState[] {
  const enabledFor = (entityType: 'section' | 'page', entityKey: string) => {
    const id = entityKeyId(surface, entityType, entityKey);
    if (Object.prototype.hasOwnProperty.call(overrides, id)) return overrides[id];
    return baselineMap.get(id) ?? true;
  };
  const states: DashboardAccessState[] = [];
  for (const section of CATALOGS[surface].sections) {
    states.push({
      surface,
      entityType: 'section',
      entityKey: section.key,
      enabled: sectionContainsCore(section) ? true : enabledFor('section', section.key),
    });
    for (const item of listAllPages(surface)) {
      if (item.section.key !== section.key) continue;
      states.push({
        surface,
        entityType: 'page',
        entityKey: item.page.key,
        enabled: item.page.core ? true : enabledFor('page', item.page.key),
      });
    }
  }
  return states;
}

export default function AdminDashboardAccessPage() {
  const [baseline, setBaseline] = useState<AdminDashboardAccessSnapshot | null>(null);
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [activeSurface, setActiveSurface] = useState<Surface>('business');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [remoteConflict, setRemoteConflict] = useState<AdminDashboardAccessSnapshot | null>(null);
  const [catalogMismatch, setCatalogMismatch] = useState<string | null>(null);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [review, setReview] = useState<{
    preview: PreviewDashboardAccessResponse;
    changes: DashboardAccessChange[];
    expectedVersion: number;
    catalogVersion: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveConflict, setSaveConflict] = useState<string | null>(null);
  const [audit, setAudit] = useState<DashboardAccessAuditResponse | null>(null);
  const [auditPage, setAuditPage] = useState(1);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [viewport, setViewport] = useState<PreviewViewport>('desktop');
  const [previewToken, setPreviewToken] = useState<PreviewTokenResponse | null>(null);
  const [previewTokenError, setPreviewTokenError] = useState<string | null>(null);
  const [previewTokenLoading, setPreviewTokenLoading] = useState(false);
  const [previewNonce, setPreviewNonce] = useState(0);
  const [previewReady, setPreviewReady] = useState(false);
  const [previewAckAt, setPreviewAckAt] = useState<number | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const baselineMap = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const state of baseline?.states ?? []) {
      map.set(entityKeyId(state.surface, state.entityType, state.entityKey), state.enabled);
    }
    return map;
  }, [baseline]);

  const getBaselineEnabled = useCallback(
    (surface: Surface, entityType: 'section' | 'page', entityKey: string) =>
      baselineMap.get(entityKeyId(surface, entityType, entityKey)) ?? true,
    [baselineMap],
  );

  const getDraftEnabled = useCallback(
    (surface: Surface, entityType: 'section' | 'page', entityKey: string) => {
      const id = entityKeyId(surface, entityType, entityKey);
      if (Object.prototype.hasOwnProperty.call(overrides, id)) return overrides[id];
      return baselineMap.get(id) ?? true;
    },
    [baselineMap, overrides],
  );

  const isDirtyDirect = useCallback(
    (surface: Surface, entityType: 'section' | 'page', entityKey: string) => {
      const id = entityKeyId(surface, entityType, entityKey);
      if (!Object.prototype.hasOwnProperty.call(overrides, id)) return false;
      return overrides[id] !== getBaselineEnabled(surface, entityType, entityKey);
    },
    [getBaselineEnabled, overrides],
  );

  const changes = useMemo<DashboardAccessChange[]>(() => {
    if (!baseline) return [];
    const result: DashboardAccessChange[] = [];
    for (const surface of SURFACES) {
      const sectionIds = CATALOGS[surface].sections;
      for (const section of sectionIds) {
        if (!sectionContainsCore(section)) {
          const enabled = getDraftEnabled(surface, 'section', section.key);
          if (enabled !== getBaselineEnabled(surface, 'section', section.key)) {
            result.push({ surface, entityType: 'section', entityKey: section.key, enabled });
          }
        }
      }
      for (const item of listAllPages(surface)) {
        if (item.page.core) continue;
        const enabled = getDraftEnabled(surface, 'page', item.page.key);
        if (enabled !== getBaselineEnabled(surface, 'page', item.page.key)) {
          result.push({ surface, entityType: 'page', entityKey: item.page.key, enabled });
        }
      }
    }
    return result;
  }, [baseline, getBaselineEnabled, getDraftEnabled]);

  const pendingBySurface = useMemo(() => {
    const counts: Record<Surface, number> = { business: 0, customer: 0 };
    for (const change of changes) counts[change.surface] += 1;
    return counts;
  }, [changes]);

  const dirty = changes.length > 0;

  const loadAudit = useCallback(async (page = auditPage) => {
    setAuditLoading(true);
    setAuditError(null);
    try {
      const response = await fetchDashboardAccessAudit({ page, limit: 10 });
      setAudit(response);
    } catch (error) {
      setAuditError(getApiErrorMessage(error));
    } finally {
      setAuditLoading(false);
    }
  }, [auditPage]);

  const loadBaseline = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const snapshot = await fetchAdminDashboardAccess();
      setBaseline(snapshot);
      setOverrides({});
      setRemoteConflict(null);
      if (snapshot.catalogVersion !== CATALOG_VERSION) {
        setCatalogMismatch(
          `The server catalog version (${snapshot.catalogVersion}) does not match this page's catalog (${CATALOG_VERSION}). Reload the page before editing.`,
        );
      }
      await loadAudit(1);
      setAuditPage(1);
    } catch (error) {
      setLoadError(getApiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [loadAudit]);

  useEffect(() => {
    void loadBaseline();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (auditPage !== 1 || audit) {
      void loadAudit(auditPage);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auditPage]);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
      return '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  // Background version check. Never overwrites a dirty draft.
  useEffect(() => {
    if (!baseline) return;
    const check = async () => {
      if (saving) return;
      try {
        const latest = await fetchAdminDashboardAccess();
        if (latest.catalogVersion !== baseline.catalogVersion) {
          setCatalogMismatch(
            `The dashboard catalog changed on the server (${latest.catalogVersion}). Reload the page before editing.`,
          );
          return;
        }
        if (latest.version !== baseline.version) {
          if (changes.length === 0) {
            setBaseline(latest);
            setOverrides({});
          } else {
            setRemoteConflict(latest);
          }
        }
      } catch {
        // Polling errors are non-fatal; retry on the next interval/focus.
      }
    };
    const timer = window.setInterval(() => {
      void check();
    }, 20_000);
    const onFocus = () => {
      void check();
    };
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [baseline, changes.length, saving]);

  const requestPreviewToken = useCallback(async () => {
    setPreviewTokenLoading(true);
    setPreviewTokenError(null);
    setPreviewReady(false);
    try {
      const token = await mintDashboardAccessPreviewToken();
      setPreviewToken(token);
      setPreviewNonce((previous) => previous + 1);
    } catch (error) {
      setPreviewTokenError(getApiErrorMessage(error));
    } finally {
      setPreviewTokenLoading(false);
    }
  }, []);

  useEffect(() => {
    void requestPreviewToken();
  }, [requestPreviewToken]);

  const previewUrl = useMemo(() => resolvePreviewUrl(), []);
  const previewOrigin = useMemo(() => {
    try {
      return new URL(previewUrl).origin;
    } catch {
      return typeof window !== 'undefined' ? window.location.origin : '';
    }
  }, [previewUrl]);

  const postDraft = useCallback(() => {
    if (!previewReady || !baseline || !iframeRef.current?.contentWindow) return;
    const states = buildDraftStates(activeSurface, baselineMap, overrides);
    iframeRef.current.contentWindow.postMessage(
      {
        source: PREVIEW_MESSAGE_SOURCE,
        type: 'draft',
        surface: activeSurface,
        states,
        viewport,
        requestId: `${Date.now()}`,
      },
      previewOrigin,
    );
  }, [activeSurface, baseline, baselineMap, overrides, previewOrigin, previewReady, viewport]);

  useEffect(() => {
    postDraft();
  }, [postDraft]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== previewOrigin) return;
      if (event.source !== iframeRef.current?.contentWindow) return;
      const message = parsePreviewMessage(event.data);
      if (!message) return;
      if (message.type === 'ready') {
        setPreviewReady(true);
      } else if (message.type === 'draft-applied') {
        setPreviewAckAt(Date.now());
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [previewOrigin]);

  const toggleEntity = (surface: Surface, entityType: 'section' | 'page', entityKey: string) => {
    const current = getDraftEnabled(surface, entityType, entityKey);
    const next = !current;
    const id = entityKeyId(surface, entityType, entityKey);
    setOverrides((previous) => {
      const copy = { ...previous };
      if (next === getBaselineEnabled(surface, entityType, entityKey)) {
        delete copy[id];
      } else {
        copy[id] = next;
      }
      return copy;
    });
  };

  const resetDraft = () => {
    setOverrides({});
    setMutationError(null);
  };

  const applyLatestBaseline = async (snapshot?: AdminDashboardAccessSnapshot) => {
    try {
      const latest = snapshot ?? (await fetchAdminDashboardAccess());
      setBaseline(latest);
      setOverrides({});
      setRemoteConflict(null);
      setSaveConflict(null);
      setReviewOpen(false);
      setReview(null);
      setSaveError(null);
      setMutationError(null);
      await loadAudit(1);
      setAuditPage(1);
      if (latest.catalogVersion !== CATALOG_VERSION) {
        setCatalogMismatch(
          `The server catalog version (${latest.catalogVersion}) does not match this page's catalog (${CATALOG_VERSION}). Reload the page.`,
        );
      }
    } catch (error) {
      setMutationError(getApiErrorMessage(error));
    }
  };

  const handleReview = async () => {
    if (!baseline || changes.length === 0) return;
    setReviewLoading(true);
    setMutationError(null);
    setSaveError(null);
    setSaveConflict(null);
    try {
      const preview = await previewAdminDashboardAccess(changes);
      setReview({
        preview,
        changes: [...changes],
        expectedVersion: baseline.version,
        catalogVersion: baseline.catalogVersion,
      });
      setReviewOpen(true);
    } catch (error) {
      const payload = extractApiError(error);
      if (payload.code === 'CATALOG_VERSION_MISMATCH') {
        setCatalogMismatch(
          'The dashboard catalog changed on the server. Reload the page before editing.',
        );
      } else {
        setMutationError(getApiErrorMessage(error));
      }
    } finally {
      setReviewLoading(false);
    }
  };

  const handleConfirmSave = async () => {
    if (!review) return;
    setSaving(true);
    setSaveError(null);
    setSaveConflict(null);
    try {
      const result = await saveAdminDashboardAccess({
        expectedVersion: review.expectedVersion,
        catalogVersion: review.catalogVersion,
        changes: review.changes,
      });
      setBaseline(result.snapshot);
      setOverrides({});
      setRemoteConflict(null);
      setReviewOpen(false);
      setReview(null);
      setSaveConflict(null);
      await loadAudit(1);
      setAuditPage(1);
      if (result.changed) {
        toast.success(`Dashboard access saved as version ${result.version}.`);
      } else {
        toast.info('No changes were needed; the version was not incremented.');
      }
    } catch (error) {
      const payload = extractApiError(error);
      if (payload.code === 'CATALOG_VERSION_MISMATCH') {
        setCatalogMismatch(
          'The dashboard catalog changed on the server. Reload the page and review your changes again.',
        );
        setReviewOpen(false);
      } else if (payload.code === 'VERSION_CONFLICT') {
        const currentVersion = Number(payload.details?.currentVersion);
        if (baseline && Number.isFinite(currentVersion) && currentVersion !== baseline.version) {
          setRemoteConflict({ ...baseline, version: currentVersion });
        }
        setSaveConflict(
          `Another administrator saved version ${payload.details?.currentVersion ?? 'newer'} while you were editing. Your draft is intact — reload the latest baseline to re-review.`,
        );
        setSaveError(null);
      } else {
        setSaveError(getApiErrorMessage(error));
      }
    } finally {
      setSaving(false);
    }
  };

  const iframeSrc = previewToken
    ? `${previewUrl}#token=${encodeURIComponent(previewToken.token)}&r=${previewNonce}`
    : undefined;

  if (loading && !baseline) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-blue-700">Dashboard Access</h1>
        <div className="h-32 rounded-xl border border-gray-200 bg-white animate-pulse" />
        <div className="h-96 rounded-xl border border-gray-200 bg-white animate-pulse" />
      </div>
    );
  }

  if (loadError && !baseline) {
    return (
      <div className="max-w-lg rounded-xl border border-red-200 bg-white p-6">
        <h1 className="text-xl font-bold text-gray-900">Could not load dashboard access</h1>
        <p className="mt-2 text-sm text-gray-600">{loadError}</p>
        <Button className="mt-4" onClick={() => void loadBaseline()}>
          Try again
        </Button>
      </div>
    );
  }

  if (!baseline) return null;

  if (catalogMismatch) {
    return (
      <div className="max-w-xl rounded-xl border border-amber-300 bg-amber-50 p-6">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-700" />
          <div>
            <h1 className="text-lg font-bold text-amber-950">Reload required</h1>
            <p className="mt-1 text-sm text-amber-900">{catalogMismatch}</p>
            <Button className="mt-4" onClick={() => window.location.reload()}>
              Reload page
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const activeCatalog = getCatalog(activeSurface);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-blue-700">Dashboard Access</h1>
          <p className="mt-1 text-sm text-gray-600">
            Independently control which pages and sections are accessible for each audience.
            Blocked pages stay visible in navigation; opening them shows the access message with
            Contact Account Manager. Changes are applied atomically after review.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-gray-500">
            <Badge variant="outline">Version v{baseline.version}</Badge>
            <Badge variant="outline">Catalog {baseline.catalogVersion}</Badge>
            {baseline.updatedAt && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                Updated {new Date(baseline.updatedAt).toLocaleString()}
                {baseline.updatedByName || baseline.updatedByEmail
                  ? ` by ${baseline.updatedByName || baseline.updatedByEmail}`
                  : ''}
              </span>
            )}
            {dirty && (
              <Badge variant="secondary" data-testid="draft-dirty-badge">
                Unsaved draft · {changes.length} pending
              </Badge>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={resetDraft}
            disabled={!dirty || saving}
            data-testid="reset-draft-button"
          >
            <RotateCcw className="mr-2 h-4 w-4" />
            Reset draft
          </Button>
          <Button
            onClick={() => void handleReview()}
            disabled={!dirty || reviewLoading || saving}
            data-testid="review-save-button"
          >
            <Save className="mr-2 h-4 w-4" />
            {reviewLoading ? 'Calculating impact…' : `Review & Save${changes.length ? ` (${changes.length})` : ''}`}
          </Button>
        </div>
      </div>

      {remoteConflict && remoteConflict.version !== baseline.version && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
          data-testid="background-version-conflict"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 text-amber-700" />
            <span>
              Version v{remoteConflict.version} was saved by another administrator. Your draft has
              not been overwritten.
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void applyLatestBaseline(remoteConflict)}
            data-testid="reload-latest-baseline"
          >
            Reload latest baseline
          </Button>
        </div>
      )}

      {mutationError && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {mutationError}
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        <div className="space-y-4">
              <div
                role="tablist"
                aria-label="Dashboard audiences"
                className="inline-flex rounded-xl border border-gray-200 bg-white p-1"
              >
                {SURFACES.map((surface) => {
                  const selected = activeSurface === surface;
                  const count = pendingBySurface[surface];
                  return (
                    <button
                      key={surface}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      data-testid={`audience-tab-${surface}`}
                      onClick={() => setActiveSurface(surface)}
                      className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                        selected ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-blue-50'
                      }`}
                    >
                      {getCatalog(surface).label}
                      {count > 0 && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                            selected ? 'bg-white/20 text-white' : 'bg-blue-100 text-blue-700'
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-4" role="tabpanel" aria-label={`${activeCatalog.label} dashboard catalog`}>
                {activeCatalog.sections.map((section) => (
                  <AdminSectionCard
                    key={section.key}
                    surface={activeSurface}
                    section={section}
                    getDraftEnabled={getDraftEnabled}
                    isDirtyDirect={isDirtyDirect}
                    onToggle={toggleEntity}
                  />
                ))}
              </div>
        </div>

        <div className="xl:sticky xl:top-4">
        <section
          className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm"
          data-testid="live-simulation-panel"
        >
          <div className="border-b border-gray-100 bg-gradient-to-r from-slate-50 to-white px-4 py-3.5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="flex items-center gap-2 text-base font-bold text-gray-900">
                    <Eye className="h-4 w-4 text-blue-600" />
                    Live simulation
                  </h2>
                  <Badge variant="outline" className="text-[10px]">{activeCatalog.label} audience</Badge>
                  <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    previewReady
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : previewTokenError
                        ? 'border-red-200 bg-red-50 text-red-700'
                        : 'border-amber-200 bg-amber-50 text-amber-700'
                  }`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${previewReady ? 'bg-emerald-500' : previewTokenError ? 'bg-red-500' : 'bg-amber-400'}`} />
                    {previewReady ? 'Preview connected' : previewTokenError ? 'Preview error' : 'Connecting…'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-gray-500">
                  Data-free preview of the {activeCatalog.label} dashboard with your draft settings. Not published until you save.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-1">
                  {(['desktop', 'mobile'] as PreviewViewport[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      data-testid={`preview-viewport-${mode}`}
                      onClick={() => setViewport(mode)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                        viewport === mode ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                      }`}
                    >
                      {mode === 'desktop' ? (
                        <Monitor className="h-3.5 w-3.5" />
                      ) : (
                        <Smartphone className="h-3.5 w-3.5" />
                      )}
                      {mode}
                    </button>
                  ))}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void requestPreviewToken()}
                  disabled={previewTokenLoading}
                >
                  <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${previewTokenLoading ? 'animate-spin' : ''}`} />
                  Reload preview
                </Button>
              </div>
            </div>
          </div>

          {previewTokenError && (
            <div className="mx-5 mt-4 rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-700">
              {previewTokenError}
            </div>
          )}

          <div className={`p-3 sm:p-4 ${viewport === 'mobile' ? 'bg-slate-100' : 'bg-slate-50'}`}>
            <div className={`mx-auto w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm ${viewport === 'mobile' ? 'max-w-[430px]' : ''}`}>
              {iframeSrc ? (
                <iframe
                  ref={iframeRef}
                  key={`preview-${previewNonce}`}
                  title="Dashboard access live preview"
                  src={iframeSrc}
                  className="h-[calc(100vh-260px)] min-h-[520px] max-h-[760px] w-full border-0 bg-white"
                  data-testid="dashboard-access-preview-frame"
                />
              ) : (
                <div className="flex h-[calc(100vh-260px)] min-h-[520px] max-h-[760px] items-center justify-center text-sm text-gray-500">
                  Preparing isolated preview…
                </div>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 bg-white px-4 py-2.5 text-[11px] text-gray-500">
            <p>
              Preview uses a short-lived signed preview token in the URL fragment and never loads real
              account data. Use the preview’s “Simulate direct URL” input to test a disabled page.
            </p>
            <span className="whitespace-nowrap font-medium text-gray-400">No real account data</span>
          </div>
          {previewAckAt && (
            <span className="sr-only" data-testid="preview-draft-applied">
              Preview draft applied
            </span>
          )}
        </section>
        </div>
      </div>

      <AuditPanel
        audit={audit}
        loading={auditLoading}
        error={auditError}
        onPageChange={setAuditPage}
      />

      <Dialog open={reviewOpen} onOpenChange={(open) => !saving && setReviewOpen(open)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Review dashboard access changes</DialogTitle>
            <DialogDescription>
              Confirm the audience-specific impact before saving. Nothing has been changed yet.
            </DialogDescription>
          </DialogHeader>

          {review && (
            <div className="space-y-4 text-sm">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Pending changes by audience
                </h3>
                <div className="mt-2 space-y-3">
                  {SURFACES.map((surface) => {
                    const surfaceChanges = review.changes.filter(
                      (change) => change.surface === surface,
                    );
                    if (surfaceChanges.length === 0) return null;
                    return (
                      <div key={surface} className="rounded-lg border border-gray-200 p-3">
                        <p className="text-xs font-bold text-gray-800">
                          {getCatalog(surface).label} ({surfaceChanges.length})
                        </p>
                        <ul className="mt-1.5 space-y-1 text-xs text-gray-600">
                          {surfaceChanges.map((change) => (
                            <li key={entityKeyId(surface, change.entityType, change.entityKey)}>
                              <span
                                className={`mr-1.5 font-semibold ${
                                  change.enabled ? 'text-green-700' : 'text-red-700'
                                }`}
                              >
                                {change.enabled ? 'Enable' : 'Disable'}
                              </span>
                              {change.entityType === 'section' ? 'section' : 'page'} ·{' '}
                              {getEntityLabel(surface, change.entityType, change.entityKey)}{' '}
                              <code className="text-[10px] text-gray-400">{change.entityKey}</code>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Immediate access impact
                </h3>
                <div className="mt-2 space-y-3" data-testid="review-impact-summary">
                  {SURFACES.map((surface) => {
                    const impact = review.preview.impact.bySurface[surface];
                    if (!impact || (!impact.newlyHidden.length && !impact.newlyAvailable.length)) {
                      return null;
                    }
                    return (
                      <div key={surface} className="rounded-lg border border-gray-200 p-3">
                        <p className="text-xs font-bold text-gray-800">
                          {getCatalog(surface).label}: {impact.newlyHiddenCount} newly inaccessible,{' '}
                          {impact.newlyAvailableCount} newly accessible
                        </p>
                        <p className="mt-0.5 text-[11px] text-gray-500">
                          Pages stay visible in navigation; opening a blocked page shows the access
                          message with Contact Account Manager.
                        </p>
                        {impact.newlyHidden.length > 0 && (
                          <div className="mt-2">
                            <p className="text-[11px] font-semibold uppercase text-red-700">
                              Newly inaccessible — still visible in navigation ({impact.newlyHiddenCount})
                            </p>
                            <ul className="mt-1 space-y-0.5 text-xs text-gray-600">
                              {impact.newlyHidden.map((item) => (
                                <li key={item.pageKey}>
                                  {item.label}{' '}
                                  <span className="text-[10px] text-gray-400">
                                    ({item.sectionLabel}
                                    {item.direct ? ', direct' : item.inherited ? ', inherited' : ''})
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {impact.newlyAvailable.length > 0 && (
                          <div className="mt-2">
                            <p className="text-[11px] font-semibold uppercase text-green-700">
                              Newly accessible ({impact.newlyAvailableCount})
                            </p>
                            <ul className="mt-1 space-y-0.5 text-xs text-gray-600">
                              {impact.newlyAvailable.map((item) => (
                                <li key={item.pageKey}>
                                  {item.label}{' '}
                                  <span className="text-[10px] text-gray-400">
                                    ({item.sectionLabel}
                                    {item.direct ? ', direct' : item.inherited ? ', inherited' : ''})
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {review.preview.impact.newlyHiddenCount === 0 &&
                    review.preview.impact.newlyAvailableCount === 0 && (
                      <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs text-gray-600">
                        No immediate visible change. The individual settings are saved and will apply
                        if an inherited-off section or parent is turned back on later.
                      </div>
                    )}
                </div>
              </div>

              <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs leading-relaxed text-blue-950">
                <p className="font-semibold">What happens when you confirm</p>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  <li>
                    Pages stay visible in navigation; opening them shows the access message with
                    Contact Account Manager. Clicking a blocked nav entry or entering its URL shows
                    the “You can't access this page for now” screen and never mounts the page.
                  </li>
                  <li>
                    Page-exclusive APIs for disabled pages return a typed 403. Shared/public APIs
                    (auth, profile, checkout, public catalog, webhooks, admin APIs) stay available.
                  </li>
                  <li>
                    Changes commit atomically for both audiences. Open sessions update via live
                    notifications or within the short cache/poll window (worst case about 15 seconds
                    for API state, 30 seconds for an open dashboard tab).
                  </li>
                  <li>
                    Turning a page off does not delete data, but a user with unsaved work on that
                    page may lose their in-progress form state if they navigate away.
                  </li>
                  <li>
                    Re-enabling a page restores availability only where existing plan, permission,
                    subscription, or feature restrictions also allow it.
                  </li>
                </ul>
              </div>

              {saveConflict && (
                <div
                  role="alert"
                  data-testid="save-version-conflict"
                  className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950"
                >
                  <p className="font-semibold">Version conflict</p>
                  <p className="mt-1">{saveConflict}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void applyLatestBaseline()}
                      disabled={saving}
                    >
                      Reload latest baseline
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setReviewOpen(false);
                        setSaveConflict(null);
                      }}
                      disabled={saving}
                    >
                      Keep draft and close
                    </Button>
                  </div>
                </div>
              )}

              {saveError && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  {saveError}
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setReviewOpen(false);
                setSaveError(null);
              }}
              disabled={saving}
              data-testid="review-cancel-button"
            >
              Cancel
            </Button>
            <Button
              onClick={() => void handleConfirmSave()}
              disabled={saving || Boolean(saveConflict)}
              data-testid="review-confirm-button"
            >
              {saving ? 'Saving…' : 'Confirm & Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AdminSectionCard({
  surface,
  section,
  getDraftEnabled,
  isDirtyDirect,
  onToggle,
}: {
  surface: Surface;
  section: CatalogSection;
  getDraftEnabled: (
    surface: Surface,
    entityType: 'section' | 'page',
    entityKey: string,
  ) => boolean;
  isDirtyDirect: (
    surface: Surface,
    entityType: 'section' | 'page',
    entityKey: string,
  ) => boolean;
  onToggle: (surface: Surface, entityType: 'section' | 'page', entityKey: string) => void;
}) {
  const coreLocked = sectionContainsCore(section);
  const sectionEnabled = coreLocked ? true : getDraftEnabled(surface, 'section', section.key);
  const sectionDirty = !coreLocked && isDirtyDirect(surface, 'section', section.key);

  return (
    <section
      className="rounded-xl border border-gray-200 bg-white shadow-sm"
      data-testid={`access-section-${section.key}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-gray-900">{section.label}</h2>
            {sectionDirty && (
              <span className="h-2 w-2 rounded-full bg-blue-600" title="Unsaved change" />
            )}
            {coreLocked && (
              <Badge variant="secondary" className="gap-1 text-[10px]">
                <Lock className="h-3 w-3" /> Always on
              </Badge>
            )}
            {!sectionEnabled && !coreLocked && (
              <Badge variant="destructive" className="text-[10px]">
                Blocked when opened
              </Badge>
            )}
          </div>
          <p className="mt-1 text-xs text-gray-500">
            {coreLocked
              ? 'This section contains always-on core pages and cannot be disabled as a whole. Other pages remain visible in navigation and can still be toggled individually.'
              : 'Turning a section off blocks its pages when opened without erasing child page settings. Pages stay visible in navigation and preserve their individual switches.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {coreLocked && <Lock className="h-4 w-4 text-gray-400" aria-hidden="true" />}
          <Switch
            aria-label={`${section.label} section enabled`}
            data-testid={`section-switch-${section.key}`}
            checked={sectionEnabled}
            disabled={coreLocked}
            onCheckedChange={() => onToggle(surface, 'section', section.key)}
          />
        </div>
      </div>

      <div className="space-y-2 p-4">
        {section.pages.map((page) => (
          <AdminPageNode
            key={page.key}
            surface={surface}
            section={section}
            page={page}
            depth={0}
            inheritedOff={!sectionEnabled}
            inheritedReason={!sectionEnabled ? `the ${section.label} section is off` : null}
            getDraftEnabled={getDraftEnabled}
            isDirtyDirect={isDirtyDirect}
            onToggle={onToggle}
          />
        ))}
      </div>
    </section>
  );
}

function AdminPageNode({
  surface,
  section,
  page,
  depth,
  inheritedOff,
  inheritedReason,
  getDraftEnabled,
  isDirtyDirect,
  onToggle,
}: {
  surface: Surface;
  section: CatalogSection;
  page: CatalogPage;
  depth: number;
  inheritedOff: boolean;
  inheritedReason: string | null;
  getDraftEnabled: (
    surface: Surface,
    entityType: 'section' | 'page',
    entityKey: string,
  ) => boolean;
  isDirtyDirect: (
    surface: Surface,
    entityType: 'section' | 'page',
    entityKey: string,
  ) => boolean;
  onToggle: (surface: Surface, entityType: 'section' | 'page', entityKey: string) => void;
}) {
  const isCore = Boolean(page.core);
  const ownEnabled = isCore ? true : getDraftEnabled(surface, 'page', page.key);
  const dirty = !isCore && isDirtyDirect(surface, 'page', page.key);
  const disabled = isCore || inheritedOff;
  const childInheritedOff = inheritedOff || !ownEnabled;
  const childInheritedReason = inheritedOff
    ? inheritedReason
    : !ownEnabled
      ? `the ${page.label} page is off`
      : null;

  return (
    <div
      className={depth > 0 ? 'ml-4 border-l border-gray-200 pl-3' : ''}
      data-testid={`access-page-${page.key}`}
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
          inheritedOff ? 'border-gray-200 bg-gray-50' : 'border-gray-100 bg-white'
        }`}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-gray-900">{page.label}</span>
            <code className="text-[10px] text-gray-400">{page.href}</code>
            {dirty && (
              <span className="h-2 w-2 rounded-full bg-blue-600" title="Unsaved change" />
            )}
            {isCore && (
              <Badge variant="secondary" className="gap-1 text-[10px]">
                <Lock className="h-3 w-3" /> Always on
              </Badge>
            )}
            {page.hiddenInNav && (
              <Badge variant="outline" className="text-[10px]">
                Internal
              </Badge>
            )}
            {inheritedOff && (
              <Badge variant="outline" className="text-[10px]">
                Inherited block
              </Badge>
            )}
          </div>
          {isCore ? (
            <p className="mt-0.5 text-[11px] text-gray-500">
              Core page — always accessible; cannot be disabled to prevent lockout.
            </p>
          ) : inheritedOff ? (
            <p className="mt-0.5 text-[11px] text-amber-700">
              Blocked when opened because {inheritedReason || 'a parent is off'}. Pages stay visible
              in navigation. Individual setting:{' '}
              {ownEnabled ? 'Accessible' : 'Blocked when opened'} (preserved).
            </p>
          ) : (
            <p className="mt-0.5 text-[11px] text-gray-500">
              Individual setting: {ownEnabled ? 'Accessible' : 'Blocked when opened'}
              {!ownEnabled
                ? ' — the page stays visible in navigation and shows the access message with Contact Account Manager.'
                : ''}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {disabled && <Lock className="h-4 w-4 text-gray-400" aria-hidden="true" />}
          <Switch
            aria-label={`${page.label} page enabled`}
            data-testid={`page-switch-${page.key}`}
            checked={ownEnabled}
            disabled={disabled}
            onCheckedChange={() => onToggle(surface, 'page', page.key)}
          />
        </div>
      </div>

      {page.children?.length ? (
        <div className="mt-2 space-y-2">
          {page.children.map((child) => (
            <AdminPageNode
              key={child.key}
              surface={surface}
              section={section}
              page={child}
              depth={depth + 1}
              inheritedOff={childInheritedOff}
              inheritedReason={childInheritedReason}
              getDraftEnabled={getDraftEnabled}
              isDirtyDirect={isDirtyDirect}
              onToggle={onToggle}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function AuditPanel({
  audit,
  loading,
  error,
  onPageChange,
}: {
  audit: DashboardAccessAuditResponse | null;
  loading: boolean;
  error: string | null;
  onPageChange: (page: number) => void;
}) {
  const totalPages = audit ? Math.max(1, Math.ceil(audit.total / audit.limit)) : 1;
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-gray-900">
          <History className="h-4 w-4 text-blue-600" />
          Audit log
        </h2>
        {audit && (
          <span className="text-xs text-gray-500">
            {audit.total} saved version{audit.total === 1 ? '' : 's'}
          </span>
        )}
      </div>

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      {loading && !audit && <p className="mt-3 text-sm text-gray-500">Loading audit log…</p>}

      {audit && audit.data.length === 0 && (
        <p className="mt-3 text-sm text-gray-500">No changes have been saved yet.</p>
      )}

      {audit && audit.data.length > 0 && (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-gray-200 text-[10px] uppercase tracking-wider text-gray-400">
              <tr>
                <th className="py-2 pr-4">Version</th>
                <th className="py-2 pr-4">Actor</th>
                <th className="py-2 pr-4">Timestamp</th>
                <th className="py-2 pr-4">Changes</th>
                <th className="py-2">Impact</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {audit.data.map((entry) => (
                <AuditRow key={entry.id} entry={entry} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {audit && totalPages > 1 && (
        <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
          <span>
            Page {audit.page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={audit.page <= 1 || loading}
              onClick={() => onPageChange(audit.page - 1)}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={audit.page >= totalPages || loading}
              onClick={() => onPageChange(audit.page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

function AuditRow({ entry }: { entry: DashboardAccessAuditLog }) {
  const rawChanges = Array.isArray(entry.rawChanges)
    ? (entry.rawChanges as DashboardAccessChange[])
    : [];
  const summary = (entry.effectiveSummary || {}) as {
    newlyHiddenCount?: number;
    newlyAvailableCount?: number;
  };
  return (
    <tr className="align-top">
      <td className="py-2 pr-4 font-semibold text-gray-800">v{entry.version}</td>
      <td className="py-2 pr-4 text-gray-600">
        <div>{entry.actorName || 'Admin'}</div>
        {entry.actorEmail && <div className="text-[10px] text-gray-400">{entry.actorEmail}</div>}
      </td>
      <td className="py-2 pr-4 text-gray-500">{new Date(entry.createdAt).toLocaleString()}</td>
      <td className="py-2 pr-4 text-gray-600">
        <ul className="space-y-0.5">
          {rawChanges.map((change) => (
            <li key={entityKeyId(change.surface, change.entityType, change.entityKey)}>
              <span className={change.enabled ? 'text-green-700' : 'text-red-700'}>
                {change.enabled ? 'Enable' : 'Disable'}
              </span>{' '}
              {getCatalog(change.surface).label} · {change.entityType} ·{' '}
              {getEntityLabel(change.surface, change.entityType, change.entityKey)}
            </li>
          ))}
        </ul>
      </td>
      <td className="py-2 text-gray-600">
        <div>{summary.newlyHiddenCount ?? 0} newly inaccessible</div>
        <div>{summary.newlyAvailableCount ?? 0} restored</div>
      </td>
    </tr>
  );
}
