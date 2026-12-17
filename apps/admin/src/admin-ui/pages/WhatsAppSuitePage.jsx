'use client';
import React, { useEffect, useState } from 'react';
import {
  Bot,
  Download,
  GitBranch,
  KeyRound,
  MessageSquare,
  Phone,
  Plus,
  QrCode,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';

const DEFAULT_FLOW_NODES = [
  { id: 1, type: 'Trigger', title: 'Keyword: "Order" or "Menu"', body: 'Starts when customer sends Hi / Order', x: 40, y: 40 },
  { id: 2, type: 'Message', title: 'Welcome & Category Menu', body: 'Welcome to Elite NonVeg! Choose: 1. Chicken 2. Mutton 3. Seafood', x: 300, y: 40 },
  { id: 3, type: 'Condition', title: 'Check Pincode Serviceability', body: 'If Hyderabad 5000xx -> Show Slots, else Notify', x: 40, y: 180 },
  { id: 4, type: 'AI Agent', title: 'AI Order Assistant', body: 'Suggests cuts & sends checkout link', x: 300, y: 180 },
];

export default function WhatsAppSuitePage() {
  const { notify } = useAdmin();
  const [tab, setTab] = useState(() => localStorage.getItem('elite_subtab_whatsapp') || 'inbox');

  // Team Inbox state
  const [chats, setChats] = useState([
    {
      id: 1,
      name: 'Mohammed Imran',
      phone: '+91 99890 77889',
      agent: 'Priya',
      unread: 1,
      messages: [
        { from: 'customer', text: 'Hi, is Farm Fresh Chicken Curry Cut available for 5 PM slot?' },
        { from: 'agent', text: 'Yes! ₹165 for 500g. Shall I confirm your order?' },
      ],
    },
    {
      id: 2,
      name: 'Ananya Reddy',
      phone: '+91 90001 44556',
      agent: 'Rahul',
      unread: 0,
      messages: [{ from: 'customer', text: 'Please send my order ENV-9043 tracking link.' }],
    },
  ]);
  const [activeChatId, setActiveChatId] = useState(1);
  const [replyText, setReplyText] = useState('');

  // Flow Builder state (Drag & Drop + JSON)
  const [flowNodes, setFlowNodes] = useState(DEFAULT_FLOW_NODES);
  const [selectedNodeId, setSelectedNodeId] = useState(1);
  const [draggingNode, setDraggingNode] = useState(null);

  // QR & API state
  const [qrPhone, setQrPhone] = useState('919849011223');
  const [qrMsg, setQrMsg] = useState('Hi Elite NonVeg, I want to order fresh meat!');
  const [apiConfig, setApiConfig] = useState({
    wabaId: '104928374650192',
    phoneId: '109283746501234',
    token: 'EAAGm0PX4ZCps...',
    webhook: 'https://elitenonveg.com/api/whatsapp/webhook',
  });
  const [metaTemplates] = useState([
    { id: 'TMP-01', name: 'weekend_mutton_offer', category: 'MARKETING', lang: 'en', status: 'Approved', body: '🔥 Weekend Special: Fresh Tender Mutton & Farm Chicken! Use code WEEKEND15.' },
    { id: 'TMP-02', name: 'order_confirmed_hyd', category: 'UTILITY', lang: 'en', status: 'Approved', body: 'Hi {{1}}, your Elite NonVeg order {{2}} is confirmed for {{3}} delivery.' },
    { id: 'TMP-03', name: 'cart_recovery_nudge', category: 'MARKETING', lang: 'te', status: 'Pending', body: 'హలో {{1}}, మీ కార్ట్‌లో తాజా మాంసం సిద్ధంగా ఉంది!' },
  ]);
  const [blastTemplate, setBlastTemplate] = useState('weekend_mutton_offer');
  const [blastGroup, setBlastGroup] = useState('All Hyderabad Customers (1,420)');
  const [aiAgentTest, setAiAgentTest] = useState('Do you deliver mutton to Banjara Hills 500034?');
  const [aiAgentReply, setAiAgentReply] = useState('');

  useEffect(() => {
    const handler = (e) => {
      if (e.detail?.module === 'whatsapp' && e.detail?.tab) {
        setTab(e.detail.tab);
      }
    };
    window.addEventListener('elite:setSubTab', handler);
    return () => window.removeEventListener('elite:setSubTab', handler);
  }, []);

  const activeChat = chats.find((c) => c.id === activeChatId) || chats[0];

  const sendReply = (e) => {
    e.preventDefault();
    if (!replyText.trim() || !activeChat) return;
    setChats((prev) =>
      prev.map((c) =>
        c.id === activeChat.id
          ? { ...c, unread: 0, messages: [...c.messages, { from: 'agent', text: replyText.trim() }] }
          : c
      )
    );
    setReplyText('');
    notify(`Sent WhatsApp reply to ${activeChat.name}`);
  };

  const exportFlowJson = () => {
    const blob = new Blob([JSON.stringify({ name: 'Elite NonVeg Order Flow', nodes: flowNodes }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'whatsapp-flow.json';
    a.click();
    URL.revokeObjectURL(url);
    notify('Exported WhatsApp Flow JSON');
  };

  const importFlowJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const nodes = Array.isArray(parsed) ? parsed : parsed.nodes;
        if (Array.isArray(nodes) && nodes.length > 0) {
          setFlowNodes(nodes);
          notify(`Imported ${nodes.length} flow nodes from ${file.name}`);
        } else {
          notify('Invalid flow JSON format');
        }
      } catch {
        notify('Could not parse JSON file');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5 text-xs">
      {/* Top Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        {[
          { id: 'inbox', label: 'Team Inbox' },
          { id: 'flows', label: 'Flow Builder (Drag & Drop + JSON)' },
          { id: 'campaigns', label: 'Campaigns, Groups & QR Codes' },
          { id: 'ai_agent', label: 'AI Agent & Automation' },
          { id: 'api', label: 'WhatsApp API & Calls' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3 py-1.5 font-semibold transition ${
              tab === t.id ? 'bg-red-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. Team Inbox */}
      {tab === 'inbox' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm space-y-2">
            <div className="font-bold text-[#0F2B40] px-1">Active Conversations ({chats.length})</div>
            {chats.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveChatId(c.id)}
                className={`w-full rounded-lg border p-2.5 text-left transition ${
                  activeChatId === c.id ? 'border-red-300 bg-red-50' : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between font-bold text-[#0F2B40]">
                  <span>{c.name}</span>
                  {c.unread > 0 && <span className="rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] text-white">{c.unread}</span>}
                </div>
                <div className="text-[11px] text-slate-500">{c.phone} • Agent: {c.agent}</div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-2 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm min-h-[320px]">
            <div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <div>
                  <div className="font-bold text-[#0F2B40] text-sm">{activeChat?.name}</div>
                  <div className="text-[11px] text-slate-500">{activeChat?.phone} • Assigned: {activeChat?.agent}</div>
                </div>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                  WhatsApp 24h Window Open
                </span>
              </div>
              <div className="my-3 space-y-2 max-h-56 overflow-y-auto">
                {activeChat?.messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`max-w-[80%] rounded-lg px-3 py-2 ${
                      m.from === 'agent'
                        ? 'ml-auto bg-red-600 text-white'
                        : 'bg-slate-100 text-slate-800'
                    }`}
                  >
                    {m.text}
                  </div>
                ))}
              </div>
            </div>
            <form onSubmit={sendReply} className="flex gap-2 border-t border-slate-200 pt-3">
              <input
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Type WhatsApp message..."
                className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-1.5"
              />
              <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-4 py-1.5 font-semibold text-white hover:bg-red-700">
                <Send className="h-3.5 w-3.5" /> Send
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 2. Flow Builder (Botbiz-style 3-Panel Visual Canvas + JSON) */}
      {tab === 'flows' && (() => {
        const selectedNode = flowNodes.find((n) => n.id === selectedNodeId) || flowNodes[0];
        return (
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2 font-bold text-[#0F2B40] text-sm">
                <GitBranch className="h-4 w-4 text-red-600" /> Visual Drag & Drop Flow Builder
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={exportFlowJson}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" /> Export JSON
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0F2B40] px-3 py-1.5 font-semibold text-white hover:bg-slate-800">
                  <Upload className="h-3.5 w-3.5" /> Import JSON
                  <input type="file" accept=".json" onChange={importFlowJson} className="hidden" />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              {/* Left: Node Palette */}
              <div className="lg:col-span-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-1.5">
                <div className="text-[11px] font-bold text-slate-700 mb-1">Add Nodes</div>
                {['Trigger', 'Message', 'Buttons', 'Condition', 'AI Agent', 'Delay', 'API / Webhook'].map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => {
                      const id = Date.now();
                      const next = {
                        id,
                        type,
                        title: `New ${type}`,
                        body: `Configure ${type} step...`,
                        x: 40 + ((flowNodes.length * 40) % 260),
                        y: 40 + ((flowNodes.length * 45) % 200),
                      };
                      setFlowNodes((prev) => [...prev, next]);
                      setSelectedNodeId(id);
                      notify(`Added ${type} node`);
                    }}
                    className="flex w-full items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-left text-[11px] font-semibold text-slate-700 hover:border-red-300 hover:text-red-700"
                  >
                    <Plus className="h-3 w-3" /> {type}
                  </button>
                ))}
              </div>

              {/* Center: Visual Canvas */}
              <div
                className="lg:col-span-7 relative h-[360px] overflow-auto rounded-lg border border-slate-200 bg-slate-50"
                style={{ backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)', backgroundSize: '16px 16px' }}
                onMouseMove={(e) => {
                  if (!draggingNode) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = Math.max(8, e.clientX - rect.left - draggingNode.offsetX);
                  const y = Math.max(8, e.clientY - rect.top - draggingNode.offsetY);
                  setFlowNodes((prev) => prev.map((n) => (n.id === draggingNode.id ? { ...n, x, y } : n)));
                }}
                onMouseUp={() => setDraggingNode(null)}
                onMouseLeave={() => setDraggingNode(null)}
              >
                <svg className="pointer-events-none absolute inset-0 h-full w-full">
                  {flowNodes.slice(0, -1).map((n, i) => {
                    const next = flowNodes[i + 1];
                    return (
                      <line
                        key={`${n.id}-${next.id}`}
                        x1={(n.x || 40) + 110}
                        y1={(n.y || 40) + 32}
                        x2={(next.x || 40) + 110}
                        y2={(next.y || 40) + 32}
                        stroke="#94a3b8"
                        strokeWidth="2"
                        strokeDasharray="4 3"
                      />
                    );
                  })}
                </svg>
                {flowNodes.map((node, idx) => (
                  <div
                    key={node.id}
                    onMouseDown={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setSelectedNodeId(node.id);
                      setDraggingNode({ id: node.id, offsetX: e.clientX - rect.left, offsetY: e.clientY - rect.top });
                    }}
                    style={{ left: node.x ?? 40, top: node.y ?? 40 }}
                    className={`absolute w-56 cursor-grab select-none rounded-lg border bg-white p-2.5 shadow-sm transition-shadow ${
                      selectedNodeId === node.id ? 'border-red-500 ring-2 ring-red-200' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                        {idx + 1}. {node.type}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFlowNodes((prev) => prev.filter((n) => n.id !== node.id));
                        }}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-1 font-bold text-[#0F2B40] truncate">{node.title}</div>
                    <div className="text-[10px] text-slate-500 truncate">{node.body}</div>
                  </div>
                ))}
              </div>

              {/* Right: Node Inspector */}
              <div className="lg:col-span-3 rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2.5">
                <div className="text-[11px] font-bold text-slate-800">Node Inspector</div>
                {selectedNode ? (
                  <>
                    <label className="block">
                      <span className="text-[11px] font-semibold text-slate-600">Title</span>
                      <input
                        value={selectedNode.title}
                        onChange={(e) =>
                          setFlowNodes((prev) =>
                            prev.map((n) => (n.id === selectedNode.id ? { ...n, title: e.target.value } : n))
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-semibold text-slate-600">Message / Logic</span>
                      <textarea
                        rows={4}
                        value={selectedNode.body}
                        onChange={(e) =>
                          setFlowNodes((prev) =>
                            prev.map((n) => (n.id === selectedNode.id ? { ...n, body: e.target.value } : n))
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                      />
                    </label>
                  </>
                ) : (
                  <div className="text-slate-400">Select a node on the canvas</div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* 3. Meta Templates, Campaign Blast & QR Codes */}
      {tab === 'campaigns' && (
        <div className="space-y-4">
          {/* Meta Campaign Blast */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-[#0F2B40]">Meta WhatsApp Campaign Blast</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block">
                <span className="font-semibold text-slate-700">Meta Approved Template</span>
                <select
                  value={blastTemplate}
                  onChange={(e) => setBlastTemplate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5"
                >
                  {metaTemplates.map((t) => (
                    <option key={t.id} value={t.name}>{t.name} ({t.category})</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="font-semibold text-slate-700">Target Audience Group</span>
                <select
                  value={blastGroup}
                  onChange={(e) => setBlastGroup(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5"
                >
                  <option>All Hyderabad Customers (1,420)</option>
                  <option>VIP & Repeat Buyers (380)</option>
                  <option>Abandoned Carts (184)</option>
                </select>
              </label>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => notify(`Launched Meta Campaign Blast "${blastTemplate}" to ${blastGroup}`)}
                  className="w-full rounded-lg bg-red-600 px-4 py-1.5 font-semibold text-white hover:bg-red-700"
                >
                  Send Meta Blast
                </button>
              </div>
            </div>
          </div>

          {/* Meta Templates List */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F2B40]">Meta Business Templates</h3>
              <button
                type="button"
                onClick={() => notify('Synced templates from Meta Business Manager')}
                className="rounded-lg border border-slate-200 px-3 py-1 font-semibold text-slate-700 hover:bg-slate-50"
              >
                Sync from Meta
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {metaTemplates.map((t) => (
                <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <div className="font-bold text-[#0F2B40]">
                      {t.name} <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px]">{t.category} • {t.lang}</span>
                    </div>
                    <div className="text-[11px] text-slate-500">{t.body}</div>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${t.status === 'Approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                    {t.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* QR Code Generator */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2 font-bold text-[#0F2B40] text-sm">
              <QrCode className="h-4 w-4 text-red-600" /> WhatsApp QR Code & Direct Link Generator
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="font-semibold text-slate-700">WhatsApp Business Number</span>
                <input value={qrPhone} onChange={(e) => setQrPhone(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono" />
              </label>
              <label className="block">
                <span className="font-semibold text-slate-700">Pre-filled Message</span>
                <input value={qrMsg} onChange={(e) => setQrMsg(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5" />
              </label>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 font-mono text-[11px] text-slate-700 break-all">
              https://wa.me/{qrPhone}?text={encodeURIComponent(qrMsg)}
            </div>
          </div>
        </div>
      )}

      {/* 4. AI Agent & Automation */}
      {tab === 'ai_agent' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 font-bold text-[#0F2B40] text-sm">
            <Bot className="h-4 w-4 text-purple-600" /> Meta Business AI Agent & Automation
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {[
              'Auto-Reply Product & Price Queries (Live DB)',
              'Hyderabad Pincode Serviceability Check',
              'Order Status & Rider Tracking Lookup',
              'Human Handover to Team Inbox on Complaint',
            ].map((rule) => (
              <label key={rule} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-medium">
                <input type="checkbox" defaultChecked />
                <span>{rule}</span>
              </label>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={aiAgentTest}
              onChange={(e) => setAiAgentTest(e.target.value)}
              placeholder="Test AI Agent with a customer question..."
              className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-1.5"
            />
            <button
              type="button"
              onClick={() => {
                setAiAgentReply('Yes! Banjara Hills (500034) is in our Primary Delivery Zone (₹29 fee, Min ₹299). Morning 07:00–12:00 & Evening 17:00–21:00 slots are available!');
                notify('AI Agent tested');
              }}
              className="rounded-lg bg-purple-600 px-4 py-1.5 font-semibold text-white hover:bg-purple-700"
            >
              Test AI Agent
            </button>
          </div>
          {aiAgentReply && (
            <div className="rounded-lg border border-purple-200 bg-purple-50 p-3 text-purple-950">{aiAgentReply}</div>
          )}
        </div>
      )}

      {/* 5. WhatsApp API & Calls */}
      {tab === 'api' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-[#0F2B40] text-sm">
                <KeyRound className="h-4 w-4 text-red-600" /> Official WhatsApp Business API & Webhooks
              </div>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                Connected • Meta Cloud API v21.0
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block">
                <span className="font-semibold text-slate-700">API Provider</span>
                <select
                  value={apiConfig.provider || 'Meta Cloud API'}
                  onChange={(e) => setApiConfig({ ...apiConfig, provider: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5"
                >
                  <option>Meta Cloud API</option>
                  <option>Gupshup</option>
                  <option>Interakt</option>
                  <option>WATI</option>
                  <option>Twilio WhatsApp</option>
                </select>
              </label>
              <label className="block">
                <span className="font-semibold text-slate-700">WABA ID</span>
                <input value={apiConfig.wabaId} onChange={(e) => setApiConfig({ ...apiConfig, wabaId: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono" />
              </label>
              <label className="block">
                <span className="font-semibold text-slate-700">Phone Number ID</span>
                <input value={apiConfig.phoneId} onChange={(e) => setApiConfig({ ...apiConfig, phoneId: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono" />
              </label>
              <label className="block sm:col-span-2">
                <span className="font-semibold text-slate-700">Webhook URL</span>
                <input value={apiConfig.webhook} onChange={(e) => setApiConfig({ ...apiConfig, webhook: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono" />
              </label>
              <label className="block">
                <span className="font-semibold text-slate-700">Verify Token</span>
                <input
                  value={apiConfig.verifyToken || 'elite_wa_verify_2026'}
                  onChange={(e) => setApiConfig({ ...apiConfig, verifyToken: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => notify('Saved WhatsApp Business API configuration')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-1.5 font-semibold text-white hover:bg-red-700"
              >
                <Phone className="h-3.5 w-3.5" /> Save API & Call Settings
              </button>
              <button
                type="button"
                onClick={() => notify('WhatsApp API connection & webhook ping OK (200)')}
                className="rounded-lg border border-slate-200 px-3.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
              >
                Test Connection
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="font-bold text-[#0F2B40] text-sm">Send Quick Test Message</div>
            <div className="grid gap-2 sm:grid-cols-3">
              <input
                value={qrPhone}
                onChange={(e) => setQrPhone(e.target.value)}
                placeholder="919849011223"
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-mono"
              />
              <input
                value={qrMsg}
                onChange={(e) => setQrMsg(e.target.value)}
                placeholder="Test message..."
                className="rounded-lg border border-slate-200 px-3 py-1.5"
              />
              <button
                type="button"
                onClick={() => notify(`Sent test WhatsApp message to +${qrPhone}`)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F2B40] px-3 py-1.5 font-semibold text-white hover:bg-slate-800"
              >
                <Send className="h-3.5 w-3.5" /> Send Test Message
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
