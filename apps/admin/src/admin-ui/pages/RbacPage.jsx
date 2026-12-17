'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  History,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';

const API_BASE = typeof window !== 'undefined' ? '/api/v1' : 'http://127.0.0.1:5000/api/v1';

// Exact 39 backend-enforced RBAC permissions grouped by domain (1-to-1 with Express requirePermission)
const PERMISSION_GROUPS = [
  {
    group: 'Orders & Dashboard',
    items: [
      { key: 'dashboard:view', label: 'View Executive Dashboard', desc: 'Access KPIs, live order board & sales metrics' },
      { key: 'orders:view', label: 'View All Orders', desc: 'Inspect customer & grocery orders' },
      { key: 'orders:status', label: 'Update Order Status & Dispatch', desc: 'Accept, prepare, pack, assign rider & mark delivered' },
    ],
  },
  {
    group: 'Catalog, Categories & Inventory',
    items: [
      { key: 'products:create', label: 'Create Products', desc: 'Publish new meat, seafood & grocery SKUs' },
      { key: 'products:edit', label: 'Edit Products & Pricing', desc: 'Modify prices, cuts, weights & photos' },
      { key: 'products:delete', label: 'Archive / Delete Products', desc: 'Remove SKUs from active storefront' },
      { key: 'categories:manage', label: 'Manage Categories & Cuts', desc: 'Create, rename, upload images & delete categories' },
      { key: 'inventory:view', label: 'View Stock & Batches', desc: 'Monitor stock quantities & expiry alerts' },
      { key: 'inventory:adjust', label: 'Adjust Stock & Wastage', desc: 'Perform stock movements & batch reconciliations' },
      { key: 'vendors:manage', label: 'Manage Vendors & POs', desc: 'Suppliers, purchase orders & procurement' },
    ],
  },
  {
    group: 'Delivery Zones & Riders',
    items: [
      { key: 'delivery:view', label: 'View Zones & Riders', desc: 'Inspect Hyderabad pincodes, slots & active riders' },
      { key: 'delivery:manage', label: 'Manage Zones & Slots', desc: 'Create/edit delivery fees, min orders & slot limits' },
      { key: 'riders:manage', label: 'Manage Riders, KYC & COD', desc: 'Approve rider applications, toggle status & settle COD' },
    ],
  },
  {
    group: 'Customers, CRM & Reviews',
    items: [
      { key: 'customers:view', label: 'View Customers & Tickets', desc: 'Access customer profiles & support desk' },
      { key: 'customers:edit', label: 'Reply Tickets & Edit Profiles', desc: 'Resolve support tickets & update customer tags' },
      { key: 'crm:view', label: 'View CRM Pipeline', desc: 'View leads & abandoned checkout recovery' },
      { key: 'crm:manage', label: 'Manage CRM & Follow-ups', desc: 'Create tasks, move leads & recover carts' },
      { key: 'reviews:moderate', label: 'Moderate Product Reviews', desc: 'Approve or reject customer reviews' },
    ],
  },
  {
    group: 'Payments & Finance',
    items: [
      { key: 'payments:view', label: 'View Transactions & COD', desc: 'View Razorpay orders, settlements & COD ledger' },
      { key: 'payments:refund', label: 'Initiate Refunds', desc: 'Issue full or partial customer refunds (sensitive)' },
    ],
  },
  {
    group: 'Marketing, Social & SEO',
    items: [
      { key: 'marketing:view', label: 'View Campaigns & Coupons', desc: 'Read active promos & campaign performance' },
      { key: 'marketing:manage', label: 'Manage Coupons & Campaigns', desc: 'Create/edit discount codes & push campaigns' },
      { key: 'social:view', label: 'View Social Studio', desc: 'Access content calendar & drafts' },
      { key: 'social:manage', label: 'Create Social Creatives', desc: 'Generate AI posts & schedule drafts' },
      { key: 'social:publish', label: 'Publish Social Posts', desc: 'Approve & publish live to social channels' },
      { key: 'seo:view', label: 'View SEO Audit & Keywords', desc: 'Inspect metadata, sitemap & search rankings' },
      { key: 'seo:manage', label: 'Edit SEO & Redirects', desc: 'Update meta tags, schema & URL redirects' },
    ],
  },
  {
    group: 'Storefront CMS, Blogs & Media',
    items: [
      { key: 'cms:manage', label: 'Manage Storefront CMS', desc: 'Edit homepage banners, sections, pages & menus' },
      { key: 'blogs:manage', label: 'Manage Blog Articles', desc: 'Create, edit, publish & delete blog posts' },
      { key: 'media:manage', label: 'Manage Media Library', desc: 'Upload, replace & delete server/Cloudinary assets' },
    ],
  },
  {
    group: 'AI, Integrations & Governance (Privileged)',
    items: [
      { key: 'ai:use', label: 'Use AI Assistant & MCP', desc: 'Query admin AI summaries & scoped MCP tools' },
      { key: 'automations:manage', label: 'Manage Automation Rules', desc: 'Configure background workflows & alerts' },
      { key: 'integrations:manage', label: 'Manage Integrations', desc: 'Inspect Razorpay, WhatsApp, Cloudinary & webhooks' },
      { key: 'settings:manage', label: 'Manage General Settings', desc: 'Edit store config, cutoffs, taxes & feature flags' },
      { key: 'users:manage', label: 'Manage Staff Users', desc: 'Create, edit, suspend & remove staff accounts' },
      { key: 'roles:manage', label: 'Manage Roles & Permissions', desc: 'Create custom roles & edit permission matrix (Owner)' },
      { key: 'approvals:decide', label: 'Approve / Reject Requests', desc: 'Decide high-value refunds, price overrides & exports' },
      { key: 'audit:view', label: 'View Immutable Audit Log', desc: 'Inspect full security & operations change history' },
    ],
  },
];

const ALL_PERMISSION_KEYS = PERMISSION_GROUPS.flatMap((g) => g.items.map((i) => i.key));

async function rbacRequest(path, options = {}) {
  const token = typeof window !== 'undefined' ? window.sessionStorage.getItem('elite_admin_token') : null;
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.message || `Request failed (${res.status})`);
  return json;
}

export default function RbacPage() {
  const { authUser, activeRole, notify, refreshLiveData } = useAdmin();

  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('elite_subtab_rbac') || 'staff';
    }
    return 'staff';
  });

  const [staffUsers, setStaffUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [approvals, setApprovals] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(false);

  // Staff filters & modal
  const [staffSearch, setStaffSearch] = useState('');
  const [staffRoleFilter, setStaffRoleFilter] = useState('ALL');
  const [staffModal, setStaffModal] = useState(null); // { mode: 'add'|'edit', data }
  const [savingStaff, setSavingStaff] = useState(false);

  // Roles & Permission Matrix state
  const [selectedRoleId, setSelectedRoleId] = useState(null);
  const [roleDraftName, setRoleDraftName] = useState('');
  const [roleDraftDesc, setRoleDraftDesc] = useState('');
  const [roleDraftPerms, setRoleDraftPerms] = useState([]);
  const [savingRole, setSavingRole] = useState(false);
  const [showCreateRole, setShowCreateRole] = useState(false);
  const [newRoleDraft, setNewRoleDraft] = useState({ name: '', code: '', description: '' });

  // Approvals filters & create modal
  const [approvalFilter, setApprovalFilter] = useState('ALL');
  const [showCreateApproval, setShowCreateApproval] = useState(false);
  const [newApproval, setNewApproval] = useState({ type: 'PRICE_CHANGE', title: '', module: 'products' });

  // Audit filters
  const [auditSearch, setAuditSearch] = useState('');
  const [auditModuleFilter, setAuditModuleFilter] = useState('ALL');

  const isOwner = authUser?.role === 'OWNER' || activeRole === 'owner';

  useEffect(() => {
    const handler = (e) => {
      if (e.detail?.module === 'rbac' && e.detail?.tab) {
        setActiveTab(e.detail.tab);
      }
    };
    window.addEventListener('elite:setSubTab', handler);
    return () => window.removeEventListener('elite:setSubTab', handler);
  }, []);

  const loadGovernanceData = useCallback(async () => {
    setLoading(true);
    try {
      const [staffRes, approvalsRes, auditRes] = await Promise.all([
        rbacRequest('/admin/staff').catch(() => null),
        rbacRequest('/admin/approvals').catch(() => null),
        rbacRequest('/admin/audit-logs').catch(() => null),
      ]);

      if (staffRes?.data) {
        setStaffUsers(staffRes.data.users || []);
        const loadedRoles = staffRes.data.roles || [];
        setRoles(loadedRoles);
        setSelectedRoleId((prev) => prev || loadedRoles[0]?._id || null);
      }
      if (approvalsRes?.data) {
        setApprovals(approvalsRes.data);
      }
      if (auditRes?.data) {
        setAuditLogs(auditRes.data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGovernanceData();
  }, [loadGovernanceData]);

  const selectedRole = useMemo(
    () => roles.find((r) => r._id === selectedRoleId) || roles[0] || null,
    [roles, selectedRoleId]
  );

  useEffect(() => {
    if (!selectedRole) return;
    setRoleDraftName(selectedRole.name || '');
    setRoleDraftDesc(selectedRole.description || '');
    setRoleDraftPerms(Array.isArray(selectedRole.permissions) ? selectedRole.permissions : []);
  }, [selectedRole]);

  const roleHasWildcard = roleDraftPerms.includes('*') || selectedRole?.code === 'OWNER';

  const stats = useMemo(() => {
    const activeStaff = staffUsers.filter((u) => u.isActive && !u.isBlocked).length;
    const customRoles = roles.filter((r) => !r.isSystem).length;
    const pendingApps = approvals.filter((a) => a.status === 'PENDING').length;
    return {
      totalStaff: staffUsers.length,
      activeStaff,
      totalRoles: roles.length,
      customRoles,
      pendingApprovals: pendingApps,
      totalAudits: auditLogs.length,
    };
  }, [staffUsers, roles, approvals, auditLogs]);

  // ==================== STAFF CRUD HANDLERS ====================
  const openAddStaff = () => {
    setStaffModal({
      mode: 'add',
      data: {
        name: '',
        email: '',
        phone: '',
        password: '',
        roleCode: roles.find((r) => r.code === 'OPERATIONS')?.code || roles[0]?.code || 'OPERATIONS',
        isActive: true,
      },
    });
  };

  const openEditStaff = (u) => {
    setStaffModal({
      mode: 'edit',
      data: {
        _id: u._id,
        name: u.name || '',
        email: u.email || '',
        phone: u.phone || '',
        password: '',
        roleCode: u.roleCode || 'OPERATIONS',
        isActive: u.isActive !== false && !u.isBlocked,
      },
    });
  };

  const handleSaveStaff = async (e) => {
    e.preventDefault();
    if (!staffModal) return;
    const d = staffModal.data;
    if (!d.name.trim() || !d.email.trim()) {
      notify('Staff name and email are required', 'error');
      return;
    }
    if (staffModal.mode === 'add' && d.password.trim().length < 8) {
      notify('Set an initial password of at least 8 characters', 'error');
      return;
    }
    setSavingStaff(true);
    try {
      if (staffModal.mode === 'add') {
        await rbacRequest('/admin/staff', {
          method: 'POST',
          body: JSON.stringify({
            name: d.name.trim(),
            email: d.email.trim(),
            phone: d.phone.trim(),
            password: d.password.trim(),
            roleCode: d.roleCode,
          }),
        });
        notify(`Staff account "${d.name.trim()}" created & ready to sign in!`);
      } else {
        await rbacRequest(`/admin/staff/${d._id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: d.name.trim(),
            phone: d.phone.trim(),
            roleCode: d.roleCode,
            isActive: d.isActive,
            isBlocked: !d.isActive,
            ...(d.password.trim().length >= 6 ? { password: d.password.trim() } : {}),
          }),
        });
        notify(`Updated staff member "${d.name.trim()}"`);
      }
      setStaffModal(null);
      await loadGovernanceData();
      refreshLiveData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save staff member', 'error');
    } finally {
      setSavingStaff(false);
    }
  };

  const handleInlineRoleChange = async (user, nextRoleCode) => {
    try {
      await rbacRequest(`/admin/staff/${user._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ roleCode: nextRoleCode }),
      });
      notify(`${user.name} role changed → ${nextRoleCode}`);
      await loadGovernanceData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Role update failed', 'error');
    }
  };

  const handleToggleStaffActive = async (user) => {
    const nextActive = !(user.isActive && !user.isBlocked);
    try {
      await rbacRequest(`/admin/staff/${user._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: nextActive, isBlocked: !nextActive }),
      });
      notify(`${user.name} is now ${nextActive ? 'Active' : 'Suspended'}`);
      await loadGovernanceData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Status update failed', 'error');
    }
  };

  const handleDeleteStaff = async (user) => {
    if (!window.confirm(`Permanently remove staff account "${user.name}" (${user.email})?`)) return;
    try {
      await rbacRequest(`/admin/staff/${user._id}`, { method: 'DELETE' });
      notify(`Removed staff account "${user.name}"`);
      await loadGovernanceData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  // ==================== ROLES & PERMISSION MATRIX HANDLERS ====================
  const togglePermission = (key) => {
    if (roleHasWildcard || !isOwner) return;
    setRoleDraftPerms((prev) => (prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key]));
  };

  const toggleGroupPermissions = (groupItems, selectAll) => {
    if (roleHasWildcard || !isOwner) return;
    const keys = groupItems.map((i) => i.key);
    setRoleDraftPerms((prev) => {
      if (selectAll) return [...new Set([...prev, ...keys])];
      return prev.filter((p) => !keys.includes(p));
    });
  };

  const handleSaveRolePermissions = async () => {
    if (!selectedRole || roleHasWildcard) return;
    setSavingRole(true);
    try {
      await rbacRequest(`/admin/roles/${selectedRole._id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: roleDraftName,
          description: roleDraftDesc,
          permissions: roleDraftPerms,
        }),
      });
      notify(`Saved ${roleDraftPerms.length} permissions for "${roleDraftName}" to MongoDB!`);
      await loadGovernanceData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Permission save failed', 'error');
    } finally {
      setSavingRole(false);
    }
  };

  const handleCreateCustomRole = async (e) => {
    e.preventDefault();
    if (!newRoleDraft.name.trim()) return notify('Role name is required', 'error');
    setSavingRole(true);
    try {
      const res = await rbacRequest('/admin/roles', {
        method: 'POST',
        body: JSON.stringify({
          name: newRoleDraft.name.trim(),
          code: newRoleDraft.code.trim() || newRoleDraft.name.trim(),
          description: newRoleDraft.description.trim() || 'Custom staff role with scoped permissions',
          permissions: ['dashboard:view', 'orders:view'],
        }),
      });
      notify(`Created custom role "${newRoleDraft.name.trim()}"`);
      setShowCreateRole(false);
      setNewRoleDraft({ name: '', code: '', description: '' });
      await loadGovernanceData();
      if (res?.data?._id) setSelectedRoleId(res.data._id);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Role creation failed', 'error');
    } finally {
      setSavingRole(false);
    }
  };

  const handleCloneSelectedRole = async () => {
    if (!selectedRole) return;
    const cloneName = `${selectedRole.name} Copy`;
    try {
      const res = await rbacRequest('/admin/roles', {
        method: 'POST',
        body: JSON.stringify({
          name: cloneName,
          code: `${selectedRole.code}_COPY_${Math.floor(10 + Math.random() * 89)}`,
          description: `Cloned from ${selectedRole.name}`,
          permissions: roleHasWildcard ? ALL_PERMISSION_KEYS : roleDraftPerms,
        }),
      });
      notify(`Cloned role → "${cloneName}"`);
      await loadGovernanceData();
      if (res?.data?._id) setSelectedRoleId(res.data._id);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Clone failed', 'error');
    }
  };

  const handleDeleteRole = async (role) => {
    if (!window.confirm(`Delete custom role "${role.name}"?`)) return;
    try {
      await rbacRequest(`/admin/roles/${role._id}`, { method: 'DELETE' });
      notify(`Deleted role "${role.name}"`);
      setSelectedRoleId(null);
      await loadGovernanceData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Cannot delete role', 'error');
    }
  };

  // ==================== APPROVALS HANDLERS ====================
  const handleApprovalDecision = async (approval, decision) => {
    const decisionNote = window.prompt(`Optional note for ${decision.toLowerCase()} "${approval.title}":`, '') || '';
    try {
      await rbacRequest(`/admin/approvals/${approval._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: decision, decisionNote }),
      });
      notify(`Request ${decision.toLowerCase()} & logged in Audit Trail`);
      await loadGovernanceData();
      refreshLiveData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Approval update failed', 'error');
    }
  };

  const handleCreateApproval = async (e) => {
    e.preventDefault();
    if (!newApproval.title.trim()) return notify('Approval summary is required', 'error');
    try {
      await rbacRequest('/admin/approvals', {
        method: 'POST',
        body: JSON.stringify(newApproval),
      });
      notify('Submitted new approval request to Owner queue');
      setShowCreateApproval(false);
      setNewApproval({ type: 'PRICE_CHANGE', title: '', module: 'products' });
      await loadGovernanceData();
      refreshLiveData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to create request', 'error');
    }
  };

  // ==================== AUDIT CSV EXPORT ====================
  const exportAuditCsv = () => {
    const headers = ['Timestamp', 'Actor', 'Role', 'Module', 'Action', 'Entity ID', 'Previous', 'Updated'];
    const rows = filteredAudits.map((l) => [
      l.createdAt ? new Date(l.createdAt).toISOString() : '',
      l.actorName || '',
      l.actorRole || '',
      l.module || '',
      l.action || '',
      l.entityId || '',
      typeof l.previousValue === 'string' ? l.previousValue : JSON.stringify(l.previousValue ?? ''),
      typeof l.updatedValue === 'string' ? l.updatedValue : JSON.stringify(l.updatedValue ?? ''),
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `elite-nonveg-audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    notify(`Exported ${filteredAudits.length} audit log records to CSV`);
  };

  // Filtered lists
  const filteredStaff = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    return staffUsers.filter((u) => {
      if (staffRoleFilter !== 'ALL' && u.roleCode !== staffRoleFilter) return false;
      if (!q) return true;
      return (
        String(u.name || '').toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q) ||
        String(u.phone || '').toLowerCase().includes(q) ||
        String(u.roleCode || '').toLowerCase().includes(q)
      );
    });
  }, [staffUsers, staffSearch, staffRoleFilter]);

  const filteredApprovals = useMemo(() => {
    if (approvalFilter === 'ALL') return approvals;
    return approvals.filter((a) => a.status === approvalFilter);
  }, [approvals, approvalFilter]);

  const auditModules = useMemo(() => {
    return ['ALL', ...new Set(auditLogs.map((l) => l.module).filter(Boolean))];
  }, [auditLogs]);

  const filteredAudits = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((l) => {
      if (auditModuleFilter !== 'ALL' && l.module !== auditModuleFilter) return false;
      if (!q) return true;
      return (
        String(l.actorName || '').toLowerCase().includes(q) ||
        String(l.action || '').toLowerCase().includes(q) ||
        String(l.module || '').toLowerCase().includes(q) ||
        String(l.entityId || '').toLowerCase().includes(q)
      );
    });
  }, [auditLogs, auditSearch, auditModuleFilter]);

  return (
    <div className="space-y-6">
      {/* Executive 2-Color Security Control Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-[#0F2B40] px-5 py-5 text-white shadow-sm sm:px-6">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#D32323]/25 blur-3xl" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#D32323] px-2.5 py-0.5 text-[10.5px] font-bold text-white">
              <ShieldCheck className="h-3.5 w-3.5" />
              Backend-Enforced RBAC &amp; Governance
            </div>
            <h2 className="mt-2 text-lg font-extrabold tracking-tight sm:text-xl">
              Roles, Staff Permissions, Approvals &amp; Immutable Audit Center
            </h2>
            <p className="mt-0.5 text-xs text-slate-300">
              Every permission toggle directly controls Express API authorization (`requirePermission`) across 39 protected endpoints with zero privilege escalation.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openAddStaff}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#D32323] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#A91818] transition"
            >
              <UserPlus className="h-3.5 w-3.5" /> Add Staff
            </button>
            {isOwner && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('roles');
                  setShowCreateRole(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-[#0F2B40] hover:bg-slate-100 transition"
              >
                <Plus className="h-3.5 w-3.5 text-[#D32323]" /> New Custom Role
              </button>
            )}
            <button
              type="button"
              onClick={loadGovernanceData}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/15 transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>
        </div>
      </section>

      {/* 4 Strict 2-Color Security KPI Cards */}
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab('staff')}
          className={`rounded-2xl border p-4 text-left transition ${
            activeTab === 'staff' ? 'border-[#0F2B40] bg-[#0F2B40] text-white shadow-md' : 'border-slate-200 bg-white text-[#0F2B40]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider opacity-75">Staff Accounts</span>
            <Users className="h-4 w-4 opacity-80" />
          </div>
          <div className="mt-2 text-2xl font-extrabold">{stats.totalStaff}</div>
          <div className="mt-0.5 text-[11px] opacity-75">{stats.activeStaff} active in MongoDB</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('roles')}
          className={`rounded-2xl border p-4 text-left transition ${
            activeTab === 'roles' ? 'border-[#D32323] bg-[#D32323] text-white shadow-md' : 'border-slate-200 bg-white text-[#0F2B40]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider opacity-80">Roles &amp; Matrix</span>
            <KeyRound className="h-4 w-4 opacity-80" />
          </div>
          <div className="mt-2 text-2xl font-extrabold">{stats.totalRoles}</div>
          <div className="mt-0.5 text-[11px] opacity-80">
            {ALL_PERMISSION_KEYS.length} granular permissions ({stats.customRoles} custom)
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('approvals')}
          className={`rounded-2xl border p-4 text-left transition ${
            activeTab === 'approvals' ? 'border-[#D32323] bg-[#FFF1F1] text-[#D32323]' : 'border-slate-200 bg-white text-[#0F2B40]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider opacity-75">Approval Queue</span>
            <ShieldAlert className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-extrabold">{stats.pendingApprovals}</div>
          <div className="mt-0.5 text-[11px] opacity-75">{approvals.length} total requests</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('audit')}
          className={`rounded-2xl border p-4 text-left transition ${
            activeTab === 'audit' ? 'border-[#0F2B40] bg-[#0F2B40] text-white shadow-md' : 'border-slate-200 bg-white text-[#0F2B40]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider opacity-75">Audit Events</span>
            <History className="h-4 w-4 opacity-80" />
          </div>
          <div className="mt-2 text-2xl font-extrabold">{stats.totalAudits}</div>
          <div className="mt-0.5 text-[11px] opacity-75">Tamper-proof change ledger</div>
        </button>
      </section>

      {/* Clean Tab Navigation Switcher */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        {[
          { id: 'staff', label: `1. Staff & Users (${stats.totalStaff})`, icon: Users },
          { id: 'roles', label: `2. Roles & Permissions Matrix (${stats.totalRoles})`, icon: Shield },
          { id: 'approvals', label: `3. Approval Workflows (${stats.pendingApprovals} pending)`, icon: ShieldCheck },
          { id: 'audit', label: `4. Immutable Audit Log (${stats.totalAudits})`, icon: History },
        ].map((t) => {
          const Icon = t.icon;
          const act = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                act ? 'bg-[#0F2B40] text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-[#0F2B40]'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${act ? 'text-[#D32323]' : ''}`} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: STAFF USERS MANAGEMENT (FULL MONGODB CRUD)                     */}
      {/* ===================================================================== */}
      {activeTab === 'staff' && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-4">
            <div>
              <h3 className="text-sm font-extrabold text-[#0F2B40]">
                Staff Directory &amp; Live Access Control ({filteredStaff.length})
              </h3>
              <p className="text-[11.5px] text-slate-500">
                Create staff logins, reassign roles live, reset passwords, or suspend compromised accounts instantly
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={staffSearch}
                  onChange={(e) => setStaffSearch(e.target.value)}
                  placeholder="Search staff name, email..."
                  className="w-48 rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs focus:border-[#D32323] focus:outline-none"
                />
              </div>
              <select
                value={staffRoleFilter}
                onChange={(e) => setStaffRoleFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#0F2B40]"
              >
                <option value="ALL">All Roles</option>
                {roles.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name} ({r.code})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={openAddStaff}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#D32323] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#A91818]"
              >
                <UserPlus className="h-3.5 w-3.5" /> Add Staff
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="admin-table w-full text-left text-xs">
              <thead>
                <tr>
                  <th>Staff Member</th>
                  <th>Contact &amp; Login Email</th>
                  <th>Assigned Role (Live)</th>
                  <th>Account Status</th>
                  <th>Last Login</th>
                  <th className="text-right">CRUD Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStaff.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-xs text-slate-500">
                      No staff members match your current filter.
                    </td>
                  </tr>
                ) : (
                  filteredStaff.map((u) => {
                    const isSelf = authUser?.id === u._id || authUser?.email === u.email;
                    const active = u.isActive !== false && !u.isBlocked;
                    return (
                      <tr key={u._id}>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                                u.roleCode === 'OWNER' ? 'bg-[#D32323] text-white' : 'bg-[#0F2B40] text-white'
                              }`}
                            >
                              {(u.name || 'S').slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5 font-bold text-[#0F2B40]">
                                <span>{u.name}</span>
                                {isSelf && (
                                  <span className="rounded bg-[#FFF1F1] px-1.5 py-0.5 text-[9.5px] font-extrabold text-[#D32323]">
                                    YOU
                                  </span>
                                )}
                              </div>
                              <div className="text-[10.5px] text-slate-500">
                                {u.isVerified ? '✓ Verified Account' : 'Unverified'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-[#0F2B40]">{u.email || '—'}</div>
                          <div className="text-[11px] text-slate-500">{u.phone || 'No phone'}</div>
                        </td>
                        <td className="px-4 py-3.5">
                          <select
                            value={u.roleCode}
                            disabled={isSelf && !isOwner}
                            onChange={(e) => handleInlineRoleChange(u, e.target.value)}
                            className="rounded-lg border border-slate-200 bg-[#F6F7F9] px-2.5 py-1 text-[11px] font-bold text-[#0F2B40] focus:border-[#D32323] focus:outline-none disabled:opacity-60"
                          >
                            {roles.map((r) => (
                              <option key={r.code} value={r.code} disabled={r.code === 'OWNER' && !isOwner}>
                                {r.name} ({r.code})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => handleToggleStaffActive(u)}
                            className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold disabled:opacity-60 ${
                              active ? 'bg-[#0F2B40] text-white' : 'bg-[#FFF1F1] text-[#D32323] ring-1 ring-[#D32323]/25'
                            }`}
                          >
                            {active ? '● Active' : '○ Suspended'}
                          </button>
                        </td>
                        <td className="px-4 py-3.5 text-[11px] text-slate-500">
                          {u.lastLoginAt
                            ? new Date(u.lastLoginAt).toLocaleString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : 'Never logged in'}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditStaff(u)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#0F2B40] hover:bg-slate-50"
                            >
                              <Pencil className="h-3 w-3" /> Edit
                            </button>
                            {!isSelf && u.roleCode !== 'OWNER' && (
                              <button
                                type="button"
                                onClick={() => handleDeleteStaff(u)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-[#D32323] hover:bg-rose-100"
                              >
                                <Trash2 className="h-3 w-3" /> Delete
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: ROLES DIRECTORY & GRANULAR 39-PERMISSION MATRIX                */}
      {/* ===================================================================== */}
      {activeTab === 'roles' && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left 4 Cols: Role List */}
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3.5 shadow-sm">
              <div>
                <h3 className="text-sm font-extrabold text-[#0F2B40]">System &amp; Custom Roles</h3>
                <p className="text-[11px] text-slate-500">Select a role to configure permissions</p>
              </div>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => setShowCreateRole(true)}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#D32323] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#A91818]"
                >
                  <Plus className="h-3.5 w-3.5" /> New
                </button>
              )}
            </div>

            <div className="space-y-2">
              {roles.map((role) => {
                const isSelected = selectedRole?._id === role._id;
                const staffCount = staffUsers.filter((u) => u.roleCode === role.code).length;
                const permCount = role.permissions?.includes('*')
                  ? ALL_PERMISSION_KEYS.length
                  : (role.permissions || []).length;
                return (
                  <button
                    key={role._id}
                    type="button"
                    onClick={() => setSelectedRoleId(role._id)}
                    className={`w-full rounded-2xl border p-4 text-left transition ${
                      isSelected
                        ? 'border-[#0F2B40] bg-[#0F2B40] text-white shadow-md'
                        : 'border-slate-200 bg-white text-[#0F2B40] hover:border-[#D32323]/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-extrabold">{role.name}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9.5px] font-bold uppercase ${
                              role.isSystem
                                ? isSelected
                                  ? 'bg-[#D32323] text-white'
                                  : 'bg-[#FFF1F1] text-[#D32323]'
                                : isSelected
                                ? 'bg-white/20 text-white'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {role.isSystem ? 'System' : 'Custom'}
                          </span>
                        </div>
                        <div className={`mt-0.5 font-mono text-[10.5px] ${isSelected ? 'text-slate-300' : 'text-slate-400'}`}>
                          {role.code}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isSelected ? 'bg-white/15 text-white' : 'bg-[#F6F7F9] text-[#0F2B40]'
                        }`}
                      >
                        {staffCount} staff
                      </span>
                    </div>
                    <div className={`mt-2 text-[11px] line-clamp-1 ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                      {role.description || 'Role-based permission scope'}
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-[10.5px] font-bold">
                      <span className={isSelected ? 'text-[#ff9c9c]' : 'text-[#D32323]'}>
                        {role.permissions?.includes('*')
                          ? 'Full Wildcard Access (*)'
                          : `${permCount} / ${ALL_PERMISSION_KEYS.length} permissions`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right 8 Cols: Granular Permission Matrix Editor */}
          <div className="lg:col-span-8">
            {selectedRole ? (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-5 py-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-extrabold text-[#0F2B40]">{selectedRole.name}</h3>
                      <span className="rounded bg-[#0F2B40] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                        {selectedRole.code}
                      </span>
                      {roleHasWildcard && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#D32323] px-2.5 py-0.5 text-[10px] font-bold text-white">
                          <Lock className="h-3 w-3" /> Owner Full Control (Protected)
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-slate-500">
                      Toggle granular module permissions below and click Save to enforce immediately across backend APIs
                    </p>
                  </div>

                  {isOwner && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCloneSelectedRole}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#0F2B40] hover:bg-slate-50"
                      >
                        <Copy className="h-3.5 w-3.5" /> Clone
                      </button>
                      {!selectedRole.isSystem && selectedRole.code !== 'OWNER' && (
                        <button
                          type="button"
                          onClick={() => handleDeleteRole(selectedRole)}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-[#D32323] hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </button>
                      )}
                      {!roleHasWildcard && (
                        <button
                          type="button"
                          disabled={savingRole}
                          onClick={handleSaveRolePermissions}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#D32323] px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-[#A91818] disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {savingRole ? 'Saving...' : 'Save Permissions'}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Role Name & Description Inline Edit */}
                {!roleHasWildcard && isOwner && (
                  <div className="grid grid-cols-1 gap-3 border-b border-slate-100 bg-white px-5 py-3.5 sm:grid-cols-2 text-xs">
                    <label className="block">
                      <span className="font-bold text-slate-600">Role Display Name</span>
                      <input
                        value={roleDraftName}
                        onChange={(e) => setRoleDraftName(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F6F7F9] px-3 py-1.5 font-bold text-[#0F2B40] focus:border-[#D32323] focus:bg-white focus:outline-none"
                      />
                    </label>
                    <label className="block">
                      <span className="font-bold text-slate-600">Scope Description</span>
                      <input
                        value={roleDraftDesc}
                        onChange={(e) => setRoleDraftDesc(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F6F7F9] px-3 py-1.5 text-[#0F2B40] focus:border-[#D32323] focus:bg-white focus:outline-none"
                      />
                    </label>
                  </div>
                )}

                {/* 8 Domain Permission Groups */}
                <div className="divide-y divide-slate-100 p-5 space-y-5">
                  {PERMISSION_GROUPS.map((grp, grpIdx) => {
                    const grantedInGroup = roleHasWildcard
                      ? grp.items.length
                      : grp.items.filter((i) => roleDraftPerms.includes(i.key)).length;
                    return (
                      <div key={grp.group} className={grpIdx > 0 ? 'pt-5' : ''}>
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#0F2B40]">
                              {grp.group}
                            </h4>
                            <span className="rounded-full bg-[#F6F7F9] px-2 py-0.5 text-[10px] font-bold text-[#D32323]">
                              {grantedInGroup}/{grp.items.length}
                            </span>
                          </div>
                          {!roleHasWildcard && isOwner && (
                            <div className="flex items-center gap-2 text-[11px] font-bold">
                              <button
                                type="button"
                                onClick={() => toggleGroupPermissions(grp.items, true)}
                                className="text-[#0F2B40] hover:text-[#D32323] hover:underline"
                              >
                                Select All
                              </button>
                              <span className="text-slate-300">|</span>
                              <button
                                type="button"
                                onClick={() => toggleGroupPermissions(grp.items, false)}
                                className="text-slate-500 hover:text-[#D32323] hover:underline"
                              >
                                Clear
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          {grp.items.map((perm) => {
                            const checked = roleHasWildcard || roleDraftPerms.includes(perm.key);
                            return (
                              <button
                                key={perm.key}
                                type="button"
                                disabled={roleHasWildcard || !isOwner}
                                onClick={() => togglePermission(perm.key)}
                                className={`flex items-start justify-between gap-3 rounded-xl border p-3 text-left transition disabled:cursor-default ${
                                  checked
                                    ? 'border-[#0F2B40] bg-[#F9FAFB]'
                                    : 'border-slate-200 bg-white hover:border-slate-300'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-[#0F2B40]">{perm.label}</div>
                                  <div className="mt-0.5 text-[10.5px] text-slate-500 leading-snug">{perm.desc}</div>
                                  <div className="mt-1 font-mono text-[9.5px] text-slate-400">{perm.key}</div>
                                </div>
                                <span
                                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                                    checked
                                      ? 'border-[#D32323] bg-[#D32323] text-white'
                                      : 'border-slate-300 bg-white text-transparent'
                                  }`}
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-xs text-slate-500">
                Select a role from the left directory to view or configure permissions.
              </div>
            )}
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: SENSITIVE APPROVAL WORKFLOWS QUEUE                             */}
      {/* ===================================================================== */}
      {activeTab === 'approvals' && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-4">
            <div>
              <h3 className="text-sm font-extrabold text-[#0F2B40]">
                Governance &amp; Owner Approval Queue ({filteredApprovals.length})
              </h3>
              <p className="text-[11.5px] text-slate-500">
                Price changes &gt;20%, high-value refunds, bulk exports, and sensitive campaigns require Owner sign-off
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-xl border border-slate-200 bg-white p-0.5 text-[11px] font-bold">
                {['ALL', 'PENDING', 'APPROVED', 'REJECTED'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setApprovalFilter(st)}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      approvalFilter === st ? 'bg-[#0F2B40] text-white' : 'text-slate-600 hover:text-[#0F2B40]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowCreateApproval(true)}
                className="inline-flex items-center gap-1 rounded-xl bg-[#D32323] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#A91818]"
              >
                <Plus className="h-3.5 w-3.5" /> New Request
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredApprovals.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500">
                <CheckCircle2 className="mx-auto mb-1.5 h-8 w-8 text-[#0F2B40]" />
                No approval requests in this status right now.
              </div>
            ) : (
              filteredApprovals.map((a) => (
                <div key={a._id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 text-xs">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#0F2B40] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                        {a.type}
                      </span>
                      <span className="font-extrabold text-[#0F2B40]">{a.title}</span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">
                      Requested by <strong className="text-[#0F2B40]">{a.requestedByName || 'Staff'}</strong> · Module:{' '}
                      <code>{a.module}</code> ·{' '}
                      {a.createdAt ? new Date(a.createdAt).toLocaleString('en-IN') : 'Recent'}
                    </div>
                    {a.decisionNote && (
                      <div className="mt-1 text-[11px] font-semibold text-slate-600">
                        Owner Note: &ldquo;{a.decisionNote}&rdquo;
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                        a.status === 'APPROVED'
                          ? 'bg-[#0F2B40] text-white'
                          : a.status === 'REJECTED'
                          ? 'bg-slate-200 text-slate-700'
                          : 'bg-[#D32323] text-white'
                      }`}
                    >
                      {a.status}
                    </span>
                    {isOwner && a.status === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleApprovalDecision(a, 'APPROVED')}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#0F2B40] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800"
                        >
                          <Check className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApprovalDecision(a, 'REJECTED')}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#D32323] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#A91818]"
                        >
                          <X className="h-3.5 w-3.5" /> Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: IMMUTABLE SECURITY & OPERATIONS AUDIT LOG                      */}
      {/* ===================================================================== */}
      {activeTab === 'audit' && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-extrabold text-[#0F2B40]">
                  Immutable Audit Trail ({filteredAudits.length})
                </h3>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#0F2B40] px-2 py-0.5 text-[9.5px] font-bold text-white">
                  <Lock className="h-2.5 w-2.5 text-[#D32323]" /> Read-Only Ledger
                </span>
              </div>
              <p className="text-[11.5px] text-slate-500">
                Every login, role change, price edit, order transition, and media upload is permanently recorded in MongoDB
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Search actor, action, ID..."
                  className="w-48 rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs focus:border-[#D32323] focus:outline-none"
                />
              </div>
              <select
                value={auditModuleFilter}
                onChange={(e) => setAuditModuleFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#0F2B40]"
              >
                {auditModules.map((m) => (
                  <option key={m} value={m}>
                    {m === 'ALL' ? 'All Modules' : m}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={exportAuditCsv}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2B40] px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="admin-table w-full text-left text-xs">
              <thead>
                <tr>
                  <th>Actor &amp; Timestamp</th>
                  <th>Module &amp; Action</th>
                  <th>Entity Ref</th>
                  <th>Change Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAudits.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-xs text-slate-500">
                      No audit events match this filter.
                    </td>
                  </tr>
                ) : (
                  filteredAudits.slice(0, 80).map((log) => (
                    <tr key={log._id}>
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#0F2B40]">
                          {log.actorName || 'System'}{' '}
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-bold text-slate-600">
                            {log.actorRole || 'ADMIN'}
                          </span>
                        </div>
                        <div className="text-[10.5px] text-slate-500">
                          {log.createdAt ? new Date(log.createdAt).toLocaleString('en-IN') : '—'}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded bg-[#FFF1F1] px-2 py-0.5 text-[10.5px] font-extrabold text-[#D32323]">
                          {log.action}
                        </span>
                        <div className="mt-0.5 font-mono text-[10px] text-slate-500">{log.module}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                        {String(log.entityId || '—').slice(0, 24)}
                      </td>
                      <td className="px-4 py-3 max-w-md">
                        {log.previousValue !== undefined && log.previousValue !== null && (
                          <div className="truncate text-[11px] text-slate-400 line-through">
                            {typeof log.previousValue === 'string'
                              ? log.previousValue
                              : JSON.stringify(log.previousValue)}
                          </div>
                        )}
                        <div className="truncate text-[11px] font-semibold text-[#0F2B40]">
                          {typeof log.updatedValue === 'string'
                            ? log.updatedValue
                            : JSON.stringify(log.updatedValue ?? 'Recorded')}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ==================== MODAL: ADD / EDIT STAFF MEMBER ==================== */}
      {staffModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2B40]/60 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleSaveStaff}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-[#0F2B40]">
                  {staffModal.mode === 'add' ? 'Create New Staff Account' : `Edit Staff — ${staffModal.data.name}`}
                </h3>
                <p className="text-[11px] text-slate-500">Backed by MongoDB + bcrypt password hashing</p>
              </div>
              <button type="button" onClick={() => setStaffModal(null)} className="text-slate-400 hover:text-[#0F2B40]">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block">
                <span className="font-bold text-[#0F2B40]">Full Name *</span>
                <input
                  required
                  value={staffModal.data.name}
                  onChange={(e) => setStaffModal({ ...staffModal, data: { ...staffModal.data, name: e.target.value } })}
                  placeholder="e.g. Karthik Reddy"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </label>
              <label className="block">
                <span className="font-bold text-[#0F2B40]">Login Email *</span>
                <input
                  required
                  type="email"
                  disabled={staffModal.mode === 'edit'}
                  value={staffModal.data.email}
                  onChange={(e) => setStaffModal({ ...staffModal, data: { ...staffModal.data, email: e.target.value } })}
                  placeholder="staff@elitenonveg.com"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 disabled:bg-slate-100"
                />
              </label>
              <label className="block">
                <span className="font-bold text-[#0F2B40]">Mobile Number</span>
                <input
                  value={staffModal.data.phone}
                  onChange={(e) => setStaffModal({ ...staffModal, data: { ...staffModal.data, phone: e.target.value } })}
                  placeholder="9848012345"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </label>
              <label className="block">
                <span className="font-bold text-[#0F2B40]">Assign Role *</span>
                <select
                  value={staffModal.data.roleCode}
                  onChange={(e) =>
                    setStaffModal({ ...staffModal, data: { ...staffModal.data, roleCode: e.target.value } })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-bold"
                >
                  {roles.map((r) => (
                    <option key={r.code} value={r.code} disabled={r.code === 'OWNER' && !isOwner}>
                      {r.name} ({r.code})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="font-bold text-[#0F2B40]">
                  {staffModal.mode === 'add' ? 'Initial Password *' : 'Reset Password (leave blank to keep)'}
                </span>
                <input
                  type="password"
                  value={staffModal.data.password}
                  onChange={(e) =>
                    setStaffModal({ ...staffModal, data: { ...staffModal.data, password: e.target.value } })
                  }
                  placeholder={staffModal.mode === 'add' ? 'Min 8 characters' : 'Min 6 characters'}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setStaffModal(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingStaff}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#D32323] px-5 py-2 font-bold text-white hover:bg-[#A91818] disabled:opacity-60"
              >
                <UserCheck className="h-3.5 w-3.5" />
                {savingStaff ? 'Saving...' : staffModal.mode === 'add' ? 'Create Staff' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: CREATE CUSTOM ROLE ==================== */}
      {showCreateRole && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2B40]/60 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleCreateCustomRole}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-[#0F2B40]">Create Custom Staff Role</h3>
                <p className="text-[11px] text-slate-500">Configure granular permissions right after creation</p>
              </div>
              <button type="button" onClick={() => setShowCreateRole(false)} className="text-slate-400 hover:text-[#0F2B40]">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3">
              <label className="block">
                <span className="font-bold text-[#0F2B40]">Role Name *</span>
                <input
                  required
                  value={newRoleDraft.name}
                  onChange={(e) => setNewRoleDraft({ ...newRoleDraft, name: e.target.value })}
                  placeholder="e.g. Butcher Supervisor"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </label>
              <label className="block">
                <span className="font-bold text-[#0F2B40]">Role Code (Optional)</span>
                <input
                  value={newRoleDraft.code}
                  onChange={(e) => setNewRoleDraft({ ...newRoleDraft, code: e.target.value.toUpperCase() })}
                  placeholder="e.g. BUTCHER_SUPERVISOR"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono uppercase"
                />
              </label>
              <label className="block">
                <span className="font-bold text-[#0F2B40]">Description</span>
                <input
                  value={newRoleDraft.description}
                  onChange={(e) => setNewRoleDraft({ ...newRoleDraft, description: e.target.value })}
                  placeholder="What responsibilities this role handles"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowCreateRole(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingRole}
                className="rounded-xl bg-[#D32323] px-5 py-2 font-bold text-white hover:bg-[#A91818] disabled:opacity-60"
              >
                {savingRole ? 'Creating...' : 'Create Role'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: NEW APPROVAL REQUEST ==================== */}
      {showCreateApproval && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2B40]/60 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleCreateApproval}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-extrabold text-[#0F2B40]">Submit Approval Request</h3>
              <button type="button" onClick={() => setShowCreateApproval(false)} className="text-slate-400 hover:text-[#0F2B40]">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3">
              <label className="block">
                <span className="font-bold text-[#0F2B40]">Approval Type</span>
                <select
                  value={newApproval.type}
                  onChange={(e) => setNewApproval({ ...newApproval, type: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-bold"
                >
                  <option value="PRICE_CHANGE">Significant Price Change</option>
                  <option value="HIGH_REFUND">High-Value Refund</option>
                  <option value="BULK_EXPORT">Bulk Customer Export</option>
                  <option value="CAMPAIGN_PUBLISH">Marketing Campaign Publish</option>
                  <option value="STOCK_WRITEOFF">Inventory Wastage Adjustment</option>
                </select>
              </label>
              <label className="block">
                <span className="font-bold text-[#0F2B40]">Request Summary *</span>
                <input
                  required
                  value={newApproval.title}
                  onChange={(e) => setNewApproval({ ...newApproval, title: e.target.value })}
                  placeholder="e.g. Approve 25% Sunday Mutton Promo Price"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowCreateApproval(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#D32323] px-5 py-2 font-bold text-white hover:bg-[#A91818]"
              >
                Submit for Owner Approval
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
