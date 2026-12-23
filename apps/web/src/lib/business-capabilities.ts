import type {
  BusinessCapabilitiesResponse,
  BusinessCapabilityUsageMetric,
} from '@/services/business/types';

export const UNLIMITED = -1;

export function hasCapability(
  capabilities: BusinessCapabilitiesResponse | undefined | null,
  flag: string,
): boolean {
  if (!capabilities) return false;
  if (capabilities.isSuperBusiness) return true;
  return capabilities.featureFlags?.[flag] === true;
}

export function effectiveQuota(
  capabilities: BusinessCapabilitiesResponse | undefined | null,
  key: string,
): number | undefined {
  if (!capabilities) return undefined;
  if (capabilities.isSuperBusiness) return UNLIMITED;
  return capabilities.quotas?.[key];
}

export function formatLimit(limit: number | undefined | null): string {
  if (limit === undefined || limit === null) return '—';
  if (limit === UNLIMITED) return 'Unlimited';
  return limit.toLocaleString();
}

export function isQuotaExhausted(
  capabilities: BusinessCapabilitiesResponse | undefined | null,
  metricKey: 'campaigns' | 'teamMembers',
): boolean {
  if (!capabilities || capabilities.isSuperBusiness) return false;
  const metric = capabilities.usage?.[metricKey];
  if (!metric || metric.limit === UNLIMITED) return false;
  return metric.used >= metric.limit;
}

export function getPlanDisplayName(
  capabilities: BusinessCapabilitiesResponse | undefined | null,
): string {
  if (!capabilities) return 'your current plan';
  if (capabilities.isSuperBusiness) return 'Super Business';
  if (capabilities.plan?.displayName) return capabilities.plan.displayName;
  if (capabilities.accessPass?.name) return capabilities.accessPass.name;
  return capabilities.hasAccess ? 'your current plan' : 'No active plan';
}

export function getMetricRemaining(
  metric: BusinessCapabilityUsageMetric | undefined,
): number | undefined {
  if (!metric) return undefined;
  return metric.remaining;
}
