import type { DashboardAccessState, Surface } from '@mcom/dashboard-access';

export const PREVIEW_MESSAGE_SOURCE = 'mcom-dashboard-access-preview';

export type PreviewViewport = 'desktop' | 'mobile';

export interface PreviewReadyMessage {
  source: typeof PREVIEW_MESSAGE_SOURCE;
  type: 'ready';
  expiresAt?: string | null;
}

export interface PreviewDraftMessage {
  source: typeof PREVIEW_MESSAGE_SOURCE;
  type: 'draft';
  surface: Surface;
  states: DashboardAccessState[];
  viewport: PreviewViewport;
  requestId?: string;
}

export interface PreviewAckMessage {
  source: typeof PREVIEW_MESSAGE_SOURCE;
  type: 'draft-applied';
  requestId?: string;
}

export type PreviewMessage = PreviewReadyMessage | PreviewDraftMessage | PreviewAckMessage;

export function parsePreviewMessage(data: unknown): PreviewMessage | null {
  if (!data || typeof data !== 'object') return null;
  const candidate = data as Record<string, unknown>;
  if (candidate.source !== PREVIEW_MESSAGE_SOURCE) return null;
  if (candidate.type === 'ready') {
    return {
      source: PREVIEW_MESSAGE_SOURCE,
      type: 'ready',
      expiresAt: typeof candidate.expiresAt === 'string' ? candidate.expiresAt : null,
    };
  }
  if (candidate.type === 'draft-applied') {
    return {
      source: PREVIEW_MESSAGE_SOURCE,
      type: 'draft-applied',
      requestId: typeof candidate.requestId === 'string' ? candidate.requestId : undefined,
    };
  }
  if (candidate.type === 'draft') {
    if (candidate.surface !== 'business' && candidate.surface !== 'customer') return null;
    if (candidate.viewport !== 'desktop' && candidate.viewport !== 'mobile') return null;
    if (!Array.isArray(candidate.states) || candidate.states.length > 1000) return null;
    const surface = candidate.surface as Surface;
    const states: DashboardAccessState[] = [];
    for (const raw of candidate.states) {
      if (!raw || typeof raw !== 'object') return null;
      const item = raw as Record<string, unknown>;
      if (item.surface !== surface) return null;
      if (item.entityType !== 'section' && item.entityType !== 'page') return null;
      if (typeof item.entityKey !== 'string' || !item.entityKey) return null;
      if (typeof item.enabled !== 'boolean') return null;
      states.push({
        surface,
        entityType: item.entityType,
        entityKey: item.entityKey,
        enabled: item.enabled,
      });
    }
    return {
      source: PREVIEW_MESSAGE_SOURCE,
      type: 'draft',
      surface,
      states,
      viewport: candidate.viewport,
      requestId: typeof candidate.requestId === 'string' ? candidate.requestId : undefined,
    };
  }
  return null;
}

export function getAllowedPreviewAdminOrigins(): string[] {
  const configured =
    process.env.NEXT_PUBLIC_DASHBOARD_PREVIEW_ADMIN_ORIGINS ||
    process.env.NEXT_PUBLIC_PREVIEW_FRAME_ANCESTORS ||
    process.env.NEXT_PUBLIC_APP_URL ||
    '';
  const origins = configured
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
    .flatMap((origin) => {
      try {
        return [new URL(origin).origin];
      } catch {
        return [];
      }
    });
  if (typeof window !== 'undefined') {
    origins.push(window.location.origin);
  }
  return Array.from(new Set(origins));
}

export function resolvePreviewUrl(): string {
  const configured =
    process.env.NEXT_PUBLIC_DASHBOARD_PREVIEW_URL ||
    (process.env.NEXT_PUBLIC_APP_URL
      ? `${process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}/dashboard-access-preview`
      : '');
  if (configured) return configured;
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/dashboard-access-preview`;
  }
  return 'http://localhost:3005/dashboard-access-preview';
}
