/**
 * Builds the Central Hub account-manager URL from environment configuration.
 * The base URL is never hardcoded so local dev and production/VPS deployments
 * resolve to their own configured Central Hub/account app.
 */
export const ACCOUNT_MANAGER_PATH = '/dashboard/account-manager';

export function getAccountManagerUrl(): string {
  const prebuilt = process.env.NEXT_PUBLIC_ACCOUNT_MANAGER_URL;
  if (prebuilt) return prebuilt;
  const base = (
    process.env.NEXT_PUBLIC_CENTRAL_HUB_URL ||
    process.env.NEXT_PUBLIC_MCOM_SOLUTIONS_URL ||
    ''
  ).replace(/\/$/, '');
  return base ? `${base}${ACCOUNT_MANAGER_PATH}` : '';
}
