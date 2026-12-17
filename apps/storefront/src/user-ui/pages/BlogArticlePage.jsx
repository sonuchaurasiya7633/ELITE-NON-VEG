'use client';
import React, { useEffect, useState } from 'react';
import FoodTechPreloader from '../../components/FoodTechPreloader';
import RichText from '../components/RichText';
import { PageBanner } from '../components/SiteChrome';
import SiteLink from '../components/SiteLink';
import { useStore } from '../context/StoreContext';
import { NotFoundPage } from './AddedPage';

export default function BlogArticlePage({ slug }) {
  const { catalog } = useStore();
  const [post, setPost] = useState(undefined); // undefined: loading, null: not found

  useEffect(() => {
    let isCurrent = true;
    setPost(undefined);
    fetch(`/api/v1/blogs/${encodeURIComponent(slug)}`)
      .then((res) => (res.ok ? res.json() : { data: null }))
      .then(({ data }) => isCurrent && setPost(data))
      .catch(() => isCurrent && setPost(null));
    return () => {
      isCurrent = false;
    };
  }, [slug]);

  if (post === undefined) return <FoodTechPreloader compact />;
  if (post === null) return <NotFoundPage />;
  const ids = new Set(post.relatedProductIds.map((p) => p._id));
  const products = catalog.filter((p) => ids.has(p.productId));
  const date = new Date(post.publishedAt || post.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <article>
      <PageBanner title={post.title} crumbs={[{ label: 'Blog', path: '/blog' }, { label: post.category }]} image="/assets/images/all-banner.jpg" />
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-8">
        <p className="text-xs font-bold text-stone-500">
          {post.authorName} · {date}
        </p>
        {post.featuredImage && <img src={post.featuredImage} alt={post.imageAlt || post.title} className="max-h-[420px] w-full rounded-3xl object-cover" />}
        {post.summary && <p className="rounded-2xl border-l-4 border-[#D32323] bg-white p-5 text-base font-semibold leading-relaxed text-[#0d263a]">{post.summary}</p>}
        <RichText text={post.content} />
        {products.length > 0 && (
          <section className="space-y-3 pt-4">
            <h2 className="text-xl font-black text-[#0d263a]">Order it fresh</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {products.map((p) => (
                <SiteLink key={p.id} to={`/product/${p.slug}`} className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-3 hover:border-[#D32323]">
                  <img src={p.img} alt="" className="h-16 w-16 rounded-xl object-cover" />
                  <span>
                    <span className="block text-sm font-extrabold text-[#0d263a]">{p.name}</span>
                    <span className="text-xs text-stone-500">
                      {p.unit} · ₹{p.price}
                    </span>
                  </span>
                </SiteLink>
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
}
