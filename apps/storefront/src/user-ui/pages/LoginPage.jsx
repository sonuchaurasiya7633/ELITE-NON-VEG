'use client';
import React from 'react';
import { CustomCmsSections } from '../components/CmsDynamicBlocks';
import FingerprintLogin from '../components/FingerprintLogin';
import { useStore } from '../context/StoreContext';

export default function LoginPage({ initialMode }) {
  const { navigate } = useStore();
  const isSignup = initialMode === 'signup';

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex flex-col">
      <div className="bg-white border-b border-stone-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[#0d263a] hover:text-[#D32323] transition"
          >
            <span className="w-8 h-8 rounded-full bg-stone-100 inline-flex items-center justify-center">
              <i className="fa-solid fa-arrow-left text-xs" />
            </span>
            <span>Back to Store</span>
          </button>
          <span className="text-xs font-extrabold text-stone-500">
            {isSignup ? 'Create Elite Account' : 'Secure Sign In'}
          </span>
        </div>
      </div>
      <CustomCmsSections pageSlug="login" className="pt-4" />

      <div className="flex-1 flex items-center justify-center px-4 py-8">
        <FingerprintLogin key={initialMode} initialMode={initialMode} onDone={() => navigate('/account')} />
      </div>
    </div>
  );
}
