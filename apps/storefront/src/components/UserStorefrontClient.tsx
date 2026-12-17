'use client';

import dynamic from 'next/dynamic';
import React, { useCallback, useState } from 'react';
import { FoodTechPreloader } from './FoodTechPreloader';
import { PwaRegistrar } from './PwaRegistrar';

const ZipUserStorefrontApp = dynamic(() => import('../user-ui/App.jsx'), {
  ssr: false,
  loading: () => <FoodTechPreloader />,
});

/** `children` is the plain HTML of the page. The website takes its place once it runs in the browser. */
export const UserStorefrontClient: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const [isRunning, setRunning] = useState(false);
  const onReady = useCallback(() => setRunning(true), []);
  return (
    <>
      <PwaRegistrar />
      {!isRunning && children && (
        <>
          <noscript>
            <style>{'.storefront-app { display: none }'}</style>
          </noscript>
          {children}
        </>
      )}
      <div className="storefront-app">
        <ZipUserStorefrontApp onReady={onReady} />
      </div>
    </>
  );
};
