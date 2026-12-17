import type { Metadata } from 'next';
import { notFound, permanentRedirect, redirect } from 'next/navigation';
import React from 'react';
import { JsonLd, SeoContent } from '../../components/SeoContent';
import { UserStorefrontClient } from '../../components/UserStorefrontClient';
import { loadSeoPage } from '../../services/seo';

interface Props {
  params: Promise<{ slug?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function pagePath({ params, searchParams }: Props): Promise<string> {
  const path = `/${((await params).slug || []).join('/')}`;
  // The home page also opens a category with ?category=mutton. Its main address is /shop/mutton.
  const category = path === '/' ? (await searchParams).category : undefined;
  return typeof category === 'string' && category && category !== 'all' ? `/shop/${category}` : path;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const path = await pagePath(props);
  const page = await loadSeoPage(path);
  if (!page || page.status !== 'ok') {
    return {
      alternates: { canonical: path },
    };
  }
  const { title, description, canonical, image, noindex, verification } = page;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical },
    robots: noindex
      ? { index: false, follow: true, googleBot: { index: false, follow: true } }
      : {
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
      siteName: 'Elite Nonveg',
      title,
      description,
      url: canonical,
      images: image ? [{ url: image, alt: title }] : undefined,
      type: page.kind === 'blog' ? 'article' : 'website',
      locale: 'en_IN',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: image ? [image] : undefined,
    },
    verification: {
      ...(verification.google ? { google: verification.google } : {}),
      ...(verification.bing ? { other: { 'msvalidate.01': verification.bing } } : {}),
    },
  };
}

export default async function StorefrontPage(props: Props) {
  const page = await loadSeoPage(await pagePath(props));
  if (page?.status === 'redirect' && page.redirectTo) {
    if (page.permanent) permanentRedirect(page.redirectTo);
    redirect(page.redirectTo);
  }
  if (page?.status === 'not_found') notFound();
  return (
    <>
      {page?.jsonLd && <JsonLd data={page.jsonLd} />}
      <UserStorefrontClient>{page && <SeoContent page={page} />}</UserStorefrontClient>
    </>
  );
}
