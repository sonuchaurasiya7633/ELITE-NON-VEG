'use client';
import React, { useState } from 'react';
import { Pencil, Phone, Plus } from 'lucide-react';
import { Badge, Button, Card, Drawer, Empty, IconButton, rupees, SelectField, TextField, Toggle, useSave } from '../../components/ui';
import { useAdmin } from '../../context/AdminContext';

const VEHICLES = [
  ['BIKE', 'Bike'],
  ['SCOOTER', 'Scooter'],
  ['EV_BIKE', 'Electric bike'],
  ['VAN', 'Van'],
];
const NEW_RIDER = { fullName: '', phone: '', vehicleType: 'BIKE', vehicleNumber: '', drivingLicenceNumber: '' };
const cashOf = (rider) => Math.round((Number(rider.stats?.pendingCodPaise) || 0) / 100);

/** The riders, what they are delivering now and the cash they still have. */
export default function RidersPanel() {
  const { riders, riderApps, orders, allowed, openModule, openOrderInspector, toggleRiderAvailability, reconcileRiderCod } = useAdmin();
  const [editing, setEditing] = useState(null);
  const canEdit = allowed('riders:manage');
  const active = riders.filter((r) => r.isActive !== false);
  const waiting = riderApps.filter((app) => ['PENDING', 'UNDER_REVIEW'].includes(app.status));
  const totalCash = active.reduce((sum, r) => sum + cashOf(r), 0);

  return (
    <div className="space-y-4">
      {waiting.length > 0 && canEdit && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs">
          <div>
            <div className="font-extrabold text-[#0F2B40]">
              {waiting.length} new rider join request{waiting.length === 1 ? '' : 's'} waiting for KYC verification
            </div>
            <div className="text-slate-600">Review Profile Photo, Aadhaar Card, Driving License (DL), and Bike Number before approving.</div>
          </div>
          <Button small kind="primary" onClick={() => openModule('delivery', 'requests')}>
            Open Rider Requests ({waiting.length})
          </Button>
        </div>
      )}

      <Card
        title={`Riders (${active.length})`}
        hint={`Riders have ${rupees(totalCash)} cash of the shop`}
        action={
          canEdit && (
            <Button kind="primary" icon={Plus} onClick={() => setEditing(NEW_RIDER)}>
              Add rider
            </Button>
          )
        }
      >
        {active.length === 0 ? (
          <Empty>No riders yet.</Empty>
        ) : (
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {active.map((rider) => {
              const mine = orders.filter((o) => String(o.riderId) === rider._id && ['Rider Assigned', 'Out for Delivery', 'Delivery Failed'].includes(o.status));
              const cash = cashOf(rider);
              return (
                <li key={rider._id} className="space-y-3 rounded-xl border border-slate-200 p-3.5 text-[13px]">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-[#0F2B40]">{rider.fullName}</div>
                      <a href={`tel:${rider.phone}`} className="inline-flex items-center gap-1 text-xs text-slate-600 hover:underline">
                        <Phone className="h-3 w-3" /> {rider.phone}
                      </a>
                      <div className="text-xs text-slate-500">{rider.vehicleNumber}</div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Toggle
                        label={rider.isAvailable === false ? 'Off duty' : 'On duty'}
                        checked={rider.isAvailable !== false}
                        disabled={!canEdit}
                        onChange={(next) => toggleRiderAvailability(rider._id, next)}
                      />
                      {canEdit && <IconButton icon={Pencil} label={`Change ${rider.fullName}`} onClick={() => setEditing(rider)} />}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs">
                    {mine.length === 0 ? (
                      <span className="text-slate-500">No order right now</span>
                    ) : (
                      <ul className="space-y-1">
                        {mine.map((o) => (
                          <li key={o.id} className="flex items-center justify-between gap-2">
                            <button type="button" onClick={() => openOrderInspector(o.id)} className="truncate font-semibold text-[#0F2B40] hover:underline">
                              {o.id}, {o.customer}
                            </button>
                            <Badge tone={o.status === 'Delivery Failed' ? 'red' : 'blue'}>{o.status === 'Rider Assigned' ? 'Not left yet' : o.status === 'Out for Delivery' ? 'On the way' : 'Failed'}</Badge>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>
                      Cash with rider: <strong className="text-[#0F2B40]">{rupees(cash)}</strong>
                    </span>
                    {canEdit && cash > 0 && (
                      <Button small onClick={() => window.confirm(`Did ${rider.fullName} give you ${rupees(cash)}?`) && reconcileRiderCod(rider._id)}>
                        Cash received
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      {editing && <RiderEditor rider={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function RiderEditor({ rider, onClose }) {
  const { refreshLiveData } = useAdmin();
  const [form, setForm] = useState(() => Object.fromEntries(Object.entries(NEW_RIDER).map(([key, empty]) => [key, rider[key] || empty])));
  const [isDirty, setDirty] = useState(false);
  const [run, busy] = useSave();
  const set = (patch) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const finish = async (res) => {
    if (!res) return;
    await refreshLiveData();
    onClose();
  };
  const save = async (e) => {
    e.preventDefault();
    finish(
      rider._id
        ? await run('PATCH', `/riders/${rider._id}`, form, `${form.fullName} is saved`)
        : await run('POST', '/riders', form, `${form.fullName} is added`)
    );
  };
  const remove = async () => {
    if (window.confirm(`Remove ${rider.fullName}? Old orders keep the name.`)) finish(await run('PATCH', `/riders/${rider._id}`, { isActive: false }, `${rider.fullName} is removed`));
  };

  return (
    <Drawer
      title={rider._id ? rider.fullName : 'Add a rider'}
      isDirty={isDirty && !busy}
      onClose={onClose}
      footer={
        <>
          {rider._id && (
            <Button kind="danger" busy={busy} onClick={remove} className="mr-auto">
              Remove rider
            </Button>
          )}
          <Button kind="primary" type="submit" form="rider-form" busy={busy}>
            {rider._id ? 'Save' : 'Add rider'}
          </Button>
        </>
      }
    >
      <form id="rider-form" onSubmit={save} className="space-y-4">
        <TextField label="Name" value={form.fullName} onChange={(fullName) => set({ fullName })} required autoFocus />
        <TextField label="Mobile number" type="tel" value={form.phone} onChange={(phone) => set({ phone })} required />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Vehicle" value={form.vehicleType} onChange={(vehicleType) => set({ vehicleType })} options={VEHICLES} />
          <TextField label="Vehicle number" value={form.vehicleNumber} onChange={(vehicleNumber) => set({ vehicleNumber })} placeholder="TS09AB1234" required />
        </div>
        <TextField label="Driving licence (optional)" value={form.drivingLicenceNumber} onChange={(drivingLicenceNumber) => set({ drivingLicenceNumber })} />
        {!rider._id && (
          <p className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
            You can give orders to this rider right away. To let the rider use the rider app, also create a login with the role Rider and the same mobile number under Roles, Approvals &amp; Audit.
          </p>
        )}
      </form>
    </Drawer>
  );
}
