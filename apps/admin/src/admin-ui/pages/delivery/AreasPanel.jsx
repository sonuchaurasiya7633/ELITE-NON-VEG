'use client';
import React, { useState } from 'react';
import { Check, MapPin, Pencil, Plus, Search } from 'lucide-react';
import { Badge, Button, Card, Drawer, Empty, inputClass, refreshWebsite, rupees, SelectField, TextField, Toggle, useSave } from '../../components/ui';
import { useAdmin } from '../../context/AdminContext';
import { PIN_NAMES } from '../../data/pincodeNames';

const NEW_AREA = { name: '', fee: 29, minOrder: 199, freeAbove: 499, pins: '' };
const toRupees = (paise) => Math.round((Number(paise) || 0) / 100);
const toPaise = (amount) => Math.max(0, Math.round((Number(amount) || 0) * 100));
const readPins = (text) => [...new Set(String(text).match(/(?<!\d)[1-9]\d{5}(?!\d)/g) || [])];
const pinsOf = (zone) => [
  ...(zone.pincodes || []).map((code) => ({ code, isPaused: false })),
  ...(zone.pausedPincodes || []).map((code) => ({ code, isPaused: true })),
].sort((a, b) => a.code.localeCompare(b.code));

/** Where the shop delivers: areas with a fee, and the PIN codes in each area. Saved at once, live on the website. */
export default function AreasPanel() {
  const { dbDeliveryZones: zones, setDbDeliveryZones, allowed } = useAdmin();
  const [editing, setEditing] = useState(null); // An area, or NEW_AREA
  const [addingTo, setAddingTo] = useState(null); // Area id
  const [openPin, setOpenPin] = useState(null); // PIN code
  const [run, busy] = useSave();
  const canEdit = allowed('delivery:manage');

  /** Puts PIN codes into an area (null: nowhere). The server takes them out of every other area. */
  const placePins = async (pincodes, zone, message, isPaused = false) => {
    const res = await run('POST', '/delivery/pincodes', { pincodes, zoneId: zone?._id || null, isPaused }, message);
    if (!res) return false;
    setDbDeliveryZones(res.data);
    refreshWebsite();
    return true;
  };

  const setActive = async (zone, isActive) => {
    const res = await run('PATCH', `/delivery/zones/${zone._id}`, { isActive }, isActive ? `Delivery to ${zone.name} is on` : `Delivery to ${zone.name} is stopped`);
    if (!res) return;
    setDbDeliveryZones((prev) => prev.map((z) => (z._id === zone._id ? res.data : z)));
    refreshWebsite();
  };

  // A PIN code in two areas uses the older one that is switched on, the same as the website.
  const byRank = [...zones].sort((a, b) => Number(b.isActive !== false) - Number(a.isActive !== false) || String(a.createdAt).localeCompare(String(b.createdAt)));
  const findPin = (code) => {
    for (const zone of byRank) {
      const pin = pinsOf(zone).find((p) => p.code === code);
      if (pin) return { zone, ...pin };
    }
    return null;
  };

  const pin = openPin && findPin(openPin);
  const allPins = zones.flatMap((z) => pinsOf(z).map((p) => p.code));
  const pins = [...new Set(allPins)].map(findPin);
  const liveCount = pins.filter((p) => !p.isPaused && p.zone.isActive !== false).length;
  const pausedCount = pins.length - liveCount;
  const doubles = pins.filter((p) => allPins.indexOf(p.code) !== allPins.lastIndexOf(p.code));

  const cleanUpDoubles = async () => {
    for (const zone of byRank) {
      for (const isPaused of [false, true]) {
        const codes = doubles.filter((p) => p.zone._id === zone._id && p.isPaused === isPaused).map((p) => p.code);
        if (codes.length && !(await placePins(codes, zone, `${zone.name}: cleaned up`, isPaused))) return;
      }
    }
  };

  return (
    <div className="space-y-4">
      <PinCheck zones={zones} findPin={findPin} canEdit={canEdit} busy={busy} onPlace={placePins} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-slate-600">
          <strong className="text-[#0F2B40]">{zones.length}</strong> areas, <strong className="text-[#0F2B40]">{liveCount}</strong> PIN codes get delivery
          {pausedCount > 0 && `, ${pausedCount} are stopped`}
        </p>
        {canEdit && (
          <Button kind="primary" icon={Plus} onClick={() => setEditing(NEW_AREA)}>
            Add area
          </Button>
        )}
      </div>

      {doubles.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
          <span>
            {doubles.length} PIN codes are in two areas: {doubles.map((p) => p.code).join(', ')}. The website uses the fee of the older area.
          </span>
          {canEdit && (
            <Button small busy={busy} onClick={cleanUpDoubles}>
              Keep only the older area
            </Button>
          )}
        </div>
      )}

      {zones.length === 0 && <Empty>No delivery area yet. Customers cannot order until you add one.</Empty>}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        {zones.map((zone) => {
          const isActive = zone.isActive !== false;
          return (
            <section key={zone._id} aria-label={zone.name} className={`rounded-xl border bg-white p-4 shadow-sm ${isActive ? 'border-slate-200' : 'border-amber-300 bg-amber-50/40'}`}>
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-[15px] font-bold text-[#0F2B40]">{zone.name}</h3>
                <Toggle label={isActive ? 'Delivering' : 'Stopped'} checked={isActive} disabled={!canEdit || busy} onChange={(next) => setActive(zone, next)} />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px] text-slate-600">
                <span>
                  Fee <strong className="text-[#0F2B40]">{rupees(toRupees(zone.deliveryFeePaise))}</strong>
                </span>
                <span>
                  Free from <strong className="text-[#0F2B40]">{rupees(toRupees(zone.freeDeliveryAbovePaise))}</strong>
                </span>
                <span>
                  Smallest order <strong className="text-[#0F2B40]">{rupees(toRupees(zone.minOrderPaise))}</strong>
                </span>
                {canEdit && (
                  <Button small icon={Pencil} onClick={() => setEditing(zone)}>
                    Change
                  </Button>
                )}
              </div>
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {pinsOf(zone).map((p) => (
                  <li key={p.code}>
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => setOpenPin(p.code)}
                      className={`rounded-lg border px-2 py-1 text-left text-xs transition enabled:hover:border-slate-400 ${
                        p.isPaused ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span className="font-bold">{p.code}</span>
                      {p.isPaused && ' (stopped)'}
                      <span className="block max-w-40 truncate text-[11px] text-slate-500">{PIN_NAMES[p.code] || 'Hyderabad'}</span>
                    </button>
                  </li>
                ))}
                {canEdit && (
                  <li>
                    <Button small icon={Plus} onClick={() => setAddingTo(zone._id)} className="h-full border-dashed">
                      Add PIN codes
                    </Button>
                  </li>
                )}
              </ul>
            </section>
          );
        })}
      </div>

      {editing && <AreaEditor area={editing} onClose={() => setEditing(null)} />}
      {addingTo && <AddPins zone={zones.find((z) => z._id === addingTo)} findPin={findPin} busy={busy} onPlace={placePins} onClose={() => setAddingTo(null)} />}
      {pin && (
        <Drawer title={`PIN code ${pin.code}`} subtitle={PIN_NAMES[pin.code]} onClose={() => setOpenPin(null)}>
          <div className="space-y-5 text-[13px]">
            <Toggle
              label="Deliver to this PIN code"
              hint="Switch it off for a while, e.g. for rain or a festival. Nothing else changes."
              checked={!pin.isPaused}
              disabled={busy}
              onChange={(next) => placePins([pin.code], pin.zone, `${pin.code}: delivery is ${next ? 'on' : 'stopped'}`, !next)}
            />
            {pin.zone.isActive === false && <p className="rounded-lg bg-amber-50 p-3 text-amber-900">The whole area {pin.zone.name} is stopped right now.</p>}
            <SelectField
              label="Area"
              hint="The delivery fee of this area is used"
              value={pin.zone._id}
              onChange={(id) => {
                const zone = zones.find((z) => z._id === id);
                placePins([pin.code], zone, `${pin.code} is now in ${zone.name}`, pin.isPaused);
              }}
              options={zones.map((z) => [z._id, z.name])}
            />
            <Button
              kind="danger"
              busy={busy}
              onClick={async () => {
                if (window.confirm(`Remove ${pin.code}? Customers there cannot order any more.`) && (await placePins([pin.code], null, `${pin.code} is removed`))) setOpenPin(null);
              }}
            >
              Remove this PIN code
            </Button>
          </div>
        </Drawer>
      )}
    </div>
  );
}

/** Name and prices of an area. A new area can get its PIN codes here too. */
function AreaEditor({ area, onClose }) {
  const { setDbDeliveryZones } = useAdmin();
  const isNew = !area._id;
  const [form, setForm] = useState(
    isNew
      ? area
      : { name: area.name, fee: toRupees(area.deliveryFeePaise), minOrder: toRupees(area.minOrderPaise), freeAbove: toRupees(area.freeDeliveryAbovePaise) }
  );
  const [isDirty, setDirty] = useState(false);
  const [run, busy] = useSave();
  const set = (patch) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };
  const pins = readPins(form.pins);

  const save = async (e) => {
    e.preventDefault();
    const body = {
      name: form.name,
      deliveryFeePaise: toPaise(form.fee),
      minOrderPaise: toPaise(form.minOrder),
      freeDeliveryAbovePaise: toPaise(form.freeAbove),
    };
    const res = isNew
      ? await run('POST', '/delivery/zones', { ...body, pincodes: pins }, `${form.name} is added`)
      : await run('PATCH', `/delivery/zones/${area._id}`, body, `${form.name} is saved`);
    if (!res) return;
    setDbDeliveryZones((prev) => (isNew ? [...prev, res.data] : prev.map((z) => (z._id === area._id ? res.data : z))));
    refreshWebsite();
    onClose();
  };
  const remove = async () => {
    const count = pinsOf(area).length;
    if (!window.confirm(`Delete ${area.name} and its ${count} PIN code${count === 1 ? '' : 's'}? Customers there cannot order any more. To stop for a while only, use the switch.`)) return;
    if (!(await run('DELETE', `/delivery/zones/${area._id}`, undefined, `${area.name} is deleted`))) return;
    setDbDeliveryZones((prev) => prev.filter((z) => z._id !== area._id));
    refreshWebsite();
    onClose();
  };

  return (
    <Drawer
      title={isNew ? 'Add an area' : area.name}
      isDirty={isDirty && !busy}
      onClose={onClose}
      footer={
        <>
          {!isNew && (
            <Button kind="danger" busy={busy} onClick={remove} className="mr-auto">
              Delete area
            </Button>
          )}
          <Button kind="primary" type="submit" form="area-form" icon={Check} busy={busy}>
            {isNew ? 'Add area' : 'Save'}
          </Button>
        </>
      }
    >
      <form id="area-form" onSubmit={save} className="space-y-4">
        <TextField label="Name of the area" value={form.name} onChange={(name) => set({ name })} placeholder="Kukatpally and Miyapur" required autoFocus />
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="Delivery fee ₹" type="number" min="0" value={form.fee} onChange={(fee) => set({ fee })} />
          <TextField label="Free delivery from ₹" hint="0: always free" type="number" min="0" value={form.freeAbove} onChange={(freeAbove) => set({ freeAbove })} />
          <TextField label="Smallest order ₹" hint="0: no limit" type="number" min="0" value={form.minOrder} onChange={(minOrder) => set({ minOrder })} />
        </div>
        {isNew && (
          <TextField
            label="PIN codes"
            hint={pins.length ? `${pins.length} found: ${pins.map((code) => PIN_NAMES[code] || code).join(', ')}` : 'You can also add them later from a list'}
            rows={3}
            value={form.pins}
            onChange={(text) => set({ pins: text })}
            placeholder="500072, 500049"
          />
        )}
      </form>
    </Drawer>
  );
}

/** "Do we deliver there?" for a customer on the phone, with one button to start delivering. */
function PinCheck({ zones, findPin, canEdit, busy, onPlace }) {
  const [code, setCode] = useState('');
  const [zoneId, setZoneId] = useState('');
  const isComplete = code.length === 6;
  const found = isComplete && findPin(code);
  const isLive = found && !found.isPaused && found.zone.isActive !== false;
  const target = zones.find((z) => z._id === zoneId) || zones[0];

  return (
    <Card title="Do we deliver there?" hint="Type the PIN code of a customer">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-44">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
            placeholder="500033"
            aria-label="PIN code to check"
            className={`${inputClass} pl-9 font-bold tracking-wider`}
          />
        </div>
        <div className="text-[13px]" role="status">
          {found && (
            <span className="flex flex-wrap items-center gap-2">
              <Badge tone={isLive ? 'green' : 'amber'}>{isLive ? 'Yes' : 'Stopped right now'}</Badge>
              {PIN_NAMES[code] && `${PIN_NAMES[code]}, `}
              {found.zone.name}: fee {rupees(toRupees(found.zone.deliveryFeePaise))}, free from {rupees(toRupees(found.zone.freeDeliveryAbovePaise))}
            </span>
          )}
          {isComplete && !found && (
            <span className="flex flex-wrap items-center gap-2">
              <Badge tone="red">No</Badge>
              {PIN_NAMES[code] || 'Not in any area'}
              {canEdit && target && (
                <>
                  <select value={target._id} onChange={(e) => setZoneId(e.target.value)} aria-label="Area for this PIN code" className={`${inputClass} !w-auto !py-1.5`}>
                    {zones.map((z) => (
                      <option key={z._id} value={z._id}>
                        {z.name}
                      </option>
                    ))}
                  </select>
                  <Button small kind="primary" icon={MapPin} busy={busy} onClick={() => onPlace([code], target, `${code} is added to ${target.name}`)}>
                    Deliver there
                  </Button>
                </>
              )}
            </span>
          )}
        </div>
      </div>
    </Card>
  );
}

/** Choose known PIN codes from a list, or paste any. */
function AddPins({ zone, findPin, busy, onPlace, onClose }) {
  const [text, setText] = useState('');
  const typed = readPins(text);
  const [chosen, setChosen] = useState([]);
  const query = typed.length ? '' : text.trim().toLowerCase();
  const free = Object.entries(PIN_NAMES).filter(([code, name]) => !findPin(code) && (!query || `${code} ${name}`.toLowerCase().includes(query)));
  const all = [...new Set([...chosen, ...typed])].filter((code) => findPin(code)?.zone._id !== zone._id);
  const moving = all.filter((code) => findPin(code));

  const toggle = (code) => setChosen((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]));
  const save = async () => {
    if (await onPlace(all, zone, `${all.length} PIN code${all.length > 1 ? 's' : ''} added to ${zone.name}`)) onClose();
  };

  return (
    <Drawer
      title={`Add PIN codes to ${zone.name}`}
      onClose={onClose}
      isDirty={all.length > 0 && !busy}
      footer={
        <Button kind="primary" busy={busy} disabled={all.length === 0} onClick={save}>
          Add {all.length || ''} PIN code{all.length === 1 ? '' : 's'}
        </Button>
      }
    >
      <div className="space-y-4">
        <TextField label="Find an area, or paste PIN codes" value={text} onChange={setText} placeholder="Kukatpally, or 500072, 500085" autoFocus />
        {moving.length > 0 && (
          <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
            {moving.map((code) => `${code} (now ${findPin(code).zone.name})`).join(', ')} will move to this area.
          </p>
        )}
        <div>
          <h3 className="mb-2 text-xs font-semibold text-slate-700">Hyderabad PIN codes that are in no area yet</h3>
          {free.length === 0 ? (
            <p className="text-xs text-slate-500">{query ? 'Nothing found.' : 'All known PIN codes are in an area.'}</p>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {free.map(([code, name]) => (
                <li key={code}>
                  <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-[13px] hover:bg-slate-50">
                    <input type="checkbox" checked={chosen.includes(code)} onChange={() => toggle(code)} className="h-4 w-4 accent-[#D32323]" />
                    <strong className="text-[#0F2B40]">{code}</strong>
                    <span className="text-slate-600">{name}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Drawer>
  );
}
