'use client';
import React from 'react';
import OrderBoard from '../components/OrderBoard';
import { Empty, TabBar, useModuleTab } from '../components/ui';
import { useAdmin } from '../context/AdminContext';
import { GROCERY_TABS } from '../data/moduleTabs';
import GroceryItems from './grocery/GroceryItems';

/** Orders with grocery items, and the price and stock of every grocery item. */
export default function GroceryPage() {
  const { allowed } = useAdmin();
  const tabs = GROCERY_TABS.filter((tab) => allowed(...tab.needs));
  const [tab, setTab] = useModuleTab('grocery', tabs);
  if (!tab) return <Empty>Your login cannot see grocery. Ask the owner for access.</Empty>;
  return (
    <div className="space-y-4">
      <TabBar tabs={tabs} value={tab} onChange={setTab} />
      {tab === 'items' ? <GroceryItems /> : <OrderBoard department="GROCERY" />}
    </div>
  );
}
