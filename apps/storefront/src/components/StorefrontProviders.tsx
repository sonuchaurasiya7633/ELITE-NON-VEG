'use client';

import React from 'react';
import { Provider } from 'react-redux';
import { store } from '../store';
import { StorefrontLayout } from '../layouts/StorefrontLayout';
import { PwaRegistrar } from './PwaRegistrar';

export const StorefrontProviders: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Provider store={store}>
    <PwaRegistrar />
    <StorefrontLayout>{children}</StorefrontLayout>
  </Provider>
);
