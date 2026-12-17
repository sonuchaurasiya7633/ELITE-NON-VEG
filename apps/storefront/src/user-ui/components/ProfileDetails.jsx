'use client';
import React, { useEffect, useState } from 'react';
import { useStore } from '../context/StoreContext';
import FingerprintLogin from './FingerprintLogin';

const inputClass = 'w-full px-3.5 py-2.5 rounded-xl border border-stone-300';

/** Sign-in for guests; name, contact details and sign-out for customers. Used by the account page and popup. */
export default function ProfileDetails() {
  const { user, authStatus, setUser, saveProfile, signOut, notifyToast } = useStore();
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(user.name);
    setPhone(user.phone);
  }, [user.name, user.phone]);

  if (authStatus === 'checking') {
    return <p className="py-10 text-center text-xs font-bold text-stone-500">Checking your sign-in...</p>;
  }
  if (!user.isLoggedIn) return <FingerprintLogin />;

  const run = async (action, doneMessage) => {
    setSaving(true);
    try {
      await action();
      notifyToast(doneMessage);
    } catch (err) {
      notifyToast(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3 text-xs">
        <span className="font-bold text-emerald-800">
          <i className="fa-solid fa-fingerprint mr-1.5" aria-hidden="true" /> Signed in as {user.name} ({user.phone})
        </span>
        <button type="button" disabled={saving} onClick={() => run(signOut, 'Signed out.')} className="font-bold text-red-700 shrink-0">
          Sign Out
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveProfile({ name: name.trim(), phone: phone.trim() }), 'Profile saved!');
        }}
        className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs"
      >
        <label className="font-bold text-stone-600 space-y-1">
          <span className="block">Full Name</span>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} minLength={2} className={inputClass} required />
        </label>
        <label className="font-bold text-stone-600 space-y-1">
          <span className="block">Mobile Number</span>
          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} required />
        </label>
        <label className="font-bold text-stone-600 space-y-1">
          <span className="block">Email</span>
          <input type="email" value={user.email} onChange={(e) => setUser((p) => ({ ...p, email: e.target.value }))} className={inputClass} />
        </label>
        <label className="font-bold text-stone-600 space-y-1">
          <span className="block">Birthday (Optional for Birthday Rewards)</span>
          <input type="date" value={user.birthday} onChange={(e) => setUser((p) => ({ ...p, birthday: e.target.value }))} className={inputClass} />
        </label>
        <button type="submit" disabled={saving} className="sm:col-span-2 h-11 rounded-xl bg-elite-navy disabled:opacity-60 text-white font-bold">
          Save Profile
        </button>
      </form>
    </div>
  );
}
