'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatINR } from '@elite/constants';
import { Badge, Button, Card, Skeleton } from '@elite/ui';
import { adminApi } from '../services/api';

interface DashboardData {
  kpis: Record<string, number>;
  statusCounts: Record<string, number>;
}

export const DashboardPage: React.FC = () => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    adminApi
      .get<DashboardData>('/analytics/dashboard')
      .then((res) => setData(res.data || null))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load analytics'));
  }, []);

  if (error) return <Card className="p-6 text-sm text-[#B91C1C]">{error}</Card>;
  if (!data) return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <Skeleton key={n} className="h-24" />)}</div>;

  const k = data.kpis;
  const cards = [
    { label: 'Net Sales (DB)', value: formatINR(k.netSalesPaise), tone: 'green' as const },
    { label: 'Avg Order Value', value: formatINR(k.avgOrderValuePaise), tone: 'slate' as const },
    { label: "Today's Orders", value: String(k.todayOrders), tone: 'blue' as const },
    { label: 'Pending / New Orders', value: String(k.pendingOrders), tone: 'red' as const },
    { label: 'Fish Pre-Bookings', value: String(k.fishPrebookings), tone: 'blue' as const },
    { label: 'Total Customers', value: String(k.totalCustomers), tone: 'slate' as const },
    { label: 'Low Stock Products', value: String(k.lowStockProducts), tone: 'amber' as const },
    { label: 'Pending Reviews / Approvals', value: `${k.pendingReviews} / ${k.pendingApprovals}`, tone: 'amber' as const },
  ];

  const chartData = Object.entries(data.statusCounts).map(([status, count]) => ({
    status: status.replace(/_/g, ' '),
    count,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Live Business Overview</h1>
          <p className="text-xs text-[#64748B]">100% database-driven metrics across Storefront, POS, CRM, Delivery & Automations</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/order-board"><Button size="sm">Open Order Board →</Button></Link>
          <Link href="/pos"><Button size="sm" variant="secondary">POS Billing</Button></Link>
          <Link href="/social"><Button size="sm" variant="outline">✦ Social Auto-Studio</Button></Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.label} className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#64748B]">{c.label}</span>
              <Badge tone={c.tone}>LIVE</Badge>
            </div>
            <div className="mt-2 text-2xl font-black text-[#0F2B40]">{c.value}</div>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <h2 className="text-sm font-bold mb-4">Orders by Workflow Stage</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E6EC" />
                <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#D32323" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-bold">Operational Alerts</h2>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between rounded-lg bg-[#FFF1F1] p-3"><span>Abandoned Checkouts</span><strong className="text-[#D32323]">{k.abandonedCheckouts}</strong></div>
            <div className="flex justify-between rounded-lg bg-[#E7F7EE] p-3"><span>Active Delivery Riders</span><strong className="text-[#136F3A]">{k.activeRiders}</strong></div>
            <div className="flex justify-between rounded-lg bg-[#FFF5E5] p-3"><span>Expiring Batches (&lt;48h)</span><strong className="text-[#9A5B00]">{k.expiringStock}</strong></div>
            <div className="flex justify-between rounded-lg bg-[#F6F7F9] p-3"><span>Refunds Initiated</span><strong>{formatINR(k.refundTotalPaise)}</strong></div>
            <div className="flex justify-between rounded-lg bg-[#F6F7F9] p-3"><span>Failed Automations</span><strong>{k.failedAutomations}</strong></div>
          </div>
        </Card>
      </div>
    </div>
  );
};
