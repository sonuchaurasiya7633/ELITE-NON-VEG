'use client';
import React from 'react';
import { Empty, TabBar, useModuleTab } from '../components/ui';
import { useAdmin } from '../context/AdminContext';
import { ANALYTICS_TABS } from '../data/moduleTabs';
import SalesReport from './analytics/SalesReport';
import VisitorsPanel from './analytics/VisitorsPanel';

export default function AnalyticsPage() {
  const { allowed } = useAdmin();
  const tabs = ANALYTICS_TABS.filter((tab) => allowed(...tab.needs));
  const [tab, setTab] = useModuleTab('analytics', tabs);
  if (!tab) return <Empty>Your login cannot see the reports. Ask the owner for access.</Empty>;
  return (
    <div className="space-y-4">
      <TabBar tabs={tabs} value={tab} onChange={setTab} />
      {tab === 'business' ? <SalesReport /> : <VisitorsPanel tab={tab} />}
    </div>
  );
}
