import type { Metadata, Viewport } from 'next';
import React from 'react';
import './globals.css';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://elitenonveg.com').replace(/\/$/, '');

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Elite Nonveg — Fresh-Cut Meat, Coastal Fish, Seafood, Ready-to-Cook & Pickles in Hyderabad',
    template: '%s | Elite Nonveg',
  },
  description:
    'Order fresh-cut chicken, tender goat mutton, coastal Seer Fish (Vanjaram), prawns, ready-to-cook marinades, and homemade Andhra pickles online in Hyderabad. 100% Halal, cut fresh on order and delivered chilled (0–4°C).',
  keywords: [
    'fresh meat delivery Hyderabad',
    'online chicken delivery Hyderabad',
    'tender goat mutton Hyderabad',
    'fresh fish online Hyderabad',
    'Vanjaram Seer Fish Hyderabad',
    'cleaned prawns online Hyderabad',
    'Andhra nonveg pickles',
    'ready to cook marinades Hyderabad',
    'halal meat online Hyderabad',
    'Elite Nonveg',
  ],
  authors: [{ name: 'Elite Nonveg', url: SITE_URL }],
  creator: 'Elite Nonveg',
  publisher: 'Elite Nonveg',
  category: 'Food & Grocery',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: SITE_URL,
    siteName: 'Elite Nonveg',
    title: 'Elite Nonveg — Fresh-Cut Meat, Coastal Fish & Pickles in Hyderabad',
    description:
      'Order fresh-cut chicken, tender goat mutton, coastal fish, prawns, ready-to-cook starters & Andhra pickles delivered chilled (0–4°C) in Hyderabad.',
    images: [
      {
        url: '/assets/images/hero-prawns.png',
        width: 1200,
        height: 630,
        alt: 'Elite Nonveg Fresh-Cut Meat & Coastal Seafood Hyderabad',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Elite Nonveg — Fresh-Cut Meat & Coastal Seafood in Hyderabad',
    description:
      '100% fresh-cut chicken, goat mutton, Vanjaram fish, prawns & homemade pickles delivered chilled across Hyderabad.',
    images: ['/assets/images/hero-prawns.png'],
  },
  icons: {
    icon: '/icon-192.png?v=4',
    apple: '/apple-touch-icon.png?v=4',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Elite Nonveg',
  },
};

export const viewport: Viewport = {
  themeColor: '#D32323',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <head>
        <link rel="manifest" href="/manifest.json" crossOrigin="use-credentials" />
        <link rel="preload" href="/legacy-home-body.html" as="fetch" crossOrigin="anonymous" />
        <link rel="preload" href="/assets/images/hero-prawns.png" as="image" fetchPriority="high" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://cdnjs.cloudflare.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Playball&family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&family=Outfit:wght@400;500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.addEventListener('beforeinstallprompt',function(e){
                e.preventDefault();
                window.__eliteInstallPrompt=e;
                window.dispatchEvent(new Event('elite-pwa-ready'));
              });
              if('serviceWorker' in navigator){
                navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(function(){});
              }
            `,
          }}
        />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
