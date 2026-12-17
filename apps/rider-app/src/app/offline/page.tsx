import React from 'react';
import { Card } from '@elite/ui';

export default function RiderOfflinePage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <Card className="p-6 text-center space-y-2 max-w-sm">
        <h1 className="text-lg font-extrabold">Rider App Offline</h1>
        <p className="text-xs text-[#64748B]">You are currently offline. Reconnect to sync assigned orders and confirm deliveries.</p>
      </Card>
    </div>
  );
}
