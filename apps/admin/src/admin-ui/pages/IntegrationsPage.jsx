'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  MapPin,
  Pencil,
  Plug,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import GoogleMapCanvas from '../components/GoogleMapCanvas';

const TABS = [
  { id: 'vault', label: 'Credentials Vault', icon: KeyRound },
  { id: 'env', label: '.env Manager (All Keys)', icon: Terminal },
  { id: 'maps', label: 'Google Maps & Hub', icon: MapPin },
  { id: 'settings', label: 'System Settings & Env', icon: Sliders },
];

const SETTING_PRESETS = [
  { key: 'GOOGLE_BUSINESS_PROFILE_URL', category: 'LOCAL_SEO', placeholder: 'https://business.google.com/...' },
  { key: 'SEAFOOD_CUTOFF_HOUR_IST', category: 'OPERATIONS', placeholder: '22' },
  { key: 'FREE_DELIVERY_THRESHOLD_INR', category: 'DELIVERY', placeholder: '499' },
  { key: 'COD_MAX_ORDER_INR', category: 'PAYMENTS', placeholder: '5000' },
  { key: 'SUPPORT_PHONE', category: 'STORE', placeholder: '+91 947 004 0004' },
  { key: 'SUPPORT_EMAIL', category: 'STORE', placeholder: 'care@elitenonveg.com' },
  { key: 'MAINTENANCE_MODE', category: 'SYSTEM', placeholder: 'false' },
];

export default function IntegrationsPage() {
  const {
    roleObj,
    can,
    notify,
    fetchVaultOverview,
    revealVaultProvider,
    saveVaultProvider,
    deleteVaultProvider,
    testVaultProvider,
    saveCustomVaultCredential,
    revealCustomVaultCredential,
    deleteCustomVaultCredential,
    fetchSystemSettings,
    saveSystemSetting,
    deleteSystemSetting,
    fetchPublicMapConfig,
    fetchEnvVariables,
    revealEnvVariable,
    saveEnvVariable,
    deleteEnvVariable,
  } = useAdmin();

  const isOwner = roleObj?.id === 'owner';
  const canEdit = can('integrations', 'edit') || can('integrations', 'create') || isOwner;

  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('elite_subtab_integrations');
      if (['vault', 'env', 'maps', 'settings'].includes(saved || '')) return saved;
    }
    return 'vault';
  });

  useEffect(() => {
    const handler = (e) => {
      if (e.detail?.module === 'integrations' && ['vault', 'env', 'maps', 'settings'].includes(e.detail?.tab)) {
        setActiveTab(e.detail.tab);
      }
    };
    window.addEventListener('elite:setSubTab', handler);
    return () => window.removeEventListener('elite:setSubTab', handler);
  }, []);

  const switchTab = (tab) => {
    setActiveTab(tab);
    try {
      window.localStorage.setItem('elite_subtab_integrations', tab);
      window.dispatchEvent(new CustomEvent('elite:setSubTab', { detail: { module: 'integrations', tab } }));
    } catch {
      // ignore
    }
  };

  const [vault, setVault] = useState({ providers: [], customCredentials: [] });
  const [sysSettings, setSysSettings] = useState([]);
  const [mapConfig, setMapConfig] = useState(null);
  const [loading, setLoading] = useState(false);
  const [testingProvider, setTestingProvider] = useState(null);
  const [catFilter, setCatFilter] = useState('All');

  // Edit / Replace Provider Modal
  const [editTarget, setEditTarget] = useState(null);
  const [editFields, setEditFields] = useState({});
  const [editMode, setEditMode] = useState('LIVE');
  const [editEnabled, setEditEnabled] = useState(true);
  const [revealedKeys, setRevealedKeys] = useState({});
  const [saving, setSaving] = useState(false);

  // Add / Edit Custom Credential Modal
  const [customModal, setCustomModal] = useState(null); // null or { id?, envKey, displayName, category, secret, value, description }

  // Google Maps Tab Draft
  const [mapsDraft, setMapsDraft] = useState({
    apiKey: '',
    mapId: '',
    storeHubName: 'Elite Nonveg Central Hub — Banjara Hills',
    storeHubAddress: 'Road No. 12, Banjara Hills, Hyderabad 500034',
    storeHubLat: 17.4126,
    storeHubLng: 78.4398,
  });
  const [showMapsKey, setShowMapsKey] = useState(false);

  // Add/Edit System Setting Draft
  const [settingModal, setSettingModal] = useState(null); // null or { key, category, value }

  // Direct .env Variables Manager state
  const [envData, setEnvData] = useState({ filePath: '.env', items: [] });
  const [envSearch, setEnvSearch] = useState('');
  const [envCat, setEnvCat] = useState('All');
  const [envRevealed, setEnvRevealed] = useState({});
  const [envModal, setEnvModal] = useState(null); // { key, value, isNew }

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [v, s, m, ev] = await Promise.all([
        fetchVaultOverview().catch(() => ({ providers: [], customCredentials: [] })),
        fetchSystemSettings().catch(() => []),
        fetchPublicMapConfig().catch(() => null),
        fetchEnvVariables().catch(() => ({ filePath: '.env', items: [] })),
      ]);
      setVault(v);
      setSysSettings(s);
      setMapConfig(m);
      setEnvData(ev);

      const gmapsProv = (v?.providers || []).find((p) => p.provider === 'GOOGLE_MAPS');
      if (gmapsProv) {
        const mapByKey = Object.fromEntries((gmapsProv.fields || []).map((f) => [f.key, f.previewValue || '']));
        setMapsDraft({
          apiKey: mapByKey.apiKey || '',
          mapId: mapByKey.mapId || '',
          storeHubName: mapByKey.storeHubName || m?.storeHub?.name || 'Elite Nonveg Central Hub',
          storeHubAddress: mapByKey.storeHubAddress || m?.storeHub?.address || 'Hyderabad',
          storeHubLat: Number(mapByKey.storeHubLat || m?.storeHub?.lat || 17.4126),
          storeHubLng: Number(mapByKey.storeHubLng || m?.storeHub?.lng || 78.4398),
        });
      }
    } finally {
      setLoading(false);
    }
  }, [fetchVaultOverview, fetchSystemSettings, fetchPublicMapConfig, fetchEnvVariables]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const envCategories = useMemo(() => {
    const s = new Set(['All']);
    (envData.items || []).forEach((it) => s.add(it.category || 'General'));
    return Array.from(s);
  }, [envData.items]);

  const filteredEnvItems = useMemo(() => {
    const q = envSearch.trim().toLowerCase();
    return (envData.items || []).filter((it) => {
      if (envCat !== 'All' && it.category !== envCat) return false;
      if (!q) return true;
      return (
        String(it.key || '').toLowerCase().includes(q) ||
        String(it.category || '').toLowerCase().includes(q) ||
        String(it.previewValue || '').toLowerCase().includes(q)
      );
    });
  }, [envData.items, envSearch, envCat]);

  const categories = useMemo(() => {
    const set = new Set(['All']);
    (vault.providers || []).forEach((p) => set.add(p.category));
    return Array.from(set);
  }, [vault.providers]);

  const filteredProviders = useMemo(() => {
    if (catFilter === 'All') return vault.providers || [];
    return (vault.providers || []).filter((p) => p.category === catFilter);
  }, [vault.providers, catFilter]);

  const openEditProvider = (prov) => {
    const init = {};
    (prov.fields || []).forEach((f) => {
      init[f.key] = f.previewValue || '';
    });
    setEditTarget(prov);
    setEditFields(init);
    setEditMode(prov.mode || 'LIVE');
    setEditEnabled(prov.isEnabled !== false);
    setRevealedKeys({});
  };

  const handleRevealProvider = async () => {
    if (!editTarget) return;
    try {
      const revealed = await revealVaultProvider(editTarget.provider);
      setEditFields(revealed);
      const nextRev = {};
      Object.keys(revealed).forEach((k) => {
        nextRev[k] = true;
      });
      setRevealedKeys(nextRev);
      notify(`Revealed ${editTarget.displayName} secrets (logged to Audit)`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to reveal secrets', 'error');
    }
  };

  const handleSaveProvider = async (e) => {
    e.preventDefault();
    if (!editTarget) return;
    setSaving(true);
    try {
      await saveVaultProvider(editTarget.provider, {
        fields: editFields,
        mode: editMode,
        isEnabled: editEnabled,
      });
      setEditTarget(null);
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProvider = async (providerCode, mode) => {
    const msg =
      mode === 'wipe'
        ? `Wipe & disable ALL runtime credentials for ${providerCode}? (You can re-enter them anytime)`
        : `Delete Admin Vault override for ${providerCode} and revert to server .env defaults?`;
    if (!window.confirm(msg)) return;
    try {
      await deleteVaultProvider(providerCode, mode);
      if (editTarget?.provider === providerCode) setEditTarget(null);
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  const handleTestProvider = async (providerCode) => {
    setTestingProvider(providerCode);
    try {
      await testVaultProvider(providerCode);
      await loadAll();
    } finally {
      setTestingProvider(null);
    }
  };

  const handleSaveGoogleMapsHub = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveVaultProvider('GOOGLE_MAPS', {
        fields: {
          apiKey: mapsDraft.apiKey,
          mapId: mapsDraft.mapId,
          storeHubName: mapsDraft.storeHubName,
          storeHubAddress: mapsDraft.storeHubAddress,
          storeHubLat: String(mapsDraft.storeHubLat),
          storeHubLng: String(mapsDraft.storeHubLng),
        },
        mode: 'LIVE',
        isEnabled: true,
      });
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save Google Maps settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Executive Header + Sub-Tab Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => switchTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                  active
                    ? 'bg-[#D32323] text-white shadow-sm'
                    : 'bg-[#F6F7F9] text-slate-700 hover:bg-slate-200/70 hover:text-[#0F2B40]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            AES-256-GCM Encrypted Vault · Instant Runtime Sync
          </span>
          <button
            type="button"
            onClick={loadAll}
            className="rounded-xl border border-slate-200 bg-white p-2 text-[#0F2B40] hover:bg-slate-50"
            title="Reload Credentials & Settings"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </section>

      {/* TAB 1: CREDENTIALS VAULT (EDIT / REPLACE / REVEAL / DELETE / TEST) */}
      {activeTab === 'vault' && (
        <div className="space-y-5">
          {/* Category Filter + Add Custom Button */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCatFilter(c)}
                  className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                    catFilter === c
                      ? 'bg-[#0F2B40] text-white'
                      : 'bg-[#F6F7F9] text-slate-600 hover:bg-slate-200/70 hover:text-[#0F2B40]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={() =>
                  setCustomModal({
                    envKey: '',
                    displayName: '',
                    category: 'Custom API',
                    secret: true,
                    value: '',
                    description: '',
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#D32323] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#A91818]"
              >
                <Plus className="h-3.5 w-3.5" /> Add New Credential
              </button>
            )}
          </div>

          {/* Built-in Provider Cards Grid */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filteredProviders.map((prov) => {
              const isConnected = prov.status === 'CONNECTED';
              const isError = prov.status === 'ERROR';
              return (
                <div
                  key={prov.provider}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-extrabold text-[#0F2B40]">{prov.displayName}</h3>
                          <span className="rounded bg-[#F6F7F9] px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                            {prov.category}
                          </span>
                          {prov.hasVaultOverride && (
                            <span className="rounded bg-[#FFF1F1] px-1.5 py-0.5 text-[10px] font-bold text-[#D32323]">
                              Admin Vault Override
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500">{prov.description}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                          isConnected
                            ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                            : isError
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                        }`}
                      >
                        {prov.status}
                      </span>
                    </div>

                    {/* Masked Field Summary */}
                    <div className="rounded-xl border border-slate-100 bg-[#F6F7F9] p-3 space-y-1.5 text-[11px]">
                      {(prov.fields || []).map((f) => (
                        <div key={f.key} className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-600 truncate">
                            {f.label}{' '}
                            <code className="text-[10px] text-slate-400">({f.envKey})</code>
                          </span>
                          <span className="flex items-center gap-1.5 shrink-0">
                            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[10.5px] text-[#0F2B40] border border-slate-200 max-w-[170px] truncate">
                              {f.hasValue ? f.previewValue : '— Not Set —'}
                            </code>
                            <span
                              className={`rounded px-1 py-0.2 text-[9.5px] font-bold ${
                                f.source === 'VAULT'
                                  ? 'bg-[#D32323] text-white'
                                  : f.source === 'ENV'
                                  ? 'bg-[#0F2B40] text-white'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {f.source}
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>

                    {prov.lastError && (
                      <div className="rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-1.5 text-[11px] text-rose-800">
                        {prov.lastError}
                      </div>
                    )}
                  </div>

                  {/* Card Actions: Edit/Replace, Test, Revert/.env, Wipe/Delete */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={testingProvider === prov.provider}
                        onClick={() => handleTestProvider(prov.provider)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0F2B40] hover:bg-slate-50 disabled:opacity-50"
                      >
                        <Plug className="h-3 w-3 text-emerald-600" />
                        {testingProvider === prov.provider ? 'Testing...' : 'Test Live'}
                      </button>
                      {canEdit && prov.hasVaultOverride && (
                        <button
                          type="button"
                          onClick={() => handleDeleteProvider(prov.provider, 'revert')}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
                          title="Delete Admin Override & Revert to .env"
                        >
                          <RotateCcw className="h-3 w-3" /> Revert .env
                        </button>
                      )}
                    </div>

                    {canEdit && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDeleteProvider(prov.provider, 'wipe')}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                          title="Delete & Wipe Credentials"
                        >
                          <Trash2 className="h-3 w-3" /> Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditProvider(prov)}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#0F2B40] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#D32323] transition"
                        >
                          <Pencil className="h-3 w-3" /> Edit / Replace
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Custom Credentials Vault Table */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-extrabold text-[#0F2B40]">Custom API Keys &amp; Environment Secrets</h3>
                <p className="text-[11px] text-slate-500">
                  Add, reveal, replace, or delete any extra third-party token or environment variable dynamically.
                </p>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() =>
                    setCustomModal({
                      envKey: '',
                      displayName: '',
                      category: 'Custom API',
                      secret: true,
                      value: '',
                      description: '',
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-xl bg-[#0F2B40] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#D32323]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Custom Key
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="admin-table w-full text-left text-xs">
                <thead>
                  <tr>
                    <th>Display Name &amp; Key</th>
                    <th>Category</th>
                    <th>Stored Value (Masked)</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(vault.customCredentials || []).map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3">
                        <div className="font-extrabold text-[#0F2B40]">{c.displayName}</div>
                        <code className="text-[10.5px] text-slate-500">{c.envKey}</code>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{c.category}</td>
                      <td className="px-4 py-3">
                        <code className="rounded bg-[#F6F7F9] px-2 py-0.5 font-mono text-[11px] text-[#0F2B40]">
                          {c.hasValue ? c.previewValue : '— Empty —'}
                        </code>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {canEdit && (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  const val = isOwner
                                    ? await revealCustomVaultCredential(c.id).catch(() => c.previewValue)
                                    : c.previewValue;
                                  setCustomModal({ ...c, value: val });
                                }}
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F2B40] hover:bg-slate-50"
                              >
                                Edit / Replace
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!window.confirm(`Delete custom credential ${c.envKey}?`)) return;
                                  await deleteCustomVaultCredential(c.id);
                                  await loadAll();
                                }}
                                className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {(vault.customCredentials || []).length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-xs text-slate-500">
                        No custom credentials added yet. Click &ldquo;Add Custom Key&rdquo; to store additional API secrets.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: DIRECT .ENV MANAGER (ALL KEYS IN .env) */}
      {activeTab === 'env' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-extrabold text-[#0F2B40]">
                    Live <code>.env</code> Variables &amp; Credentials ({(envData.items || []).length} Keys)
                  </h3>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                    {envData.filePath || '.env'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Directly add, reveal, edit, replace, clear, or delete any <code>.env</code> variable from Super Admin. Updates <code>.env</code> and live server runtime immediately.
                </p>
              </div>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => setEnvModal({ key: '', value: '', isNew: true })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#D32323] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#A91818]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add .env Variable
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-3">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  value={envSearch}
                  onChange={(e) => setEnvSearch(e.target.value)}
                  placeholder="Search RAZORPAY, FIREBASE, MONGODB, GOOGLE_MAPS, PORT..."
                  className="w-full rounded-xl border border-slate-200 bg-[#F6F7F9] py-2 pl-9 pr-3 text-xs font-medium text-[#0F2B40] focus:border-[#D32323] focus:bg-white focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {envCategories.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setEnvCat(c)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                      envCat === c
                        ? 'bg-[#0F2B40] text-white'
                        : 'bg-[#F6F7F9] text-slate-600 hover:bg-slate-200/70 hover:text-[#0F2B40]'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="admin-table w-full table-fixed text-left text-xs">
                <thead>
                  <tr>
                    <th className="w-[33%]">.env Key</th>
                    <th className="w-[15%]">Group</th>
                    <th className="w-[26%]">Value (Live Runtime)</th>
                    <th className="w-[26%] text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEnvItems.map((item) => {
                    const revealedVal = envRevealed[item.key];
                    const shownVal = revealedVal !== undefined ? revealedVal : item.previewValue;
                    return (
                      <tr key={item.key}>
                        <td className="px-3 py-2.5 font-mono font-bold text-[#0F2B40]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="truncate text-[11.5px]" title={item.key}>{item.key}</span>
                            {item.isSecret && (
                              <span className="shrink-0 rounded bg-[#FFF1F1] px-1.5 py-0.5 font-sans text-[9px] font-bold text-[#D32323]">
                                SECRET
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="inline-block max-w-full truncate rounded bg-[#F6F7F9] px-2 py-0.5 text-[10px] font-bold text-slate-700">
                            {item.category}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <code className="block truncate rounded bg-[#F6F7F9] px-2 py-1 font-mono text-[10.5px] text-[#0F2B40]" title={shownVal || ''}>
                            {item.hasValue || revealedVal ? shownVal || '— Empty —' : '— Not Set —'}
                          </code>
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {isOwner && item.isSecret && (
                              <button
                                type="button"
                                onClick={async () => {
                                  if (revealedVal !== undefined) {
                                    setEnvRevealed((prev) => {
                                      const next = { ...prev };
                                      delete next[item.key];
                                      return next;
                                    });
                                  } else {
                                    const val = await revealEnvVariable(item.key);
                                    setEnvRevealed((prev) => ({ ...prev, [item.key]: val }));
                                  }
                                }}
                                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10.5px] font-bold text-slate-700 hover:bg-slate-50"
                              >
                                {revealedVal !== undefined ? 'Hide' : 'Reveal'}
                              </button>
                            )}
                            {isOwner && (
                              <>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const current = await revealEnvVariable(item.key).catch(() => item.previewValue || '');
                                    setEnvModal({ key: item.key, value: current, isNew: false });
                                  }}
                                  className="rounded-lg bg-[#0F2B40] px-2 py-1 text-[10.5px] font-bold text-white hover:bg-[#D32323]"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (!window.confirm(`Clear value for ${item.key} in .env?`)) return;
                                    await deleteEnvVariable(item.key, 'clear');
                                    await loadAll();
                                  }}
                                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10.5px] font-bold text-slate-600 hover:bg-slate-50"
                                >
                                  Clear
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (!window.confirm(`Remove ${item.key} completely from .env file?`)) return;
                                    await deleteEnvVariable(item.key, 'remove');
                                    await loadAll();
                                  }}
                                  className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[10.5px] font-bold text-rose-700 hover:bg-rose-100"
                                >
                                  Del
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredEnvItems.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-10 text-center text-xs text-slate-500">
                        No <code>.env</code> keys match your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: GOOGLE MAPS PLATFORM & STORE HUB */}
      {activeTab === 'maps' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          <form
            onSubmit={handleSaveGoogleMapsHub}
            className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-[#0F2B40]">Google Maps &amp; Central Hub</h3>
                <p className="text-[11px] text-slate-500">
                  Used live across Storefront Pin Picker, Live Order Tracker, Rider GPS &amp; Fleet Zones.
                </p>
              </div>
              <span
                className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  mapConfig?.enabled
                    ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                    : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                }`}
              >
                {mapConfig?.enabled ? 'API Key Active' : 'Embed Mode'}
              </span>
            </div>

            <label className="block">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0F2B40]">Google Maps API Key (Maps JS + Places + Geocoding)</span>
                {isOwner && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (!showMapsKey) {
                        const rev = await revealVaultProvider('GOOGLE_MAPS').catch(() => null);
                        if (rev) setMapsDraft((p) => ({ ...p, apiKey: rev.apiKey || '' }));
                      }
                      setShowMapsKey((v) => !v);
                    }}
                    className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#D32323]"
                  >
                    {showMapsKey ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                    {showMapsKey ? 'Hide' : 'Reveal'}
                  </button>
                )}
              </div>
              <input
                type={showMapsKey ? 'text' : 'password'}
                value={mapsDraft.apiKey}
                onChange={(e) => setMapsDraft({ ...mapsDraft, apiKey: e.target.value })}
                placeholder="AIzaSy... (leave blank or clear to wipe)"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F6F7F9] px-3 py-2 font-mono text-xs focus:border-[#D32323] focus:bg-white focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="font-bold text-[#0F2B40]">Google Map ID (Optional)</span>
              <input
                value={mapsDraft.mapId}
                onChange={(e) => setMapsDraft({ ...mapsDraft, mapId: e.target.value })}
                placeholder="DEMO_MAP_ID"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </label>

            <label className="block">
              <span className="font-bold text-[#0F2B40]">Central Butcher Hub Name</span>
              <input
                value={mapsDraft.storeHubName}
                onChange={(e) => setMapsDraft({ ...mapsDraft, storeHubName: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </label>

            <label className="block">
              <span className="font-bold text-[#0F2B40]">Hub Address</span>
              <input
                value={mapsDraft.storeHubAddress}
                onChange={(e) => setMapsDraft({ ...mapsDraft, storeHubAddress: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="font-bold text-[#0F2B40]">Hub Latitude</span>
                <input
                  type="number"
                  step="any"
                  value={mapsDraft.storeHubLat}
                  onChange={(e) => setMapsDraft({ ...mapsDraft, storeHubLat: Number(e.target.value) })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </label>
              <label className="block">
                <span className="font-bold text-[#0F2B40]">Hub Longitude</span>
                <input
                  type="number"
                  step="any"
                  value={mapsDraft.storeHubLng}
                  onChange={(e) => setMapsDraft({ ...mapsDraft, storeHubLng: Number(e.target.value) })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </label>
            </div>

            {canEdit && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleTestProvider('GOOGLE_MAPS')}
                    className="whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-bold text-[#0F2B40] hover:bg-slate-50"
                  >
                    Test API
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteProvider('GOOGLE_MAPS', 'wipe')}
                    className="whitespace-nowrap rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                  >
                    Delete Key
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#D32323] px-3.5 py-2 text-[11px] font-bold text-white hover:bg-[#A91818] disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" /> Save &amp; Apply
                </button>
              </div>
            )}
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-[#0F2B40]">Interactive Hub Map Picker</h3>
                <p className="text-[11px] text-slate-500">
                  Search a Hyderabad locality or click/drag the pin (when Google Maps API key is active) to update Store Hub coordinates.
                </p>
              </div>
            </div>
            <GoogleMapCanvas
              apiKey={mapConfig?.apiKey || ''}
              center={{ lat: Number(mapsDraft.storeHubLat || 17.4126), lng: Number(mapsDraft.storeHubLng || 78.4398) }}
              zoom={13}
              heightClass="h-[380px]"
              interactiveSearch
              markers={[
                {
                  id: 'hub',
                  lat: mapsDraft.storeHubLat,
                  lng: mapsDraft.storeHubLng,
                  title: mapsDraft.storeHubName,
                  subtitle: mapsDraft.storeHubAddress,
                  kind: 'hub',
                  draggable: true,
                },
              ]}
              circles={[
                { lat: mapsDraft.storeHubLat, lng: mapsDraft.storeHubLng, radiusMeters: 6000, color: '#D32323' },
              ]}
              onLocationPick={(loc) => {
                setMapsDraft((prev) => ({
                  ...prev,
                  storeHubLat: loc.lat,
                  storeHubLng: loc.lng,
                  ...(loc.formattedAddress ? { storeHubAddress: loc.formattedAddress } : {}),
                }));
                notify(`Updated Hub Pin: ${loc.lat}, ${loc.lng}`);
              }}
            />
          </div>
        </div>
      )}

      {/* TAB 3: FULL SYSTEM SETTINGS (ADD / EDIT / REPLACE / DELETE) */}
      {activeTab === 'settings' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div>
              <h3 className="text-sm font-extrabold text-[#0F2B40]">Global Platform &amp; Store Settings</h3>
              <p className="text-[11px] text-slate-500">
                Manage Storefront cutoffs, fees, Google Business Profile URL, maintenance switches, and custom config keys.
              </p>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={() => setSettingModal({ key: '', category: 'GENERAL', value: '', isNew: true })}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#D32323] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#A91818]"
              >
                <Plus className="h-3.5 w-3.5" /> Add Setting
              </button>
            )}
          </div>

          {/* Recommended Preset Shortcuts */}
          {canEdit && (
            <div className="flex flex-wrap gap-1.5">
              {SETTING_PRESETS.map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => {
                    const existing = sysSettings.find((s) => s.key === preset.key);
                    setSettingModal({
                      key: preset.key,
                      category: existing?.category || preset.category,
                      value: existing ? (typeof existing.value === 'string' ? existing.value : JSON.stringify(existing.value)) : preset.placeholder,
                      isNew: !existing,
                    });
                  }}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-bold text-[#0F2B40] hover:border-[#D32323] hover:text-[#D32323]"
                >
                  + {preset.key}
                </button>
              ))}
            </div>
          )}

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="admin-table w-full text-left text-xs">
                <thead>
                  <tr>
                    <th>Setting Key</th>
                    <th>Category</th>
                    <th>Current Value</th>
                    <th>Updated</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sysSettings.map((s) => {
                    const strVal = typeof s.value === 'string' ? s.value : JSON.stringify(s.value);
                    return (
                      <tr key={s._id || s.key}>
                        <td className="px-4 py-3 font-mono font-bold text-[#0F2B40] whitespace-nowrap">{s.key}</td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="rounded bg-[#F6F7F9] px-2 py-0.5 text-[10.5px] font-bold text-slate-700">
                            {s.category}
                          </span>
                        </td>
                        <td className="px-4 py-3 max-w-[260px] truncate font-medium text-slate-700">{strVal}</td>
                        <td className="px-4 py-3 text-[11px] text-slate-500 whitespace-nowrap">
                          {s.updatedAt ? new Date(s.updatedAt).toLocaleString('en-IN') : '—'}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {canEdit && (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSettingModal({ key: s.key, category: s.category, value: strVal, isNew: false })}
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F2B40] hover:bg-slate-50"
                              >
                                Edit / Replace
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!window.confirm(`Delete setting ${s.key}?`)) return;
                                  await deleteSystemSetting(s.key);
                                  await loadAll();
                                }}
                                className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {sysSettings.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-xs text-slate-500">
                        No global settings saved yet. Click any preset chip above or &ldquo;Add Setting&rdquo;.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: EDIT / REPLACE PROVIDER CREDENTIALS */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2B40]/60 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleSaveProvider}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl space-y-4 text-xs max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-[#0F2B40]">Edit / Replace: {editTarget.displayName}</h3>
                <p className="text-[11px] text-slate-500">
                  Changes encrypt in MongoDB Vault &amp; take effect immediately across the API.
                </p>
              </div>
              <button type="button" onClick={() => setEditTarget(null)} className="text-slate-400 hover:text-[#0F2B40]">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F6F7F9] px-3 py-2">
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 font-bold text-[#0F2B40] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editEnabled}
                    onChange={(e) => setEditEnabled(e.target.checked)}
                    className="accent-[#D32323]"
                  />
                  Integration Enabled
                </label>
                <select
                  value={editMode}
                  onChange={(e) => setEditMode(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold"
                >
                  <option value="LIVE">LIVE</option>
                  <option value="TEST">TEST</option>
                </select>
              </div>

              {isOwner && (
                <button
                  type="button"
                  onClick={handleRevealProvider}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0F2B40] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#D32323]"
                >
                  <Eye className="h-3 w-3" /> Reveal Current Secrets
                </button>
              )}
            </div>

            <div className="space-y-3">
              {(editTarget.fields || []).map((f) => (
                <label key={f.key} className="block">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-[#0F2B40]">
                      {f.label} <code className="text-[10px] font-normal text-slate-400">({f.envKey})</code>
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditFields((prev) => ({ ...prev, [f.key]: '' }))}
                      className="text-[10px] font-bold text-rose-600 hover:underline"
                    >
                      Clear Field
                    </button>
                  </div>
                  {f.type === 'select' ? (
                    <select
                      value={editFields[f.key] || f.options?.[0] || ''}
                      onChange={(e) => setEditFields((prev) => ({ ...prev, [f.key]: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 font-semibold"
                    >
                      {(f.options || []).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : f.type === 'textarea' ? (
                    <textarea
                      rows={4}
                      value={editFields[f.key] ?? ''}
                      onChange={(e) => setEditFields((prev) => ({ ...prev, [f.key]: e.target.value }))}
                      placeholder={f.placeholder}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-[11px]"
                    />
                  ) : (
                    <input
                      type={f.secret && !revealedKeys[f.key] ? 'password' : 'text'}
                      value={editFields[f.key] ?? ''}
                      onChange={(e) => setEditFields((prev) => ({ ...prev, [f.key]: e.target.value }))}
                      placeholder={f.placeholder}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-[11px]"
                    />
                  )}
                </label>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleDeleteProvider(editTarget.provider, 'revert')}
                  className="rounded-xl border border-slate-200 px-3 py-2 font-bold text-slate-600 hover:bg-slate-50"
                >
                  Revert to .env
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteProvider(editTarget.provider, 'wipe')}
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-bold text-rose-700 hover:bg-rose-100"
                >
                  Wipe All
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#D32323] px-4 py-2 font-bold text-white hover:bg-[#A91818] disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {saving ? 'Applying...' : 'Save & Apply Live'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADD / EDIT CUSTOM CREDENTIAL */}
      {customModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2B40]/60 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await saveCustomVaultCredential(customModal);
              setCustomModal(null);
              await loadAll();
            }}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-3.5 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-extrabold text-[#0F2B40]">
                {customModal.id ? `Edit ${customModal.envKey}` : 'Add Custom Credential / Env Variable'}
              </h3>
              <button type="button" onClick={() => setCustomModal(null)} className="text-slate-400 hover:text-[#0F2B40]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <label className="block">
              <span className="font-bold text-[#0F2B40]">Environment Key *</span>
              <input
                required
                disabled={Boolean(customModal.id)}
                value={customModal.envKey}
                onChange={(e) => setCustomModal({ ...customModal, envKey: e.target.value.toUpperCase() })}
                placeholder="e.g. DUNZO_API_KEY"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono disabled:bg-slate-100"
              />
            </label>
            <label className="block">
              <span className="font-bold text-[#0F2B40]">Display Name *</span>
              <input
                required
                value={customModal.displayName}
                onChange={(e) => setCustomModal({ ...customModal, displayName: e.target.value })}
                placeholder="e.g. Hyperlocal Dispatch API"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </label>
            <label className="block">
              <span className="font-bold text-[#0F2B40]">Secret Value *</span>
              <input
                required
                value={customModal.value}
                onChange={(e) => setCustomModal({ ...customModal, value: e.target.value })}
                placeholder="Enter secret or token..."
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono"
              />
            </label>
            <label className="flex items-center gap-2 font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={customModal.secret !== false}
                onChange={(e) => setCustomModal({ ...customModal, secret: e.target.checked })}
                className="accent-[#D32323]"
              />
              Mask secret in vault overview
            </label>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button type="button" onClick={() => setCustomModal(null)} className="rounded-xl border border-slate-200 px-4 py-2 font-bold">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-[#D32323] px-4 py-2 font-bold text-white hover:bg-[#A91818]">
                Save Credential
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADD / EDIT SYSTEM SETTING */}
      {settingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2B40]/60 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await saveSystemSetting(settingModal.key.trim().toUpperCase(), settingModal.value, settingModal.category || 'GENERAL');
              setSettingModal(null);
              await loadAll();
            }}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-3.5 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-extrabold text-[#0F2B40]">
                {settingModal.isNew ? 'Add Global Setting' : `Edit ${settingModal.key}`}
              </h3>
              <button type="button" onClick={() => setSettingModal(null)} className="text-slate-400 hover:text-[#0F2B40]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <label className="block">
              <span className="font-bold text-[#0F2B40]">Setting Key *</span>
              <input
                required
                disabled={!settingModal.isNew}
                value={settingModal.key}
                onChange={(e) => setSettingModal({ ...settingModal, key: e.target.value.toUpperCase() })}
                placeholder="e.g. SEAFOOD_CUTOFF_HOUR_IST"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono disabled:bg-slate-100"
              />
            </label>
            <label className="block">
              <span className="font-bold text-[#0F2B40]">Category</span>
              <input
                value={settingModal.category}
                onChange={(e) => setSettingModal({ ...settingModal, category: e.target.value.toUpperCase() })}
                placeholder="OPERATIONS / DELIVERY / SEO / SYSTEM"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </label>
            <label className="block">
              <span className="font-bold text-[#0F2B40]">Value *</span>
              <textarea
                rows={3}
                required
                value={settingModal.value}
                onChange={(e) => setSettingModal({ ...settingModal, value: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
              />
            </label>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button type="button" onClick={() => setSettingModal(null)} className="rounded-xl border border-slate-200 px-4 py-2 font-bold">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-[#D32323] px-4 py-2 font-bold text-white hover:bg-[#A91818]">
                Save Setting
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADD / EDIT / REPLACE DIRECT .ENV VARIABLE */}
      {envModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2B40]/60 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await saveEnvVariable(envModal.key.trim().toUpperCase(), envModal.value);
              setEnvModal(null);
              setEnvRevealed({});
              await loadAll();
            }}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-[#0F2B40]">
                  {envModal.isNew ? 'Add New .env Variable' : `Edit / Replace ${envModal.key}`}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Writes directly to root <code>.env</code> and updates live API runtime immediately.
                </p>
              </div>
              <button type="button" onClick={() => setEnvModal(null)} className="text-slate-400 hover:text-[#0F2B40]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <label className="block">
              <span className="font-bold text-[#0F2B40]">.env Key Name *</span>
              <input
                required
                disabled={!envModal.isNew}
                value={envModal.key}
                onChange={(e) => setEnvModal({ ...envModal, key: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '_') })}
                placeholder="e.g. NEXT_PUBLIC_GOOGLE_MAPS_API_KEY"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono disabled:bg-slate-100"
              />
            </label>
            <label className="block">
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-[#0F2B40]">Value</span>
                <button
                  type="button"
                  onClick={() => setEnvModal({ ...envModal, value: '' })}
                  className="text-[10.5px] font-bold text-rose-600 hover:underline"
                >
                  Clear Value
                </button>
              </div>
              <textarea
                rows={4}
                value={envModal.value}
                onChange={(e) => setEnvModal({ ...envModal, value: e.target.value })}
                placeholder="Enter credential, secret key, URL, or config value..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-[11px]"
              />
            </label>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button type="button" onClick={() => setEnvModal(null)} className="rounded-xl border border-slate-200 px-4 py-2 font-bold">
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-[#D32323] px-4 py-2 font-bold text-white hover:bg-[#A91818]">
                Save to .env &amp; Apply Live
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
