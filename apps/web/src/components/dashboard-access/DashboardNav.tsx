'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  Activity,
  Award,
  Banknote,
  BarChart3,
  Bell,
  Coins,
  CreditCard,
  Gift,
  HandCoins,
  Heart,
  Home,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  MapPin,
  Megaphone,
  QrCode,
  Settings,
  Star,
  Stamp,
  Store,
  Tag,
  Ticket,
  Trophy,
  User,
  Users,
  Wallet,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import {
  buildNavigation,
  normalizePathname,
  type DashboardAccessState,
  type FilteredNavPage,
  type FilteredNavSection,
  type Surface,
} from '@mcom/dashboard-access';

export const NAV_ICONS: Record<string, LucideIcon> = {
  activity: Activity,
  'bar-chart': BarChart3,
  users: Users,
  heart: Heart,
  gift: Gift,
  ticket: Ticket,
  coins: Coins,
  megaphone: Megaphone,
  tag: Tag,
  award: Award,
  'qr-code': QrCode,
  image: Award,
  user: User,
  star: Star,
  'life-buoy': LifeBuoy,
  wallet: Wallet,
  banknote: Banknote,
  settings: Settings,
  'credit-card': CreditCard,
  'key-round': KeyRound,
  home: Home,
  store: Store,
  zap: Zap,
  trophy: Trophy,
  stamp: Stamp,
  'hand-coins': HandCoins,
  'map-pin': MapPin,
  bell: Bell,
  'layout-dashboard': LayoutDashboard,
};

export function NavIcon({
  iconKey,
  className,
}: {
  iconKey: string;
  className?: string;
}) {
  const Icon = NAV_ICONS[iconKey] || LayoutDashboard;
  return <Icon className={className} aria-hidden="true" />;
}

function flattenVisiblePages(
  sections: FilteredNavSection[],
): Array<{ section: FilteredNavSection; page: FilteredNavPage }> {
  const pages: Array<{ section: FilteredNavSection; page: FilteredNavPage }> = [];
  const walk = (section: FilteredNavSection, list: FilteredNavPage[]) => {
    for (const page of list) {
      pages.push({ section, page });
      if (page.children.length) walk(section, page.children);
    }
  };
  for (const section of sections) walk(section, section.pages);
  return pages;
}

export interface DashboardNavProps {
  surface: Surface;
  states: DashboardAccessState[];
  pathname: string;
  variant?: 'sidebar' | 'bottom';
  onNavigate?: (href: string) => void;
  onLinkClick?: () => void;
  hrefTransform?: (href: string) => string;
  bottomKeys?: string[];
  isCollapsed?: boolean;
  className?: string;
  listClassName?: string;
  linkClassName?: (active: boolean, href?: string, allowed?: boolean) => string;
  activePath?: string;
  ariaLabel?: string;
}

export function DashboardNav({
  surface,
  states,
  pathname,
  variant = 'sidebar',
  onNavigate,
  onLinkClick,
  hrefTransform,
  bottomKeys,
  isCollapsed = false,
  className,
  listClassName,
  linkClassName,
  activePath,
  ariaLabel,
}: DashboardNavProps) {
  const navigation = useMemo(() => buildNavigation(surface, states), [surface, states]);
  const currentPath = normalizePathname(activePath || pathname || '/');

  const transformHref = (href: string) => (hrefTransform ? hrefTransform(href) : href);

  const isActive = (href: string, exactRoot = false) => {
    const target = normalizePathname(transformHref(href));
    if (target === currentPath) return true;
    if (exactRoot && target === normalizePathname(surface === 'business' ? '/dashboard' : '/participant')) {
      return false;
    }
    return currentPath.startsWith(`${target}/`);
  };

  const renderLink = (
    href: string,
    classNameValue: string,
    children: React.ReactNode,
    allowed: boolean,
    onNavigateOverride?: () => void,
  ) => {
    const transformed = transformHref(href);
    const navDataProps = {
      'data-nav-allowed': String(allowed),
      'data-nav-href': transformed,
      'aria-disabled': undefined,
      title: allowed ? undefined : 'Currently unavailable',
    } as const;
    // Disabled entries stay fully clickable — the route gate renders the
    // restricted screen after navigation. Never block pointer navigation here.
    if (onNavigate) {
      return (
        <a
          href={transformed}
          className={classNameValue}
          {...navDataProps}
          onClick={(event) => {
            event.preventDefault();
            onNavigateOverride?.();
            onLinkClick?.();
            onNavigate(transformed);
          }}
        >
          {children}
        </a>
      );
    }
    return (
      <Link
        href={transformed}
        className={classNameValue}
        {...navDataProps}
        onClick={() => {
          onNavigateOverride?.();
          onLinkClick?.();
        }}
      >
        {children}
      </Link>
    );
  };

  if (variant === 'bottom') {
    const allPages = flattenVisiblePages(navigation.sections).filter(
      ({ page }) => page.children.length === 0 || true,
    );
    const visibleByKey = new Map(allPages.map((entry) => [entry.page.key, entry]));
    const preferredKeys =
      bottomKeys ??
      (surface === 'business'
        ? [
            'business.home',
            'business.stamp-rewards',
            'business.campaigns.list',
            'business.customers',
          ]
        : ['customer.home', 'customer.market', 'customer.wallet', 'customer.settings']);
    let chosen = preferredKeys
      .map((key) => visibleByKey.get(key))
      .filter((entry): entry is { section: FilteredNavSection; page: FilteredNavPage } => Boolean(entry));
    // Remove duplicate keys while preserving order.
    const seen = new Set<string>();
    chosen = chosen.filter((entry) => {
      if (seen.has(entry.page.key)) return false;
      seen.add(entry.page.key);
      return true;
    });
    if (chosen.length === 0) chosen = allPages.slice(0, 4);

    return (
      <nav
        aria-label={ariaLabel || 'Primary dashboard navigation'}
        className={
          className ||
          'fixed bottom-0 left-0 right-0 z-50 border-t border-gray-200 bg-white shadow-[0_-2px_10px_rgba(0,0,0,0.05)] md:hidden'
        }
      >
        <div className={listClassName || 'flex h-16 items-center justify-around px-2'}>
          {chosen.map(({ page }) => {
            const active = isActive(page.href);
            return (
              <React.Fragment key={page.key}>
                {renderLink(
                  page.href,
                  `flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-3 py-1.5 transition-colors ${
                    active ? 'text-orange-600' : 'text-gray-400 hover:text-gray-600'
                  } ${page.allowed ? '' : 'opacity-75'}`,
                  <>
                    <span className={`rounded-lg p-1.5 ${active ? 'bg-orange-50' : ''}`}>
                      <NavIcon iconKey={page.iconKey} className="h-5 w-5" />
                    </span>
                    <span className="text-[10px] font-medium leading-none">{page.label}</span>
                  </>,
                  page.allowed,
                )}
              </React.Fragment>
            );
          })}
        </div>
      </nav>
    );
  }

  const defaultLinkClass = (active: boolean, allowed = true) =>
    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
      active
        ? 'bg-orange-600 text-white'
        : 'text-gray-600 hover:bg-orange-100 hover:text-orange-600'
    } ${allowed ? '' : 'opacity-75'}`;

  const renderPage = (section: FilteredNavSection, page: FilteredNavPage, depth = 0) => {
    const active = isActive(page.href, true);
    const padding = depth > 0 ? 'pl-7' : '';
    if (isCollapsed) {
      return (
        <li key={page.key} data-nav-page-key={page.key}>
          {renderLink(
            page.href,
            `${linkClassName ? linkClassName(active, page.href, page.allowed) : defaultLinkClass(active, page.allowed)} justify-center px-2`,
            <span title={page.label}>
              <NavIcon iconKey={page.iconKey} className="h-5 w-5" />
              <span className="sr-only">{page.label}</span>
            </span>,
            page.allowed,
          )}
        </li>
      );
    }
    return (
      <li key={page.key} data-nav-page-key={page.key}>
        {renderLink(
          page.href,
          `${linkClassName ? linkClassName(active, page.href, page.allowed) : defaultLinkClass(active, page.allowed)} ${padding}`,
          <>
            <NavIcon iconKey={page.iconKey} className="h-5 w-5 shrink-0" />
            <span className="truncate">{page.label}</span>
          </>,
          page.allowed,
        )}
        {page.children.length > 0 && (
          <ul className="mt-1 space-y-1">
            {page.children.map((child) => renderPage(section, child, depth + 1))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <nav
      aria-label={ariaLabel || `${surface === 'business' ? 'Business' : 'Customer'} dashboard navigation`}
      className={className}
    >
      <ul className={listClassName || 'space-y-1 text-sm font-medium'}>
        {navigation.sections.map((section) => {
          const showHeading = section.pages.length > 1;
          return (
            <li
              key={section.key}
              data-nav-section-key={section.key}
              data-nav-allowed={String(section.allowed)}
              className="list-none"
            >
              {showHeading && !isCollapsed && (
                <div className="px-3 pb-1.5 pt-5 text-[11px] font-semibold uppercase tracking-[0.08em] text-gray-400">
                  {section.label}
                </div>
              )}
              <ul className="space-y-1">
                {section.pages.map((page) => renderPage(section, page))}
              </ul>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
