import { NotificationModel, PushDeviceModel, UserModel } from '../../database/models/index.js';
import { emitRealtime, emitRealtimeToRooms } from '../../events/socket.js';
import { isFirebaseAdminConfigured, sendFcmPushBatch } from './firebaseService.js';

export type TargetNotificationRole = 'CUSTOMER' | 'RIDER' | 'ADMIN' | 'ALL';

export interface DispatchNotificationInput {
  targetRole: TargetNotificationRole;
  eventType: string;
  title: string;
  body: string;
  url?: string;
  userId?: string;
  riderId?: string;
  phone?: string;
  orderNumber?: string;
  sound?: boolean;
  push?: boolean;
  meta?: Record<string, unknown>;
}

export function normalizePhone10(raw?: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

async function resolvePushTokens(input: DispatchNotificationInput): Promise<string[]> {
  const tokens = new Set<string>();
  const cleanPhone = normalizePhone10(input.phone);

  if (input.targetRole === 'ADMIN') {
    const [staff, adminUsers] = await Promise.all([
      UserModel.find({ roleCode: { $nin: ['CUSTOMER', 'RIDER'] }, isActive: true }).distinct('_id'),
      UserModel.find({ roleCode: { $in: ['OWNER', 'OPERATIONS', 'SALES_CRM_GROWTH'] }, isActive: true })
        .select('fcmTokens communicationPrefs')
        .lean(),
    ]);
    // Only devices registered by a staff login. Older entries without one are skipped.
    const devices = await PushDeviceModel.find({ isActive: true, appRole: 'ADMIN', userId: { $in: staff } })
      .select('token')
      .lean();
    devices.forEach((d) => tokens.add(d.token));
    adminUsers.forEach((u) => {
      if (u.communicationPrefs?.push !== false) (u.fcmTokens || []).forEach((t) => tokens.add(t));
    });
  } else if (input.targetRole === 'RIDER') {
    const deviceOr: Record<string, unknown>[] = [];
    if (input.riderId) deviceOr.push({ riderId: input.riderId });
    if (input.userId) deviceOr.push({ userId: input.userId });
    if (cleanPhone) deviceOr.push({ phone: cleanPhone });
    const deviceFilter =
      deviceOr.length > 0
        ? { isActive: true, appRole: 'RIDER', userId: { $ne: null }, $or: deviceOr }
        : { isActive: true, appRole: 'RIDER', userId: { $ne: null } };
    const [devices, riderUsers] = await Promise.all([
      PushDeviceModel.find(deviceFilter).select('token').lean(),
      input.userId
        ? UserModel.find({ _id: input.userId }).select('fcmTokens communicationPrefs').lean()
        : UserModel.find({ roleCode: 'RIDER', isActive: true }).select('fcmTokens communicationPrefs').lean(),
    ]);
    devices.forEach((d) => tokens.add(d.token));
    riderUsers.forEach((u) => {
      if (u.communicationPrefs?.push !== false) (u.fcmTokens || []).forEach((t) => tokens.add(t));
    });
  } else if (input.targetRole === 'CUSTOMER') {
    const deviceOr: Record<string, unknown>[] = [];
    if (input.userId) deviceOr.push({ userId: input.userId });
    if (cleanPhone) deviceOr.push({ phone: cleanPhone });
    if (input.orderNumber) deviceOr.push({ orderNumbers: input.orderNumber });

    if (deviceOr.length > 0) {
      const devices = await PushDeviceModel.find({ isActive: true, appRole: 'CUSTOMER', $or: deviceOr })
        .select('token')
        .lean();
      devices.forEach((d) => tokens.add(d.token));
    }
    if (input.userId || cleanPhone) {
      const userOr: Record<string, unknown>[] = [];
      if (input.userId) userOr.push({ _id: input.userId });
      if (cleanPhone) userOr.push({ phone: { $regex: `${cleanPhone}$` } });
      const users = await UserModel.find({ $or: userOr }).select('fcmTokens communicationPrefs').lean();
      users.forEach((u) => {
        if (u.communicationPrefs?.push !== false) (u.fcmTokens || []).forEach((t) => tokens.add(t));
      });
    }
  } else {
    // ALL
    const devices = await PushDeviceModel.find({ isActive: true }).select('token').lean();
    devices.forEach((d) => tokens.add(d.token));
  }

  return Array.from(tokens);
}

export async function dispatchNotification(input: DispatchNotificationInput) {
  const cleanPhone = normalizePhone10(input.phone);
  const doc = await NotificationModel.create({
    ...(input.userId ? { userId: input.userId } : {}),
    ...(input.riderId ? { riderId: input.riderId } : {}),
    targetRole: input.targetRole,
    channel: input.push !== false ? 'WEB_PUSH' : 'IN_APP',
    eventType: input.eventType,
    recipient: cleanPhone || input.userId || input.targetRole,
    ...(cleanPhone ? { recipientPhone: cleanPhone } : {}),
    ...(input.orderNumber ? { orderNumber: input.orderNumber } : {}),
    title: input.title,
    body: input.body,
    url: input.url || '/',
    meta: input.meta || {},
    sound: input.sound !== false,
    status: 'QUEUED',
  });

  const realtimePayload = {
    _id: String(doc._id),
    targetRole: doc.targetRole,
    eventType: doc.eventType,
    title: doc.title,
    body: doc.body,
    url: doc.url,
    orderNumber: doc.orderNumber,
    sound: doc.sound,
    meta: doc.meta,
    createdAt: doc.get('createdAt') || new Date().toISOString(),
  };

  let streamCount = 0;
  if (input.targetRole === 'ADMIN') {
    streamCount = emitRealtime('notification:new', realtimePayload, 'admin');
  } else if (input.targetRole === 'RIDER') {
    streamCount = emitRealtimeToRooms(
      'notification:new',
      realtimePayload,
      input.riderId ? [`rider:${input.riderId}`] : ['riders']
    );
  } else if (input.targetRole === 'CUSTOMER') {
    const rooms = [
      input.userId ? `user:${input.userId}` : '',
      cleanPhone ? `phone:${cleanPhone}` : '',
      input.orderNumber ? `order:${input.orderNumber}` : '',
    ].filter(Boolean);
    if (rooms.length > 0) {
      streamCount = emitRealtimeToRooms('notification:new', realtimePayload, rooms);
    }
  } else {
    streamCount = emitRealtime('notification:new', realtimePayload);
  }

  let fcmResult = { sent: 0, failed: 0, invalidTokens: [] as string[] };
  if (input.push !== false && isFirebaseAdminConfigured()) {
    try {
      const tokens = await resolvePushTokens(input);
      if (tokens.length > 0) {
        fcmResult = await sendFcmPushBatch({
          tokens,
          title: input.title,
          body: input.body,
          url: input.url || '/',
          data: {
            eventType: input.eventType,
            orderNumber: input.orderNumber || '',
            notificationId: String(doc._id),
            targetRole: input.targetRole,
          },
        });
        if (fcmResult.invalidTokens.length > 0) {
          await PushDeviceModel.updateMany({ token: { $in: fcmResult.invalidTokens } }, { isActive: false });
          await UserModel.updateMany({}, { $pull: { fcmTokens: { $in: fcmResult.invalidTokens } } });
        }
      }
      doc.status = fcmResult.sent > 0 || streamCount > 0 ? 'SENT' : 'QUEUED';
      await doc.save();
    } catch (err) {
      doc.status = streamCount > 0 ? 'SENT' : 'FAILED';
      doc.errorMessage = err instanceof Error ? err.message : 'Push dispatch error';
      await doc.save();
    }
  } else if (streamCount > 0) {
    doc.status = 'DELIVERED';
    await doc.save();
  }

  return {
    notification: doc,
    streamCount,
    fcm: fcmResult,
  };
}
