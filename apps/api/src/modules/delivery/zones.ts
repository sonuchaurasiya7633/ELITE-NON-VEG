import { Router } from 'express';
import { z } from 'zod';
import { DeliverySlotModel, DeliveryZoneModel } from '../../database/models/index.js';
import { requireAuth, requirePermission } from '../../middlewares/auth.js';
import { recordAudit } from '../../middlewares/audit.js';
import { AppError, asyncHandler } from '../../middlewares/errorHandler.js';
import { validateBody } from '../../middlewares/validate.js';

/** Delivery areas: a name, a fee and the PIN codes that belong to it. The website reads them live. */
export const deliveryRouter = Router();

const pinList = z.array(z.string().regex(/^[1-9]\d{5}$/, 'A PIN code has 6 digits')).max(300);
const paise = z.number().int().min(0).max(10_000_000);
const zoneFields = {
  name: z.string().trim().min(2, 'Enter a name for the area').max(80),
  city: z.string().trim().min(2).max(60),
  pincodes: pinList,
  pausedPincodes: pinList,
  deliveryFeePaise: paise,
  minOrderPaise: paise,
  freeDeliveryAbovePaise: paise,
  isActive: z.boolean(),
};
const createSchema = z.object({ ...zoneFields, city: zoneFields.city.default('Hyderabad'), pausedPincodes: pinList.default([]) }).partial({
  deliveryFeePaise: true,
  minOrderPaise: true,
  freeDeliveryAbovePaise: true,
  isActive: true,
});
const updateSchema = z.object(zoneFields).partial();

/** A PIN code must be in one area only, otherwise nobody knows which fee applies. */
async function checkPinsAreFree(pins: string[], ownZoneId?: string) {
  if (pins.length === 0) return;
  const other = await DeliveryZoneModel.findOne({
    ...(ownZoneId ? { _id: { $ne: ownZoneId } } : {}),
    $or: [{ pincodes: { $in: pins } }, { pausedPincodes: { $in: pins } }],
  }).lean();
  if (!other) return;
  const taken = pins.filter((pin) => other.pincodes.includes(pin) || other.pausedPincodes.includes(pin));
  throw new AppError(`${taken.join(', ')} already belongs to ${other.name}`, 409);
}

const manage = [requireAuth, requirePermission('delivery:manage')];

deliveryRouter.get(
  '/check-pincode/:pincode',
  asyncHandler(async (req, res) => {
    const zone = await DeliveryZoneModel.findOne({ pincodes: req.params.pincode, isActive: true }).lean();
    if (!zone) {
      res.json({ success: true, data: { serviceable: false, message: 'Currently not serviceable in this pincode' } });
      return;
    }
    const slots = await DeliverySlotModel.find({ isActive: true, isBlocked: false }).sort({ startTime: 1 }).lean();
    res.json({ success: true, data: { serviceable: true, zone, slots } });
  })
);

deliveryRouter.get(
  '/zones',
  asyncHandler(async (_req, res) => {
    const zones = await DeliveryZoneModel.find().sort({ city: 1, name: 1 }).lean();
    res.json({ success: true, data: zones });
  })
);

deliveryRouter.post(
  '/zones',
  ...manage,
  validateBody(createSchema),
  asyncHandler(async (req, res) => {
    await checkPinsAreFree([...req.body.pincodes, ...req.body.pausedPincodes]);
    const zone = await DeliveryZoneModel.create(req.body);
    await recordAudit({ req, action: 'ZONE_CREATE', module: 'delivery', entityId: String(zone._id), updatedValue: zone.name });
    res.status(201).json({ success: true, data: zone });
  })
);

deliveryRouter.patch(
  '/zones/:id',
  ...manage,
  validateBody(updateSchema),
  asyncHandler(async (req, res) => {
    const before = await DeliveryZoneModel.findById(req.params.id).lean();
    if (!before) throw new AppError('Delivery zone not found', 404);
    const known = new Set([...before.pincodes, ...before.pausedPincodes]);
    const added = [...(req.body.pincodes || []), ...(req.body.pausedPincodes || [])].filter((pin: string) => !known.has(pin));
    await checkPinsAreFree(added, String(before._id));
    const zone = await DeliveryZoneModel.findByIdAndUpdate(req.params.id, req.body, { new: true }).lean();
    await recordAudit({ req, action: 'ZONE_UPDATE', module: 'delivery', entityId: String(req.params.id), updatedValue: zone!.name });
    res.json({ success: true, data: zone });
  })
);

deliveryRouter.delete(
  '/zones/:id',
  ...manage,
  asyncHandler(async (req, res) => {
    const zone = await DeliveryZoneModel.findByIdAndDelete(req.params.id).lean();
    if (!zone) throw new AppError('Delivery zone not found', 404);
    await recordAudit({
      req,
      action: 'ZONE_DELETE',
      module: 'delivery',
      entityId: String(req.params.id),
      previousValue: { name: zone.name, pincodes: zone.pincodes },
    });
    res.json({ success: true, message: `${zone.name} is deleted` });
  })
);

const pincodeSchema = z.object({
  pincodes: pinList.min(1, 'Enter a PIN code'),
  /** null: these PIN codes are not delivered any more. */
  zoneId: z.string().regex(/^[0-9a-f]{24}$/i).nullable(),
  isPaused: z.boolean().default(false),
});

// POST /api/v1/delivery/pincodes — puts PIN codes into an area: adds, moves, pauses, resumes or removes them
deliveryRouter.post(
  '/pincodes',
  ...manage,
  validateBody(pincodeSchema),
  asyncHandler(async (req, res) => {
    const { zoneId, isPaused } = req.body as z.infer<typeof pincodeSchema>;
    const pins = [...new Set(req.body.pincodes as string[])];
    const zone = zoneId ? await DeliveryZoneModel.findById(zoneId).lean() : null;
    if (zoneId && !zone) throw new AppError('Delivery zone not found', 404);

    // The new place first: if the second step fails the PIN is in two areas for a moment, but never lost.
    if (zone) {
      await DeliveryZoneModel.updateOne(
        { _id: zone._id },
        isPaused
          ? { $addToSet: { pausedPincodes: { $each: pins } }, $pull: { pincodes: { $in: pins } } }
          : { $addToSet: { pincodes: { $each: pins } }, $pull: { pausedPincodes: { $in: pins } } }
      );
    }
    await DeliveryZoneModel.updateMany(zone ? { _id: { $ne: zone._id } } : {}, {
      $pull: { pincodes: { $in: pins }, pausedPincodes: { $in: pins } },
    });
    await recordAudit({
      req,
      action: 'PINCODE_UPDATE',
      module: 'delivery',
      entityId: zoneId || undefined,
      updatedValue: `${pins.join(', ')} → ${zone ? `${zone.name}${isPaused ? ' (paused)' : ''}` : 'no delivery'}`,
    });
    res.json({ success: true, data: await DeliveryZoneModel.find().sort({ city: 1, name: 1 }).lean() });
  })
);

deliveryRouter.get(
  '/slots',
  asyncHandler(async (_req, res) => {
    const slots = await DeliverySlotModel.find().sort({ startTime: 1 }).lean();
    res.json({ success: true, data: slots });
  })
);

deliveryRouter.post(
  '/slots',
  ...manage,
  asyncHandler(async (req, res) => {
    const slot = await DeliverySlotModel.create(req.body);
    res.status(201).json({ success: true, data: slot });
  })
);
