'use client';
import React, { useEffect, useState } from 'react';
import { PageBanner } from '../components/SiteChrome';
import { CustomCmsSections } from '../components/CmsDynamicBlocks';
import SiteLink from '../components/SiteLink';

/** Short tips, shown until the first article is published in the admin panel. */
const STARTER_TIPS = [
  {
    id: 'art-chicken-cuts',
    category: 'Chicken Guides',
    title: 'Choosing the Right Chicken Cut: Curry Cut vs Boneless vs Tikka Cubes',
    summary: 'Learn when to pick bone-in curry cuts for rich Hyderabadi gravies, skinless breast fillets for grills, or Natu Kodi for Sunday pulusu.',
    shopCategory: 'chicken',
    img: '/assets/images/explore-chicken.jpg',
    readTime: '3 min read',
  },
  {
    id: 'art-mutton-biryani',
    category: 'Mutton & Biryani',
    title: 'Why Shoulder & Nalli Cuts Make the Best Hyderabadi Dum Biryani',
    summary: 'Bone-in mutton biryani pieces release collagen during slow dum cooking, keeping meat juicy while infusing basmati rice.',
    shopCategory: 'mutton',
    img: '/assets/images/quality-mutton.jpg',
    readTime: '4 min read',
  },
  {
    id: 'art-fish-cuts',
    category: 'Seafood Pre-Book',
    title: 'Bengali Cutting vs Center Steaks: How to Order Vanjaram & Korameenu',
    summary: 'Discover why Bengali cutting suits mustard fish curries while center steaks and scored lines work best for crisp tawa fry.',
    shopCategory: 'fish',
    img: '/assets/images/hero-fish.png',
    readTime: '3 min read',
  },
  {
    id: 'art-pickles',
    category: 'Homemade Pickles',
    title: 'Preservative-Free Hyderabadi Non-Veg Pickles in Cold-Pressed Gingelly Oil',
    summary: 'How small-batch chicken, boneless mutton, fish, and prawn pickles stay naturally flavorful without artificial preservatives.',
    shopCategory: 'pickles',
    img: '/assets/images/showcase-hyderabadi-boneless-mutton-pickle.jpg',
    readTime: '3 min read',
  },
];

export default function BlogPage() {
  const [posts, setPosts] = useState([]);
  useEffect(() => {
    fetch('/api/v1/blogs')
      .then((res) => (res.ok ? res.json() : { data: [] }))
      .then(({ data }) => setPosts(data))
      .catch(() => {}); // The starter tips stay
  }, []);
  const cards = posts.length
    ? posts.map((post) => ({
        id: post._id,
        category: post.category,
        title: post.title,
        summary: post.summary,
        img: post.featuredImage || '/assets/images/all-banner.jpg',
        alt: post.imageAlt || post.title,
        readTime: `${Math.max(1, Math.round(post.content.split(/\s+/).length / 200))} min read`,
        link: `/blog/${post.slug}`,
        action: 'Read article →',
      }))
    : STARTER_TIPS.map((tip) => ({ ...tip, alt: tip.title, link: `/shop/${tip.shopCategory}`, action: `Shop ${tip.category.split(' ')[0]} Cuts →` }));

  return (
    <div>
      <PageBanner
        cmsKey="blog_hero"
        title="Kitchen Guides, Cut Advice & Blog"
        subtitle="Answer-first culinary guides on fresh chicken, mutton biryani cuts, coastal seafood preparation, and homemade pickles."
        crumbs={[{ label: 'Blog & Cut Guides' }]}
      />
      <CustomCmsSections pageSlug="blog" className="pt-6" />

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 grid grid-cols-1 md:grid-cols-2 gap-6">
        {cards.map((art) => (
          <article key={art.id} className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-sm flex flex-col">
            <img src={art.img} alt={art.alt} className="h-52 w-full object-cover" />
            <div className="p-6 flex-1 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between text-xs text-stone-500 font-bold">
                  <span className="text-elite-red uppercase">{art.category}</span>
                  <span>{art.readTime}</span>
                </div>
                <h2 className="mt-2 text-xl font-black text-[#0d263a]">{art.title}</h2>
                <p className="mt-2 text-sm text-stone-600 leading-relaxed">{art.summary}</p>
              </div>
              <SiteLink to={art.link} aria-label={`${art.action} ${art.title}`} className="self-start px-4 py-2 rounded-xl bg-elite-red text-white text-xs font-bold hover:bg-red-700">
                {art.action}
              </SiteLink>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
