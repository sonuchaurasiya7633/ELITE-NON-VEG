import React from 'react';
import Link from 'next/link';
import { WifiOff } from 'lucide-react';
import { Button, Card } from '@elite/ui';

export default function OfflinePage() {
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <Card className="p-8 space-y-4">
        <WifiOff className="mx-auto h-12 w-12 text-[#D32323]" />
        <h1 className="text-2xl font-extrabold">You&apos;re Offline</h1>
        <p className="text-sm text-[#64748B]">
          Elite Nonveg needs an internet connection to fetch live fresh-cut inventory and delivery slots. Please reconnect and try again.
        </p>
        <Link href="/"><Button className="w-full">Retry Connection</Button></Link>
      </Card>
    </div>
  );
}
