'use client';
import React from 'react';
import OrderBoard from '../components/OrderBoard';
import RazorpayReconView from '../components/RazorpayReconView';
import { Empty, TabBar, useModuleTab } from '../components/ui';
import { useAdmin } from '../context/AdminContext';
import { ORDER_TABS } from '../data/moduleTabs';
import NewOrder from './orders/NewOrder';

const PANELS = { kanban: OrderBoard, new: NewOrder, list: RazorpayReconView };

export default function OrdersPage() {
  const { allowed } = useAdmin();
  const tabs = ORDER_TABS.filter((tab) => allowed(...tab.needs));
  const [tab, setTab] = useModuleTab('orders', tabs);
  const Panel = PANELS[tab];
  if (!Panel) return <Empty>Your login cannot see orders. Ask the owner for access.</Empty>;
  return (
    <div className="space-y-4">
      <TabBar tabs={tabs} value={tab} onChange={setTab} />
      <Panel />
    </div>
  );
}
