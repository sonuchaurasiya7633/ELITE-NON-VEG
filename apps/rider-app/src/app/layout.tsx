import type { Metadata, Viewport } from 'next';
import React from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Elite Nonveg — Rider Delivery PWA',
  description: 'Installable delivery partner app for assigned orders, Google Maps navigation, OTP POD, and COD handover.',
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
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Elite Rider',
  },
};

export const viewport: Viewport = {
  themeColor: '#D32323',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="manifest" href="/manifest.json" crossOrigin="use-credentials" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.addEventListener('beforeinstallprompt',function(e){
                e.preventDefault();
                window.__eliteRiderInstallPrompt=e;
                window.dispatchEvent(new Event('elite-rider-pwa-ready'));
              });
              if('serviceWorker' in navigator){
                navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(function(){});
              }
            `,
          }}
        />
      </head>
      <body className="bg-[#F6F7F9] text-[#141518] antialiased">{children}</body>
    </html>
  );
}
