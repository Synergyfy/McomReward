import api, { baseURL } from './api';
import type {
  AggregateSnapshot,
  DashboardAccessChange,
  DashboardAccessImpact,
  DashboardAccessState,
  Surface,
  SurfaceSnapshot,
} from '@mcom/dashboard-access';

export interface AdminDashboardAccessSnapshot extends AggregateSnapshot {
  states: DashboardAccessState[];
}

export interface PreviewDashboardAccessResponse {
  version: number;
  catalogVersion: string;
  changes: DashboardAccessChange[];
  rawChanges: DashboardAccessChange[];
  impact: DashboardAccessImpact;
}

export interface SaveDashboardAccessResponse {
  changed: boolean;
  version: number;
  catalogVersion: string;
  snapshot: AdminDashboardAccessSnapshot;
  rawChanges: DashboardAccessChange[];
  impact: DashboardAccessImpact;
  audit: DashboardAccessAuditLog | null;
}

export interface DashboardAccessAuditLog {
  id: string;
  version: number;
  actorId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  catalogVersion: string;
  rawChanges: DashboardAccessChange[];
  effectiveSummary: DashboardAccessImpact;
  createdAt: string;
}

export interface DashboardAccessAuditResponse {
  data: DashboardAccessAuditLog[];
  total: number;
  page: number;
  limit: number;
}

export interface PreviewTokenResponse {
  token: string;
  expiresAt: string;
  expiresInSeconds: number;
}

export interface ApiErrorPayload {
  message?: string | string[];
  code?: string | null;
  details?: Record<string, unknown> | null;
}

export function extractApiError(error: unknown): ApiErrorPayload {
  const response = (error as { response?: { data?: ApiErrorPayload } })?.response;
  const data = response?.data;
  if (!data) {
    return { message: (error as Error)?.message || 'Request failed' };
  }
  return data;
}

export function getApiErrorMessage(error: unknown): string {
  const payload = extractApiError(error);
  if (Array.isArray(payload.message)) return payload.message.join(', ');
  return payload.message || 'Request failed';
}

export async function fetchMyDashboardAccess(): Promise<SurfaceSnapshot> {
  const { data } = await api.get<SurfaceSnapshot>('/dashboard-access/me');
  return data;
}

export async function fetchAdminDashboardAccess(): Promise<AdminDashboardAccessSnapshot> {
  const { data } = await api.get<AdminDashboardAccessSnapshot>('/admin/dashboard-access');
  return data;
}

export async function previewAdminDashboardAccess(
  changes: DashboardAccessChange[],
): Promise<PreviewDashboardAccessResponse> {
  const { data } = await api.post<PreviewDashboardAccessResponse>(
    '/admin/dashboard-access/preview',
    { changes },
  );
  return data;
}

export async function saveAdminDashboardAccess(payload: {
  expectedVersion: number;
  catalogVersion: string;
  changes: DashboardAccessChange[];
}): Promise<SaveDashboardAccessResponse> {
  const { data } = await api.put<SaveDashboardAccessResponse>(
    '/admin/dashboard-access',
    payload,
  );
  return data;
}

export async function fetchDashboardAccessAudit(params?: {
  page?: number;
  limit?: number;
}): Promise<DashboardAccessAuditResponse> {
  const { data } = await api.get<DashboardAccessAuditResponse>(
    '/admin/dashboard-access/audit',
    { params },
  );
  return data;
}

export async function mintDashboardAccessPreviewToken(): Promise<PreviewTokenResponse> {
  const { data } = await api.post<PreviewTokenResponse>(
    '/admin/dashboard-access/preview-token',
  );
  return data;
}

/** Public verification used by the isolated preview route (no auth interceptors). */
export async function verifyDashboardAccessPreviewToken(token: string): Promise<{
  valid: boolean;
  expiresAt: string | null;
}> {
  const response = await fetch(`${baseURL}/dashboard-access/preview/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  });
  if (!response.ok) {
    let message = 'Preview token is invalid or expired.';
    try {
      const body = await response.json();
      if (body?.message) message = body.message;
    } catch {
      // Ignore body parsing errors.
    }
    throw new Error(message);
  }
  return response.json();
}

export function isDashboardPageDisabledError(error: unknown): error is {
  response: {
    status: 403;
    data: { code: 'DASHBOARD_PAGE_DISABLED'; details?: { pageKey?: string } };
  };
} {
  const response = (error as { response?: { status?: number; data?: ApiErrorPayload } })
    ?.response;
  return (
    response?.status === 403 &&
    response?.data?.code === 'DASHBOARD_PAGE_DISABLED' &&
    typeof response?.data?.details?.pageKey === 'string'
  );
}

export type { DashboardAccessState, Surface };
