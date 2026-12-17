'use client';
import React from 'react';
import { CustomCmsSections } from '../components/CmsDynamicBlocks';
import RichText from '../components/RichText';
import { PageBanner } from '../components/SiteChrome';
import SiteLink from '../components/SiteLink';

/** A page that was added in the admin panel. */
export default function AddedPage({ page }) {
  return (
    <div>
      <PageBanner title={page.title} crumbs={[{ label: page.title }]} image="/assets/images/all-banner.jpg" />
      {page.content.trim() && (
        <div className="mx-auto max-w-4xl px-4 pt-8 sm:px-8">
          <div className="rounded-3xl border border-stone-200 bg-white p-6 sm:p-8">
            <RichText text={page.content} />
          </div>
        </div>
      )}
      <CustomCmsSections pageSlug={page.slug} className="py-8" />
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl space-y-4 px-4 py-20 text-center">
      <p className="text-5xl font-black text-[#D32323]">404</p>
      <h1 className="text-2xl font-black text-[#0d263a]">This page does not exist</h1>
      <p className="text-sm text-stone-600">It may have moved, or the address has a typing mistake.</p>
      <div className="flex flex-wrap justify-center gap-3">
        <SiteLink to="/shop" className="rounded-xl bg-[#D32323] px-5 py-2.5 text-sm font-extrabold text-white">
          See all products
        </SiteLink>
        <SiteLink to="/" className="rounded-xl bg-stone-200 px-5 py-2.5 text-sm font-extrabold text-[#0d263a]">
          Home
        </SiteLink>
      </div>
    </div>
  );
}
