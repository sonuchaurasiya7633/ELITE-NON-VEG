'use client';

import dynamic from 'next/dynamic';

const ZipAdminApp = dynamic(() => import('../admin-ui/App'), {
  ssr: false,
  loading: () => (
    <div className="min-h-screen flex items-center justify-center bg-[#0F2B40] text-white text-xs font-bold">
      Loading Elite Nonveg Admin...
    </div>
  ),
});

export function ZipAdminClient({
  initialModule = 'dashboard',
  initialSubTab,
}: {
  initialModule?: string;
  initialSubTab?: string;
}) {
  return <ZipAdminApp initialModule={initialModule} initialSubTab={initialSubTab} />;
}
