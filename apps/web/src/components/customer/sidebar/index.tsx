'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { DashboardNav } from '@/components/dashboard-access/DashboardNav';
import { useDashboardAccessOptional } from '@/context/DashboardAccessContext';

interface CustomerSidebarProps {
  isOpen: boolean;
  onClose?: () => void;
  activePath?: string;
  basePath?: string;
}

export default function CustomerSidebar({
  isOpen,
  onClose,
  activePath,
  basePath = '/participant',
}: CustomerSidebarProps) {
  const pathname = usePathname() || '/participant';
  const access = useDashboardAccessOptional();

  const transformHref = (href: string) => {
    if (!basePath || basePath === '/participant') return href;
    if (href === '/participant') return basePath;
    if (href.startsWith('/participant/')) {
      return `${basePath}${href.slice('/participant'.length)}`;
    }
    return href;
  };

  return (
    <div
      className={`
        fixed top-0 left-0 h-full w-64 bg-white text-gray-800 p-4 z-40 shadow-lg
        transform transition-transform duration-300 ease-in-out
        md:translate-x-0
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
      `}
    >
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-orange-600 tracking-tighter">
          M-Com Rewards
        </h2>
      </div>
      <DashboardNav
        surface="customer"
        states={access?.states ?? []}
        pathname={activePath || pathname}
        activePath={activePath || pathname}
        hrefTransform={transformHref}
        onLinkClick={onClose}
        listClassName="space-y-2"
        linkClassName={(active, _href, allowed = true) =>
          `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-200 ${
            active
              ? 'bg-orange-600 text-white'
              : 'text-gray-600 hover:bg-orange-100 hover:text-orange-600'
          } ${allowed ? '' : 'opacity-75'}`
        }
      />
    </div>
  );
}
