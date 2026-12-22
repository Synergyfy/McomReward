'use client';

import React from 'react';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';

export default function PreviewHeader() {
  const params = useParams();
  const pathname = usePathname();
  const campaignId = typeof params?.campaignId === 'string' ? params.campaignId : undefined;

  const navLinks = [
    { href: `/dashboard/campaigns/preview/${campaignId}/overview`, label: 'OVERVIEW' },
    { href: `/dashboard/campaigns/preview/${campaignId}/earn-points`, label: 'EARN POINTS' },
    { href: `/dashboard/campaigns/preview/${campaignId}/redeem-points`, label: 'REDEEM POINTS' },
    { href: `/dashboard/campaigns/preview/${campaignId}/contact-us`, label: 'CONTACT US' },
  ];

  return (
    <header className="relative bg-white shadow-md z-50">
      <div className="container mx-auto flex justify-center items-center p-4">
        <nav>
          <ul className="flex space-x-6">
            {navLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className={`transition-colors duration-200 ${
                    pathname === link.href
                      ? 'text-orange-600 font-semibold'
                      : 'text-gray-600 hover:text-orange-600'
                  }`}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
