'use client';
import React from 'react';
import { useStore } from '../context/StoreContext';

export default function WalletModal() {
  const { wallet, topUpWallet, user, activeModal, setActiveModal, notifyToast } = useStore();

  if (activeModal !== 'wallet') return null;

  const copyReferral = async () => {
    try {
      await navigator.clipboard.writeText(user.referralCode);
      notifyToast(`Copied referral code ${user.referralCode}! Share to earn ₹100 per friend.`);
    } catch {
      notifyToast(`Your referral code: ${user.referralCode}`);
    }
  };

  return (
    <div className="fixed inset-0 z-[1400] bg-[#0d263a]/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl">
        <div className="px-6 py-4 bg-elite-navy-gradient border-b-2 border-elite-red text-white flex items-center justify-between">
          <div className="font-extrabold flex items-center gap-2">
            <i className="fa-solid fa-wallet text-elite-gold" />
            <span>Elite Wallet &amp; Referral Rewards</span>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            className="w-8 h-8 rounded-full bg-[#0d263a] hover:bg-elite-navyLight flex items-center justify-center"
            aria-label="Close wallet"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Balance Card */}
          <div className="p-5 rounded-2xl bg-gradient-to-br from-elite-red to-red-800 text-white flex items-center justify-between">
            <div>
              <div className="text-xs uppercase tracking-wider text-red-100 font-bold">Available Balance</div>
              <div className="text-3xl font-black mt-1">₹{wallet.balance}</div>
              <div className="text-xs text-red-100 mt-1">Redeemable at checkout on all fresh cuts</div>
            </div>
            <div className="flex flex-col gap-1.5">
              {[250, 500].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => topUpWallet(amt)}
                  className="px-3 py-1.5 rounded-xl bg-white text-elite-red text-xs font-black hover:bg-red-50 transition"
                >
                  + Add ₹{amt}
                </button>
              ))}
            </div>
          </div>

          {/* Refer & Earn */}
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2">
            <div className="font-extrabold text-sm text-[#0d263a]">
              <i className="fa-solid fa-gift text-amber-600 mr-1.5" /> Refer &amp; Earn ₹100
            </div>
            <p className="text-xs text-stone-600">
              Share your code with Hyderabad friends. They get 20% off (up to ₹200) on their first order, and you earn ₹100 wallet credit!
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 px-3 py-2 rounded-xl bg-white border border-amber-300 font-black text-sm text-[#0d263a] tracking-wider">
                {user.referralCode}
              </code>
              <button
                type="button"
                onClick={copyReferral}
                className="px-4 py-2 rounded-xl bg-elite-navy text-white text-xs font-bold hover:bg-elite-navyLight"
              >
                Copy Code
              </button>
            </div>
          </div>

          {/* Ledger */}
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-stone-500 mb-2">
              Wallet Transactions
            </div>
            <div className="divide-y divide-stone-100 border border-stone-200 rounded-2xl overflow-hidden">
              {wallet.transactions.map((tx) => (
                <div key={tx.id} className="px-4 py-3 flex items-center justify-between text-xs bg-white">
                  <div>
                    <div className="font-bold text-[#0d263a]">{tx.title}</div>
                    <div className="text-stone-400">{tx.date}</div>
                  </div>
                  <span className={`font-black ${tx.amount >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {tx.amount >= 0 ? `+₹${tx.amount}` : `-₹${Math.abs(tx.amount)}`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
