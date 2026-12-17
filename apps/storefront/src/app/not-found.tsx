import type { Metadata } from 'next';
import React from 'react';
import { UserStorefrontClient } from '../components/UserStorefrontClient';

export const metadata: Metadata = { title: 'Page not found', robots: { index: false } };

/** The website itself shows the "not found" page, with its header and menu. */
export default function NotFound() {
  return <UserStorefrontClient />;
}
