'use client';
import React, { useEffect, useRef, useState } from 'react';
import { describeCoupon, describeZoneTerms } from '../data/storefrontData';
import { useStore } from '../context/StoreContext';
import { askAssistant } from '../utils/assistant';

const QUICK_PROMPTS = [
  'Best cut for Dum Biryani?',
  'Do you deliver to 500034?',
  'How does seafood pre-book work?',
  'Track my latest order',
  'Today offers & coupons',
];

export default function AiAssistantWidget() {
  const {
    catalog,
    orders,
    chatOpen,
    setChatOpen,
    openProductConfigurator,
    setActiveModal,
    setSelectedOrderId,
    selectZoneByPincode,
    coupons,
    user,
  } = useStore();

  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const endRef = useRef(null);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hello! I am the Elite Nonveg Kitchen & Order Assistant. Ask me about biryani cuts, Bengali fish cutting, seafood pre-booking slots, Hyderabad PIN codes, or order tracking.',
      suggestedIds: ['p1', 'p3'],
    },
  ]);

  useEffect(() => {
    if (chatOpen) endRef.current?.scrollIntoView({ block: 'nearest' });
  }, [chatOpen, messages, thinking]);

  const orderAction = (order) => ({
    label: `Open Live Tracker (${order.id})`,
    onClick: () => {
      setSelectedOrderId(order.id);
      setActiveModal('tracking');
    },
  });

  /** Ready-made answers, for when the AI is switched off or cannot be reached. */
  const replyForQuery = (raw) => {
    const q = raw.toLowerCase();
    const pincodeMatch = q.match(/\b(500\d{3})\b/);

    if (pincodeMatch) {
      const res = selectZoneByPincode(pincodeMatch[1]);
      return res.found
        ? {
            text: `Yes! We deliver to PIN ${pincodeMatch[1]} (${res.zone.name} — ${describeZoneTerms(res.zone)}). I have updated your active Hyderabad zone.`,
          }
        : {
            text: `PIN ${pincodeMatch[1]} is outside primary hubs—please check Extended Hyderabad delivery or enter your full address at checkout.`,
          };
    }

    if (q.includes('biryani')) {
      return {
        text: 'For Hyderabadi Dum Biryani, go with Mutton Biryani Cuts (bone-in shoulder pieces) or Country Fowl Curry Cut. Tap below to choose Biryani Cut style!',
        suggestedIds: ['p1', 'p17'],
      };
    }

    if (q.includes('seafood') || q.includes('fish') || q.includes('prawn') || q.includes('bengali')) {
      return {
        text: 'Seafood (Fish, Prawns & Crabs) orders are accepted daily before 10:00 PM and delivered tomorrow morning between 8:00 AM – 12:00 PM. If stock is available in backend it is accepted automatically; otherwise held for confirmation!',
        suggestedIds: ['p3', 'p4', 'p5'],
      };
    }

    if (q.includes('track') || q.includes('order')) {
      const latest = orders[0];
      return latest
        ? {
            text: `Your latest order ${latest.id} is currently "${latest.status}" (Cold chain: ${latest.coldChainTemp}, Delivery OTP: ${latest.deliveryOtp}).`,
            action: orderAction(latest),
          }
        : { text: 'You do not have any placed orders yet. Add fresh cuts to cart to get started!' };
    }

    if (q.includes('offer') || q.includes('coupon') || q.includes('new20')) {
      return {
        text:
          coupons.length > 0
            ? `Coupons you can use today: ${coupons.slice(0, 4).map((c) => `${c.code} (${describeCoupon(c)})`).join(', ')}.`
            : 'There are no coupons running right now.',
      };
    }

    return {
      text: 'We deliver fresh halal-certified chicken & mutton within 180 minutes in Hyderabad, and seafood ordered before 10:00 PM daily arrives tomorrow morning between 8:00 AM – 12:00 PM. Here are popular picks:',
      suggestedIds: ['p2', 'p11'],
    };
  };

  const handleSend = async (textToSend) => {
    const clean = (textToSend ?? input).trim();
    if (!clean || thinking) return;
    const history = messages.filter((m) => m.id !== 'welcome').map(({ role, text }) => ({ role, text }));
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: clean }]);
    if (!textToSend) setInput('');

    setThinking(true);
    const answer = await askAssistant({ message: clean, history: history.slice(-8), isLoggedIn: user.isLoggedIn });
    setThinking(false);
    const reply = answer
      ? {
          text: answer.reply,
          suggestedIds: answer.productIds,
          action: answer.showOrders && orders[0] ? orderAction(orders[0]) : undefined,
        }
      : replyForQuery(clean);
    setMessages((prev) => [...prev, { id: `a-${Date.now()}`, role: 'assistant', ...reply }]);
  };

  return (
    <div className="fixed bottom-[82px] right-3.5 md:bottom-6 md:right-5 z-[1250]">
      {chatOpen ? (
        <div className="w-[min(92vw,370px)] bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[520px]">
          <div className="px-4 py-3 bg-elite-navy-gradient border-b-2 border-elite-red text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-elite-red flex items-center justify-center text-xs">
                <i className="fa-solid fa-wand-magic-sparkles" />
              </span>
              <div>
                <div className="font-extrabold text-sm">Elite AI Kitchen Assistant</div>
                <div className="text-[10px] text-emerald-400">Online • Cut Advice &amp; Order Help</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              className="text-stone-400 hover:text-white px-2"
              aria-label="Minimize assistant"
            >
              <i className="fa-solid fa-xmark" />
            </button>
          </div>

          <div className="p-3.5 overflow-y-auto space-y-3 flex-1 bg-stone-50 text-xs">
            {messages.map((msg) => (
              <div key={msg.id} className={msg.role === 'user' ? 'text-right' : 'text-left'}>
                <div
                  className={`inline-block max-w-[88%] px-3.5 py-2.5 rounded-2xl leading-relaxed whitespace-pre-line break-words ${
                    msg.role === 'user'
                      ? 'bg-elite-red text-white rounded-br-none'
                      : 'bg-white border border-stone-200 text-stone-800 rounded-bl-none shadow-sm'
                  }`}
                >
                  {msg.text}
                </div>

                {msg.action && (
                  <div className="mt-1.5">
                    <button
                      type="button"
                      onClick={msg.action.onClick}
                      className="px-3 py-1.5 rounded-xl bg-elite-navy text-white font-bold text-[11px]"
                    >
                      {msg.action.label}
                    </button>
                  </div>
                )}

                {Array.isArray(msg.suggestedIds) && (
                  <div className="mt-2 flex flex-col gap-1.5">
                    {msg.suggestedIds
                      .map((id) => catalog.find((p) => p.id === id))
                      .filter(Boolean)
                      .map((prod) => (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() => openProductConfigurator(prod)}
                          className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-stone-200 hover:border-elite-red text-left"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <img src={prod.img} alt="" className="w-8 h-8 rounded-lg object-cover shrink-0" />
                            <div className="truncate font-bold text-[#0d263a]">{prod.name}</div>
                          </div>
                          <span className="font-extrabold text-elite-red shrink-0">₹{prod.price} →</span>
                        </button>
                      ))}
                  </div>
                )}
              </div>
            ))}
            {thinking && (
              <div role="status" className="text-stone-500 font-semibold">
                <i className="fa-solid fa-ellipsis fa-fade mr-1.5" aria-hidden="true" />
                Typing...
              </div>
            )}
            <div ref={endRef} />
          </div>

          <div className="px-3 py-2 bg-white border-t border-stone-100 flex gap-1.5 overflow-x-auto">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleSend(prompt)}
                disabled={thinking}
                className="px-2.5 py-1 rounded-full bg-stone-100 hover:bg-red-50 hover:text-elite-red text-[11px] font-semibold text-stone-700 whitespace-nowrap"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-2.5 bg-white border-t border-stone-200 flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={500}
              placeholder="Ask about cuts, PIN code, offers..."
              className="flex-1 px-3 py-2 rounded-xl border border-stone-200 text-xs"
            />
            <button
              type="submit"
              disabled={thinking}
              className="px-3.5 py-2 rounded-xl bg-elite-red text-white text-xs font-bold hover:bg-red-700"
              aria-label="Send message"
            >
              <i className="fa-solid fa-paper-plane" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setChatOpen(true)}
          aria-label="Open AI Cut & Order Assistant"
          title="AI Cut & Order Help"
          className="group relative w-12 h-12 rounded-full bg-[#0d263a] hover:bg-[#D32323] text-white shadow-[0_10px_28px_rgba(20,21,24,0.34)] border border-white/20 inline-flex items-center justify-center transition-all duration-300 hover:scale-105 active:scale-95"
        >
          <span
            className="pointer-events-none absolute inset-0 rounded-full bg-[#D32323]/45 animate-ping"
            style={{ animationDuration: '2.6s' }}
            aria-hidden="true"
          />
          <span className="relative z-10 inline-flex items-center justify-center">
            <i className="fa-solid fa-robot text-lg leading-none transition-transform duration-300 group-hover:rotate-6" />
          </span>
        </button>
      )}
    </div>
  );
}
