'use client';
import React from 'react';
import LiveFleetMap from '../components/LiveFleetMap';
import { Empty, TabBar, useModuleTab } from '../components/ui';
import { useAdmin } from '../context/AdminContext';
import { DELIVERY_TABS } from '../data/moduleTabs';
import AreasPanel from './delivery/AreasPanel';
import RiderRequestsPanel from './delivery/RiderRequestsPanel';
import RidersPanel from './delivery/RidersPanel';

const PANELS = { zones: AreasPanel, riders: RidersPanel, requests: RiderRequestsPanel, map: LiveFleetMap };

export default function DeliveryPage() {
  const { allowed, riderApps } = useAdmin();
  const pendingRequests = (riderApps || []).filter((a) => ['PENDING', 'UNDER_REVIEW'].includes(a.status)).length;
  const tabs = DELIVERY_TABS.filter((tab) => allowed(...tab.needs)).map((t) =>
    t.id === 'requests' ? { ...t, count: pendingRequests } : t
  );
  const [tab, setTab] = useModuleTab('delivery', tabs);
  const Panel = PANELS[tab];
  if (!Panel) return <Empty>Your login cannot see delivery. Ask the owner for access.</Empty>;
  return (
    <div className="space-y-4">
      <TabBar tabs={tabs} value={tab} onChange={setTab} />
      <Panel />
    </div>
  );
}
