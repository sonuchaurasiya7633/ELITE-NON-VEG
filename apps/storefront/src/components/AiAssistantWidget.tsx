'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { Bot, Send, X } from 'lucide-react';
import { Button } from '@elite/ui';
import { api } from '../services/api';

interface ChatMsg {
  role: 'user' | 'assistant';
  text: string;
  products?: Array<{ _id: string; name: string; slug: string }>;
}

export const AiAssistantWidget: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      text: 'Hi! I am the Elite Nonveg Smart Assistant. Ask me about fresh chicken, mutton, Vanjaram fish pre-booking, cutting styles, or delivery slots.',
    },
  ]);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    setMessages((m) => [...m, { role: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);
    try {
      const res = await api.post<{ reply: string; products?: Array<{ _id: string; name: string; slug: string }> }>('/ai/assistant/customer', {
        message: trimmed,
      });
      setMessages((m) => [
        ...m,
        { role: 'assistant', text: res.data?.reply || 'How can I help you today?', products: res.data?.products },
      ]);
    } catch {
      setMessages((m) => [...m, { role: 'assistant', text: 'Sorry, I could not reach the assistant right now. Please try again.' }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed bottom-20 right-4 z-40 md:bottom-6 md:right-6">
      <AnimatePresence mode="wait">
        {open ? (
          <motion.div
            key="chat"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className="flex h-[440px] w-[340px] flex-col overflow-hidden rounded-2xl border border-[#E2E6EC] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between bg-[#0d263a] px-4 py-3 text-white">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-[#D32323]" />
                <div>
                  <div className="text-sm font-semibold">Elite Fresh Assistant</div>
                  <div className="text-[11px] text-slate-300">Smart Cuts · Pre-Booking · Delivery</div>
                </div>
              </div>
              <button onClick={() => setOpen(false)} className="rounded p-1 hover:bg-white/10 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto bg-[#F6F7F9] p-3 text-sm">
              {messages.map((m, idx) => (
                <div key={idx} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2 ${
                      m.role === 'user' ? 'bg-[#D32323] text-white' : 'border border-[#E2E6EC] bg-white text-[#0d263a]'
                    }`}
                  >
                    {m.text}
                  </div>
                  {m.products && m.products.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {m.products.map((p) => (
                        <Link
                          key={p._id}
                          href={`/product/${p.slug}`}
                          onClick={() => setOpen(false)}
                          className="rounded-lg border border-[#D32323]/30 bg-[#FFF1F1] px-2.5 py-1 text-xs font-medium text-[#A91818] hover:bg-[#D32323] hover:text-white"
                        >
                          {p.name} →
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={sendMessage} className="flex items-center gap-2 border-t border-[#E2E6EC] bg-white p-2.5">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about cuts, fish, delivery..."
                className="flex-1 rounded-lg border border-[#E2E6EC] px-3 py-1.5 text-sm focus:border-[#D32323] focus:outline-none"
              />
              <Button size="sm" type="submit" loading={loading}>
                <Send className="h-3.5 w-3.5" />
              </Button>
            </form>
          </motion.div>
        ) : (
          <motion.button
            key="btn"
            whileTap={{ scale: 0.95 }}
            onClick={() => setOpen(true)}
            className="flex items-center gap-2 rounded-full bg-[#0d263a] px-4 py-3 text-sm font-medium text-white shadow-lg hover:bg-[#D32323] transition-colors cursor-pointer"
          >
            <Bot className="h-4 w-4" /> Ask Fresh AI
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
};
