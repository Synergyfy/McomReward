import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'Dashboard access preview',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function DashboardAccessPreviewLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="min-h-screen bg-gray-100">{children}</div>;
}
