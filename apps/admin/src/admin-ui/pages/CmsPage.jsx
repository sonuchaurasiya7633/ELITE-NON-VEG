'use client';
import React from 'react';
import { Empty, TabBar, useModuleTab } from '../components/ui';
import { useAdmin } from '../context/AdminContext';
import { CMS_TABS } from '../data/moduleTabs';
import BlogPanel from './cms/BlogPanel';
import BusinessPanel from './cms/BusinessPanel';
import CategoriesPanel from './cms/CategoriesPanel';
import CouponsPanel from './cms/CouponsPanel';
import FaqPanel from './cms/FaqPanel';
import MediaPanel from './cms/MediaPanel';
import MenusPanel from './cms/MenusPanel';
import PagesPanel from './cms/PagesPanel';
import ProductsPanel from './cms/ProductsPanel';

const PANELS = {
  products: ProductsPanel,
  categories: CategoriesPanel,
  coupons: CouponsPanel,
  pages: PagesPanel,
  menus: MenusPanel,
  media: MediaPanel,
  blog: BlogPanel,
  faq: FaqPanel,
  business: BusinessPanel,
};

/** Everything customers see on the website, in one place. */
export default function CmsPage() {
  const { allowed } = useAdmin();
  const tabs = CMS_TABS.filter((tab) => allowed(...tab.needs));
  const [tab, setTab] = useModuleTab('cms', tabs);
  const Panel = PANELS[tab];
  if (!Panel) return <Empty>Your login cannot change the website. Ask the owner for access.</Empty>;
  return (
    <div className="space-y-4">
      <TabBar tabs={tabs} value={tab} onChange={setTab} />
      <Panel />
    </div>
  );
}
