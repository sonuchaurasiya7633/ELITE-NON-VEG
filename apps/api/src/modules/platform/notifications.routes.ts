import crypto from 'node:crypto';
import { Router, type Request } from 'express';
import mongoose from 'mongoose';
import { NotificationModel, PushDeviceModel, RiderModel, UserModel } from '../../database/models/index.js';
import { findActiveRider, getRealtimeStats, subscribeSseClient } from '../../events/socket.js';
import {
  authenticateAccessToken,
  isStaffRole,
  optionalAuth,
  requireAuth,
  requirePermission,
} from '../../middlewares/auth.js';
import { recordAudit } from '../../middlewares/audit.js';
import { AppError, asyncHandler } from '../../middlewares/errorHandler.js';
import {
  getFirebaseAccessToken,
  getPublicFirebaseConfig,
  isFirebaseAdminConfigured,
} from './firebaseService.js';
import { verifiedOrderNumbers } from '../operations/orderAccess.js';
import { dispatchNotification, normalizePhone10 } from './notificationDispatch.js';

export const notificationsRouter = Router();

/** What a customer may mark as read: alerts for their own login, plus orders they hold a token for. */
function ownNotificationConditions(req: Request, orderRefs: unknown): Record<string, unknown>[] {
  const phone = normalizePhone10(req.user?.phone);
  const orderNumbers = verifiedOrderNumbers(orderRefs);
  return [
    ...(req.user ? [{ userId: req.user.id }] : []),
    ...(phone ? [{ recipientPhone: phone }] : []),
    ...(orderNumbers.length ? [{ orderNumber: { $in: orderNumbers } }] : []),
  ];
}

// GET /api/v1/notifications/firebase-config — Safe public Firebase Web + GA4 config
notificationsRouter.get('/firebase-config', (_req, res) => {
  res.json({
    success: true,
    data: {
      ...getPublicFirebaseConfig(),
      adminConfigured: isFirebaseAdminConfigured(),
    },
  });
});

// GET /api/v1/notifications/stream — Production Server-Sent Events (SSE) realtime channel
// Rooms come from the login (or order tokens for guests). ?role= only picks which app is connecting.
notificationsRouter.get('/stream', async (req, res) => {
  const requestedRole = String(req.query.role || 'customer').toLowerCase();
  const rawToken =
    (req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : '') ||
    String(req.query.token || '');
  const rooms = new Set<string>(['all']);

  try {
    const user = await authenticateAccessToken(rawToken);
    const rider = user && requestedRole === 'rider' ? await findActiveRider(user) : null;

    if (requestedRole === 'admin') {
      if (!user || !isStaffRole(user.roleCode)) {
        res.status(401).json({ success: false, message: 'Admin authentication required' });
        return;
      }
      rooms.add('admin');
    } else if (requestedRole === 'rider') {
      if (!user || (!rider && !isStaffRole(user.roleCode))) {
        res.status(401).json({ success: false, message: 'Rider authentication required' });
        return;
      }
      rooms.add('riders');
      if (rider) rooms.add(`rider:${String(rider._id)}`);
    } else {
      if (user) rooms.add(`user:${user.id}`);
      const ownPhone = normalizePhone10(user?.phone);
      if (ownPhone) rooms.add(`phone:${ownPhone}`);
      for (const orderNumber of verifiedOrderNumbers(req.query.orders)) rooms.add(`order:${orderNumber}`);
    }
  } catch {
    res.status(503).json({ success: false, message: 'Live updates are temporarily unavailable' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const clientId = crypto.randomUUID();
  const unsubscribe = subscribeSseClient(clientId, res, Array.from(rooms));

  res.write(
    `event: connected\ndata: ${JSON.stringify({
      clientId,
      rooms: Array.from(rooms),
      connectedAt: new Date().toISOString(),
    })}\n\n`
  );

  const heartbeat = setInterval(() => {
    try {
      res.write(`event: ping\ndata: ${JSON.stringify({ ts: Date.now() })}\n\n`);
    } catch {
      clearInterval(heartbeat);
      unsubscribe();
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(heartbeat);
    unsubscribe();
  });
});

// POST /api/v1/notifications/register-token — Subscribe a Customer / Rider / Admin FCM push token
notificationsRouter.post(
  '/register-token',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const token = String(req.body?.token || '').trim();
    const rawPlatform = String(req.body?.platform || 'WEB').toUpperCase();
    const platform = ['WEB', 'ANDROID', 'IOS'].includes(rawPlatform) ? rawPlatform : 'WEB';
    const requestedRole = String(req.body?.appRole || 'CUSTOMER').toUpperCase();
    const appRole = ['CUSTOMER', 'RIDER', 'ADMIN'].includes(requestedRole) ? requestedRole : 'CUSTOMER';
    const topics = Array.isArray(req.body?.topics) && req.body.topics.length ? req.body.topics.map(String) : ['all', 'offers'];
    // Whose alerts this device receives depends on the login, not on ids or phone numbers in the request.
    const phone = normalizePhone10(req.user?.phone);
    const orderNumbers = verifiedOrderNumbers(req.body?.orderNumbers, 20);

    if (!token || token.length < 20) {
      throw new AppError('Valid FCM token is required', 400);
    }

    const userId = req.user?.id || undefined;
    const isStaff = isStaffRole(req.user?.roleCode);
    if (appRole === 'ADMIN' && !isStaff) throw new AppError('Admin authentication required', 401);
    const rider = appRole === 'RIDER' && req.user ? await findActiveRider(req.user) : null;
    if (appRole === 'RIDER' && !rider && !isStaff) throw new AppError('Rider authentication required', 401);
    const riderId = rider ? String(rider._id) : undefined;

    await PushDeviceModel.findOneAndUpdate(
      { token },
      {
        token,
        ...(userId ? { userId } : {}),
        ...(riderId ? { riderId } : {}),
        appRole,
        ...(phone ? { phone } : {}),
        ...(orderNumbers.length > 0 ? { $addToSet: { orderNumbers: { $each: orderNumbers } } } : {}),
        platform,
        userAgent: String(req.headers['user-agent'] || '').slice(0, 240),
        topics,
        isActive: true,
        lastSeenAt: new Date(),
      },
      { upsert: true, new: true }
    );

    if (userId) {
      await UserModel.updateOne(
        { _id: userId },
        {
          $addToSet: { fcmTokens: token },
          $set: { 'communicationPrefs.push': true },
        }
      );
    }

    res.status(201).json({
      success: true,
      message: `Push alerts enabled for ${appRole.toLowerCase()}`,
      data: { subscribed: true, platform, appRole },
    });
  })
);

// DELETE /api/v1/notifications/unregister-token
notificationsRouter.delete(
  '/unregister-token',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const token = String(req.body?.token || req.query?.token || '').trim();
    if (!token) throw new AppError('FCM token is required', 400);

    await PushDeviceModel.updateOne({ token }, { isActive: false });
    if (req.user?.id) {
      await UserModel.updateOne({ _id: req.user.id }, { $pull: { fcmTokens: token } });
    }

    res.json({ success: true, message: 'Push token unregistered' });
  })
);

// GET /api/v1/notifications/feed — Role-aware persistent notification inbox (Admin, Rider, Customer)
notificationsRouter.get(
  '/feed',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const roleParam = String(req.query.role || (req.user?.roleCode === 'RIDER' ? 'rider' : req.user && req.user.roleCode !== 'CUSTOMER' ? 'admin' : 'customer')).toLowerCase();
    let filter: Record<string, unknown> = { targetRole: 'ALL' };

    if (roleParam === 'admin') {
      if (!isStaffRole(req.user?.roleCode)) throw new AppError('Admin authentication required', 401);
      filter = { targetRole: { $in: ['ADMIN', 'ALL'] } };
    } else if (roleParam === 'rider') {
      const rider = req.user ? await findActiveRider(req.user) : null;
      if (!rider && !isStaffRole(req.user?.roleCode)) throw new AppError('Rider authentication required', 401);
      filter = rider?._id
        ? {
            $or: [
              { targetRole: 'RIDER', riderId: rider._id },
              { targetRole: 'RIDER', riderId: { $exists: false } },
              { targetRole: 'ALL' },
            ],
          }
        : { targetRole: { $in: ['RIDER', 'ALL'] } };
    } else {
      const orConditions: Record<string, unknown>[] = [{ targetRole: 'ALL' }];
      if (req.user?.id) orConditions.push({ targetRole: 'CUSTOMER', userId: req.user.id });
      const cleanPhone = normalizePhone10(req.user?.phone);
      if (cleanPhone) orConditions.push({ targetRole: 'CUSTOMER', recipientPhone: cleanPhone });
      const orderList = verifiedOrderNumbers(req.query.orders);
      if (orderList.length > 0) orConditions.push({ targetRole: 'CUSTOMER', orderNumber: { $in: orderList } });
      filter = { $or: orConditions };
    }

    const notifications = await NotificationModel.find(filter).sort({ createdAt: -1 }).limit(45).lean();
    const unreadCount = notifications.filter((n) => !n.readAt).length;

    res.json({
      success: true,
      data: {
        notifications,
        unreadCount,
        ...(isStaffRole(req.user?.roleCode) ? { realtime: getRealtimeStats() } : {}),
      },
    });
  })
);

// PATCH /api/v1/notifications/:id/read — Mark single notification read
notificationsRouter.patch(
  '/:id/read',
  optionalAuth,
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) throw new AppError('Notification not found', 404);
    const filter: Record<string, unknown> = { _id: req.params.id };
    if (!isStaffRole(req.user?.roleCode)) {
      const own = ownNotificationConditions(req, req.body?.orders);
      const rider = req.user ? await findActiveRider(req.user) : null;
      if (rider) own.push({ riderId: rider._id }, { targetRole: 'RIDER', riderId: null });
      if (!own.length) throw new AppError('Please sign in first', 401);
      filter.$or = own;
    }
    await NotificationModel.updateOne(filter, { $set: { readAt: new Date(), status: 'READ' } });
    res.json({ success: true });
  })
);

// POST /api/v1/notifications/read-all — Mark role notifications as read
notificationsRouter.post(
  '/read-all',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const role = String(req.body?.role || 'customer').toUpperCase();
    const filter: Record<string, unknown> = { readAt: null };
    if (role === 'ADMIN' && isStaffRole(req.user?.roleCode)) {
      filter.targetRole = { $in: ['ADMIN', 'ALL'] };
    } else if (role === 'RIDER' && req.user && (isStaffRole(req.user.roleCode) || (await findActiveRider(req.user)))) {
      filter.targetRole = { $in: ['RIDER', 'ALL'] };
    } else {
      const orList = ownNotificationConditions(req, req.body?.orders);
      if (!orList.length) {
        res.json({ success: true, modified: 0 });
        return;
      }
      filter.$or = orList;
    }
    const upd = await NotificationModel.updateMany(filter, { $set: { readAt: new Date(), status: 'READ' } });
    res.json({ success: true, modified: upd.modifiedCount });
  })
);

// GET /api/v1/notifications — Legacy Admin notification logs & device breakdown
notificationsRouter.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const isAdmin = isStaffRole(req.user!.roleCode);
    const query = isAdmin ? {} : { userId: req.user!.id };
    const [notifications, totalDevices, customerDevices, riderDevices, adminDevices] = await Promise.all([
      NotificationModel.find(query).sort({ createdAt: -1 }).limit(80).lean(),
      isAdmin ? PushDeviceModel.countDocuments({ isActive: true }) : Promise.resolve(0),
      isAdmin ? PushDeviceModel.countDocuments({ isActive: true, appRole: 'CUSTOMER' }) : Promise.resolve(0),
      isAdmin ? PushDeviceModel.countDocuments({ isActive: true, appRole: 'RIDER' }) : Promise.resolve(0),
      isAdmin ? PushDeviceModel.countDocuments({ isActive: true, appRole: 'ADMIN' }) : Promise.resolve(0),
    ]);

    res.json({
      success: true,
      data: {
        notifications,
        activeDevices: totalDevices,
        devicesByRole: { customer: customerDevices, rider: riderDevices, admin: adminDevices },
        fcmConfigured: isFirebaseAdminConfigured(),
        realtime: getRealtimeStats(),
      },
    });
  })
);

// POST /api/v1/notifications/broadcast — Admin live Push + Realtime broadcast to Customer, Rider, or All
notificationsRouter.post(
  '/broadcast',
  requireAuth,
  requirePermission('marketing:manage'),
  asyncHandler(async (req, res) => {
    const { title, body, url = '/', targetRole = 'CUSTOMER' } = req.body || {};
    if (!title || !body) {
      throw new AppError('Notification title and body are required', 400);
    }
    const cleanRole = ['CUSTOMER', 'RIDER', 'ADMIN', 'ALL'].includes(String(targetRole).toUpperCase())
      ? (String(targetRole).toUpperCase() as 'CUSTOMER' | 'RIDER' | 'ADMIN' | 'ALL')
      : 'CUSTOMER';

    const dispatched = await dispatchNotification({
      targetRole: cleanRole,
      eventType: 'ADMIN_BROADCAST',
      title: String(title).trim(),
      body: String(body).trim(),
      url: String(url),
      push: true,
    });

    await recordAudit({
      req,
      action: 'FCM_BROADCAST',
      module: 'notifications',
      entityId: String(dispatched.notification._id),
      updatedValue: { targetRole: cleanRole, streamCount: dispatched.streamCount, ...dispatched.fcm },
    });

    res.json({
      success: true,
      data: {
        targetRole: cleanRole,
        streamDelivered: dispatched.streamCount,
        sent: dispatched.fcm.sent,
        failed: dispatched.fcm.failed,
        pruned: dispatched.fcm.invalidTokens.length,
        notificationId: String(dispatched.notification._id),
      },
    });
  })
);

// POST /api/v1/notifications/test-self — Fire a real test notification to verify live SSE + FCM
notificationsRouter.post(
  '/test-self',
  requireAuth,
  asyncHandler(async (req, res) => {
    const role = req.user!.roleCode === 'RIDER' ? 'RIDER' : req.user!.roleCode === 'CUSTOMER' ? 'CUSTOMER' : 'ADMIN';
    const rider =
      role === 'RIDER'
        ? await RiderModel.findOne({ $or: [{ userId: req.user!.id }, ...(req.user!.phone ? [{ phone: req.user!.phone }] : [])] })
            .select('_id')
            .lean()
        : null;

    const dispatched = await dispatchNotification({
      targetRole: role,
      userId: req.user!.id,
      riderId: rider?._id ? String(rider._id) : undefined,
      phone: req.user!.phone,
      eventType: 'TEST_PING',
      title: `Live ${role} Test Alert`,
      body: `Realtime SSE + Firebase Push verified at ${new Date().toLocaleTimeString('en-IN')}.`,
      url: '/',
      push: true,
    });

    res.json({
      success: true,
      data: {
        role,
        streamDelivered: dispatched.streamCount,
        fcmSent: dispatched.fcm.sent,
        fcmFailed: dispatched.fcm.failed,
      },
    });
  })
);

// GET /api/v1/notifications/health — Live Google OAuth2 + SSE + Device Telemetry
notificationsRouter.get(
  '/health',
  requireAuth,
  requirePermission('integrations:manage'),
  asyncHandler(async (_req, res) => {
    const adminConfigured = isFirebaseAdminConfigured();
    let oauthTokenReady = false;
    let error: string | undefined;

    if (adminConfigured) {
      try {
        const tok = await getFirebaseAccessToken();
        oauthTokenReady = Boolean(tok);
      } catch (err) {
        error = err instanceof Error ? err.message : 'Token check failed';
      }
    }

    const [activeDeviceCount, byRole] = await Promise.all([
      PushDeviceModel.countDocuments({ isActive: true }),
      PushDeviceModel.aggregate([
        { $match: { isActive: true } },
        { $group: { _id: '$appRole', count: { $sum: 1 } } },
      ]),
    ]);
    res.json({
      success: true,
      data: {
        projectId: getPublicFirebaseConfig().projectId,
        adminConfigured,
        oauthTokenReady,
        activeDeviceCount,
        devicesByRole: Object.fromEntries(byRole.map((b) => [b._id || 'CUSTOMER', b.count])),
        realtime: getRealtimeStats(),
        ...(error ? { error } : {}),
      },
    });
  })
);
