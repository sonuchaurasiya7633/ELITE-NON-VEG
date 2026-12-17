import type { Metadata } from 'next';
import React from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Elite Nonveg — Super Admin Control Center',
  description: 'Centralized operations, inventory, CRM, CMS, SEO, and AI business management.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false },
  },
  icons: {
    icon: '/icon-192.png?v=4',
    apple: '/apple-touch-icon.png?v=4',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-[#0F2B40] antialiased">{children}</body>
    </html>
  );
}
