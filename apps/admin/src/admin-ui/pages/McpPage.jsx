'use client';
import React, { useState } from 'react';
import { Cpu, GitBranch, Lock, Play, Plug, ShieldCheck } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';

export default function McpPage() {
  const { notify } = useAdmin();
  const [tools, setTools] = useState([
    { name: 'catalog.read_skus', scope: 'Read-Only', status: 'Active' },
    { name: 'crm.search_customers', scope: 'Read-Only (Masked PII)', status: 'Active' },
    { name: 'orders.get_status', scope: 'Read-Only', status: 'Active' },
    { name: 'seo.propose_schema_diff', scope: 'Staged Write (Git PR)', status: 'Active' },
    { name: 'campaigns.draft_whatsapp', scope: 'Staged Write (Approval)', status: 'Active' },
    { name: 'shell.exec / db.raw_write', scope: 'Blocked by Policy', status: 'Denied' },
  ]);
  const [connectors, setConnectors] = useState([
    { id: 'crm', name: 'Elite CRM MCP Server', url: 'https://mcp.elitenonveg.com/crm', connected: true },
    { id: 'orders', name: 'Orders & Delivery MCP', url: 'https://mcp.elitenonveg.com/orders', connected: true },
    { id: 'whatsapp', name: 'WhatsApp & Social MCP', url: 'https://mcp.elitenonveg.com/social', connected: true },
  ]);
  const [testTool, setTestTool] = useState('catalog.read_skus');
  const [testOutput, setTestOutput] = useState('');
  const [aiProviders, setAiProviders] = useState([
    { id: 'gpt', name: 'OpenAI (ChatGPT / GPT)', model: 'gpt-4o', apiKey: '', connected: false },
    { id: 'gemini', name: 'Google Gemini', model: 'gemini-2.5-pro', apiKey: '', connected: true },
    { id: 'claude', name: 'Anthropic Claude', model: 'claude-3-7-sonnet', apiKey: '', connected: false },
    { id: 'custom', name: 'Custom AI / Dev Tool (MCP)', model: 'custom-endpoint', apiKey: '', connected: false },
  ]);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-bold text-[#0F2B40]">
          <Cpu className="h-4 w-4 text-red-600" />
          <span>MCP Gateway & Safe Production-Change Workflow</span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-3 font-mono text-[11px] text-slate-700">
          <span>Request Change</span> → <span>AI Proposed Diff</span> → <span>Validate & Automated Tests</span> →{' '}
          <span>Staging Preview</span> → <span className="font-bold text-red-600">Owner Approval</span> → <span>Deploy</span> →{' '}
          <span>Audit & Rollback</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F2B40]">
            <Lock className="h-4 w-4 text-slate-700" />
            <span>Scoped MCP Tool Permissions</span>
          </div>
          <div className="mt-3 space-y-2 text-xs">
            {tools.map((t) => (
              <div key={t.name} className="flex items-center justify-between rounded-lg border border-slate-100 p-3">
                <div>
                  <div className="font-mono font-bold text-[#0F2B40]">{t.name}</div>
                  <div className="text-[11px] text-slate-500">{t.scope}</div>
                </div>
                <button
                  type="button"
                  disabled={t.status === 'Denied'}
                  onClick={() => {
                    setTools((prev) =>
                      prev.map((x) =>
                        x.name === t.name ? { ...x, status: x.status === 'Active' ? 'Paused' : 'Active' } : x
                      )
                    );
                    notify(`Updated ${t.name} permission`);
                  }}
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                    t.status === 'Active'
                      ? 'bg-emerald-100 text-emerald-800'
                      : t.status === 'Paused'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-rose-100 text-rose-800 cursor-not-allowed'
                  }`}
                >
                  {t.status}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F2B40]">
            <GitBranch className="h-4 w-4 text-indigo-600" />
            <span>Staged Website Page Editor (Versioned)</span>
          </div>
          <p className="text-xs text-slate-600">
            Edit hero banners, text, CTAs, and section order in staging preview before owner publish.
          </p>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1.5">
            <div className="font-semibold text-[#0F2B40]">Pending Staging Branch: feat/sunday-seafood-banner</div>
            <div className="text-slate-500">Checks: Build Passed • Responsive Preview Verified • No PII Sent</div>
          </div>
          <button
            onClick={() => notify('Staged preview opened for Owner review')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2B40] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <ShieldCheck className="h-4 w-4" /> Preview & Request Owner Publish
          </button>
        </div>
      </div>

      {/* MCP Connectors & Live Tool Tester */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 text-xs">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F2B40]">
            <Plug className="h-4 w-4 text-red-600" /> Active MCP Server Connectors
          </div>
          <div className="space-y-2">
            {connectors.map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded-lg border border-slate-100 p-3">
                <div>
                  <div className="font-bold text-[#0F2B40]">{c.name}</div>
                  <div className="font-mono text-[11px] text-slate-500">{c.url}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setConnectors((prev) => prev.map((x) => (x.id === c.id ? { ...x, connected: !x.connected } : x)));
                    notify(`${c.name} ${c.connected ? 'disconnected' : 'connected'}`);
                  }}
                  className={`rounded-lg px-3 py-1 font-semibold ${
                    c.connected ? 'bg-emerald-100 text-emerald-800' : 'bg-[#0F2B40] text-white'
                  }`}
                >
                  {c.connected ? 'Connected' : 'Connect'}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F2B40]">
            <Play className="h-4 w-4 text-red-600" /> Test MCP Tool
          </div>
          <div className="flex gap-2">
            <select
              value={testTool}
              onChange={(e) => setTestTool(e.target.value)}
              className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono"
            >
              {tools.filter((t) => t.status === 'Active').map((t) => (
                <option key={t.name} value={t.name}>{t.name}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                setTestOutput(
                  JSON.stringify(
                    { tool: testTool, status: 'ok', timestamp: new Date().toISOString(), sampleCount: 6 },
                    null,
                    2
                  )
                );
                notify(`Executed MCP tool ${testTool}`);
              }}
              className="rounded-lg bg-red-600 px-3.5 py-1.5 font-semibold text-white hover:bg-red-700"
            >
              Run Test
            </button>
          </div>
          {testOutput && (
            <pre className="rounded-lg bg-[#0F2B40] p-3 font-mono text-[11px] text-emerald-300 overflow-x-auto">
              {testOutput}
            </pre>
          )}
        </div>
      </div>

      {/* AI Provider Connectors (ChatGPT, Gemini, Claude, Custom) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F2B40]">
            <Cpu className="h-4 w-4 text-purple-600" /> AI Model & Development Connectors (GPT, Gemini, Claude, Custom)
          </div>
          <span className="text-[11px] text-slate-500">Connect any AI tool for development & automation</span>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {aiProviders.map((p) => (
            <div key={p.id} className="rounded-lg border border-slate-200 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0F2B40]">{p.name}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    p.connected ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {p.connected ? 'Connected' : 'Not Connected'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={p.model}
                  onChange={(e) =>
                    setAiProviders((prev) => prev.map((x) => (x.id === p.id ? { ...x, model: e.target.value } : x)))
                  }
                  placeholder="Model ID"
                  className="rounded-lg border border-slate-200 px-2.5 py-1 font-mono text-[11px]"
                />
                <input
                  type="password"
                  value={p.apiKey}
                  onChange={(e) =>
                    setAiProviders((prev) => prev.map((x) => (x.id === p.id ? { ...x, apiKey: e.target.value } : x)))
                  }
                  placeholder="API Key (sk-...)"
                  className="rounded-lg border border-slate-200 px-2.5 py-1 font-mono text-[11px]"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setAiProviders((prev) => prev.map((x) => (x.id === p.id ? { ...x, connected: !x.connected } : x)));
                    notify(`${p.name} ${p.connected ? 'disconnected' : 'connected'} (${p.model})`);
                  }}
                  className={`rounded-lg px-3 py-1 text-[11px] font-semibold ${
                    p.connected ? 'border border-slate-200 text-slate-700 hover:bg-slate-50' : 'bg-red-600 text-white hover:bg-red-700'
                  }`}
                >
                  {p.connected ? 'Disconnect' : 'Connect'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
