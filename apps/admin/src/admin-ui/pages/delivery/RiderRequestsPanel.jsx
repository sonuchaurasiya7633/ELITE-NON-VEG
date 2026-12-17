'use client';
import React, { useMemo, useState } from 'react';
import { Bike, CheckCircle2, ExternalLink, Eye, FileCheck2, MapPin, Phone, ShieldCheck, User, XCircle } from 'lucide-react';
import { Badge, Button, Card, Chips, Drawer, Empty, SearchBox, TextField } from '../../components/ui';
import { useAdmin } from '../../context/AdminContext';

const STATUS_BADGE = {
  PENDING: { tone: 'amber', label: 'Pending Review' },
  UNDER_REVIEW: { tone: 'blue', label: 'Under Review' },
  APPROVED: { tone: 'green', label: 'Approved' },
  REJECTED: { tone: 'red', label: 'Rejected' },
};

const maskAadhaar = (num) => {
  const digits = String(num || '').replace(/\D/g, '');
  if (digits.length !== 12) return num || '—';
  return `${digits.slice(0, 4)} ${digits.slice(4, 8)} ${digits.slice(8)}`;
};

/** Full KYC review and approval queue for incoming Join Rider applications. */
export default function RiderRequestsPanel() {
  const { riderApps, reviewRiderApp, allowed, refreshLiveData } = useAdmin();
  const [filter, setFilter] = useState('pending');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const canManage = allowed('riders:manage');

  const counts = useMemo(() => {
    const list = riderApps || [];
    return {
      pending: list.filter((a) => ['PENDING', 'UNDER_REVIEW'].includes(a.status)).length,
      approved: list.filter((a) => a.status === 'APPROVED').length,
      rejected: list.filter((a) => a.status === 'REJECTED').length,
      all: list.length,
    };
  }, [riderApps]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (riderApps || []).filter((app) => {
      if (filter === 'pending' && !['PENDING', 'UNDER_REVIEW'].includes(app.status)) return false;
      if (filter === 'approved' && app.status !== 'APPROVED') return false;
      if (filter === 'rejected' && app.status !== 'REJECTED') return false;
      if (!q) return true;
      return `${app.fullName || ''} ${app.phone || ''} ${app.vehicleNumber || ''} ${app.aadhaarNumber || ''} ${app.drivingLicenceNumber || ''} ${app.preferredZone || ''} ${app.pincode || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [riderApps, filter, search]);

  return (
    <div className="space-y-4">
      <Card
        title={`Rider Join Requests (${counts.all})`}
        hint="Verify Profile Photo, Aadhaar Card, Driving License (DL), and Bike Number before approving a rider into the active fleet"
        action={
          <Button small onClick={refreshLiveData}>
            Refresh requests
          </Button>
        }
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Chips
            label="Application status"
            value={filter}
            onChange={setFilter}
            options={[
              ['pending', 'Pending', counts.pending],
              ['approved', 'Approved', counts.approved],
              ['rejected', 'Rejected', counts.rejected],
              ['all', 'All', counts.all],
            ]}
          />
          <SearchBox value={search} onChange={setSearch} placeholder="Search name, phone, bike no., DL..." />
        </div>

        {shown.length === 0 ? (
          <Empty>
            {filter === 'pending'
              ? 'No pending rider applications right now. New applications from the website Join Rider form appear here automatically.'
              : 'No rider applications match your filter.'}
          </Empty>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,43,64,0.04)]">
            <table className="admin-table w-full min-w-[820px] text-left text-[13px]">
              <thead>
                <tr>
                  <th>Applicant</th>
                  <th>Bike / Vehicle</th>
                  <th>Aadhaar &amp; DL</th>
                  <th>Documents</th>
                  <th>Status</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((app) => {
                  const st = STATUS_BADGE[app.status] || STATUS_BADGE.PENDING;
                  const docsCount = [app.profileImageUrl, app.aadhaarDocUrl, app.drivingLicenceDocUrl].filter(Boolean).length;
                  return (
                    <tr key={app._id}>
                      <td>
                        <div className="flex items-center gap-3">
                          {app.profileImageUrl ? (
                            <img
                              src={app.profileImageUrl}
                              alt={app.fullName}
                              className="h-11 w-11 shrink-0 rounded-full border border-slate-200 object-cover shadow-2xs"
                            />
                          ) : (
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-slate-400">
                              <User className="h-5 w-5" />
                            </span>
                          )}
                          <div className="min-w-0">
                            <div className="truncate font-bold text-[#0F2B40]">{app.fullName}</div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                              <span className="inline-flex items-center gap-1">
                                <Phone className="h-3 w-3" /> {app.phone}
                              </span>
                              <span>· {app.preferredZone || app.city || 'Hyderabad'} ({app.pincode})</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="font-bold text-[#0F2B40]">{app.vehicleNumber || '—'}</div>
                        <div className="mt-0.5 text-xs text-slate-500">{app.vehicleType || 'BIKE'}</div>
                      </td>
                      <td>
                        <div className="text-xs font-semibold text-[#0F2B40]">Aadhaar: {maskAadhaar(app.aadhaarNumber)}</div>
                        <div className="mt-0.5 text-xs text-slate-500">DL: {app.drivingLicenceNumber || '—'}</div>
                      </td>
                      <td>
                        <Badge tone={docsCount >= 3 ? 'green' : 'amber'}>
                          {docsCount}/3 KYC Docs
                        </Badge>
                      </td>
                      <td>
                        <Badge tone={st.tone}>{st.label}</Badge>
                      </td>
                      <td className="text-right">
                        <Button
                          small
                          kind={['PENDING', 'UNDER_REVIEW'].includes(app.status) ? 'primary' : 'plain'}
                          icon={Eye}
                          onClick={() => setSelected(app)}
                        >
                          {['PENDING', 'UNDER_REVIEW'].includes(app.status) ? 'Verify & Approve' : 'View Details'}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {selected && (
        <RiderApplicationDrawer
          app={selected}
          canManage={canManage}
          onClose={() => setSelected(null)}
          onReview={async (status, note, password) => {
            const ok = await reviewRiderApp(selected._id, status, note, password);
            if (ok) setSelected(null);
          }}
        />
      )}
    </div>
  );
}

function RiderApplicationDrawer({ app, canManage, onClose, onReview }) {
  const [reviewNote, setReviewNote] = useState(app.reviewNote || '');
  const [riderPassword, setRiderPassword] = useState('Rider@123');
  const [busy, setBusy] = useState(false);

  const isPending = ['PENDING', 'UNDER_REVIEW'].includes(app.status);
  const st = STATUS_BADGE[app.status] || STATUS_BADGE.PENDING;

  const handleAction = async (status) => {
    if (status === 'REJECTED' && !window.confirm(`Reject rider application from ${app.fullName}?`)) return;
    setBusy(true);
    try {
      await onReview(status, reviewNote, status === 'APPROVED' ? riderPassword : '');
    } finally {
      setBusy(false);
    }
  };

  const docCards = [
    { label: 'Profile Photo', url: app.profileImageUrl, sub: app.fullName },
    { label: 'Aadhaar Card Document', url: app.aadhaarDocUrl, sub: `Aadhaar: ${maskAadhaar(app.aadhaarNumber)}` },
    { label: 'Driving License (DL)', url: app.drivingLicenceDocUrl, sub: `DL: ${app.drivingLicenceNumber || '—'}` },
  ];

  return (
    <Drawer
      wide
      title={`Rider KYC: ${app.fullName}`}
      subtitle={`Applied ${app.createdAt ? new Date(app.createdAt).toLocaleString('en-IN') : ''} · ${app.phone}`}
      onClose={onClose}
      footer={
        canManage && isPending ? (
          <>
            <Button onClick={onClose} disabled={busy}>
              Close
            </Button>
            <Button kind="danger" icon={XCircle} busy={busy} onClick={() => handleAction('REJECTED')}>
              Reject Application
            </Button>
            <Button kind="green" icon={CheckCircle2} busy={busy} onClick={() => handleAction('APPROVED')}>
              Approve &amp; Activate Rider
            </Button>
          </>
        ) : (
          <Button onClick={onClose}>Close</Button>
        )
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center gap-3.5">
            {app.profileImageUrl ? (
              <img src={app.profileImageUrl} alt={app.fullName} className="h-16 w-16 rounded-2xl border border-slate-200 object-cover shadow-xs" />
            ) : (
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-400">
                <User className="h-7 w-7" />
              </span>
            )}
            <div>
              <div className="text-base font-extrabold text-[#0F2B40]">{app.fullName}</div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Phone className="h-3.5 w-3.5 text-[#D32323]" /> {app.phone}
                </span>
                {app.email && <span>· {app.email}</span>}
              </div>
              <div className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500">
                <MapPin className="h-3.5 w-3.5" /> {app.address}, {app.city} — {app.pincode}
              </div>
            </div>
          </div>
          <Badge tone={st.tone}>{st.label}</Badge>
        </div>

        {/* Bike & Identity Summary */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <Bike className="h-3.5 w-3.5 text-[#D32323]" /> Bike &amp; Vehicle
            </div>
            <div className="mt-1 text-sm font-extrabold text-[#0F2B40]">{app.vehicleNumber || '—'}</div>
            <div className="text-xs text-slate-500">{app.vehicleType || 'BIKE'} · {app.preferredZone || app.city}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Aadhaar Number
            </div>
            <div className="mt-1 text-sm font-extrabold text-[#0F2B40] tabular-nums">{maskAadhaar(app.aadhaarNumber)}</div>
            <div className="text-xs text-slate-500">{app.aadhaarDocUrl ? 'Document uploaded' : 'Missing document'}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <FileCheck2 className="h-3.5 w-3.5 text-sky-600" /> Driving License (DL)
            </div>
            <div className="mt-1 text-sm font-extrabold text-[#0F2B40]">{app.drivingLicenceNumber || '—'}</div>
            <div className="text-xs text-slate-500">{app.drivingLicenceDocUrl ? 'Document uploaded' : 'Missing document'}</div>
          </div>
        </div>

        {/* Uploaded KYC Document Previews */}
        <div>
          <h3 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-[#0F2B40]">Uploaded KYC Documents (Click to zoom)</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {docCards.map((doc) => (
              <div key={doc.label} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="aspect-[4/3] bg-slate-100">
                  {doc.url ? (
                    <a href={doc.url} target="_blank" rel="noreferrer" className="group relative block h-full w-full">
                      <img src={doc.url} alt={doc.label} className="h-full w-full object-cover transition group-hover:scale-105" />
                      <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#0F2B40]/85 px-2 py-0.5 text-[10px] font-bold text-white">
                        Open <ExternalLink className="h-2.5 w-2.5" />
                      </span>
                    </a>
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs font-semibold text-rose-600">Not uploaded</div>
                  )}
                </div>
                <div className="p-2.5">
                  <div className="text-xs font-bold text-[#0F2B40]">{doc.label}</div>
                  <div className="truncate text-[11px] text-slate-500">{doc.sub}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Review Controls */}
        {canManage && isPending && (
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
            <TextField
              label="Rider App Login Password (for new account)"
              hint="Used when approving to create the rider's login automatically"
              value={riderPassword}
              onChange={setRiderPassword}
            />
            <TextField
              label="Review Note / Rejection Reason (Optional)"
              hint="Saved to audit log and application record"
              value={reviewNote}
              onChange={setReviewNote}
              placeholder="e.g. KYC verified / Blurry DL photo"
            />
          </div>
        )}

        {!isPending && app.reviewNote && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
            <strong className="text-[#0F2B40]">Review Note:</strong> {app.reviewNote}
          </div>
        )}
      </div>
    </Drawer>
  );
}
