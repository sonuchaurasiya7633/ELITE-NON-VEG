'use client';
import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { isKnownDevice } from '../utils/customerAuth';

const inputClass =
  'w-full h-12 px-3.5 rounded-xl border border-stone-300 bg-white text-sm focus:border-[#D32323] outline-none';

/** Sign in, or create an account, with the fingerprint (or face / screen lock) of the device. */
export default function FingerprintLogin({ initialMode, title, subtitle, onDone }) {
  const { signUp, signIn, notifyToast } = useStore();
  const [mode, setMode] = useState(() => initialMode || (isKnownDevice() ? 'login' : 'signup'));
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const isSignup = mode === 'signup';

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    if (isSignup && name.trim().length < 2) return setError('Please enter your full name.');
    if (isSignup && !/^[6-9]\d{9}$/.test(cleanPhone)) return setError('Please enter a valid 10-digit mobile number.');

    setError('');
    setBusy(true);
    try {
      const user = isSignup ? await signUp({ name: name.trim(), phone: cleanPhone }) : await signIn();
      notifyToast(isSignup ? `Welcome, ${user.name}! Your account is ready.` : `Welcome back, ${user.name}!`);
      onDone?.(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const switchMode = (next) => {
    setMode(next);
    setError('');
  };

  return (
    <div className="w-full max-w-md mx-auto bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-sm space-y-5">
      <div className="text-center space-y-2">
        <div className="w-16 h-16 rounded-full bg-[#FFF1F1] text-[#D32323] mx-auto inline-flex items-center justify-center text-3xl">
          <i className="fa-solid fa-fingerprint" aria-hidden="true" />
        </div>
        <h2 className="text-lg font-black text-[#0d263a]">{title || (isSignup ? 'Create your account' : 'Sign in')}</h2>
        <p className="text-xs text-stone-500">
          {subtitle || 'Use the fingerprint, face or screen lock of your phone. No password, no OTP.'}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-stone-100 text-xs font-extrabold">
        {[
          ['login', 'Sign In'],
          ['signup', 'New Customer'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => switchMode(id)}
            disabled={busy}
            aria-pressed={mode === id}
            className={`py-2.5 rounded-xl transition ${mode === id ? 'bg-white text-[#D32323] shadow-sm' : 'text-stone-600'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {isSignup && (
          <>
            <label className="block space-y-1 text-xs font-bold text-stone-700">
              <span>Full Name *</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                placeholder="Your full name"
                className={inputClass}
              />
            </label>
            <label className="block space-y-1 text-xs font-bold text-stone-700">
              <span>Mobile Number *</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                autoComplete="tel"
                placeholder="10-digit mobile number"
                className={inputClass}
              />
            </label>
          </>
        )}

        {error && (
          <p role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full h-12 rounded-2xl bg-[#D32323] hover:bg-[#A91818] disabled:opacity-60 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-md transition"
        >
          <i className="fa-solid fa-fingerprint" aria-hidden="true" />
          <span>{busy ? 'Waiting for your fingerprint...' : isSignup ? 'Create Account with Fingerprint' : 'Sign In with Fingerprint'}</span>
        </button>
      </form>

      <p className="text-[11px] text-stone-500 text-center">
        Your fingerprint stays on your device. We never receive or store it.
      </p>
    </div>
  );
}
