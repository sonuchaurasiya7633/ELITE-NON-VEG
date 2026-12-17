import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { adminLoginSchema, addressSchema, phoneSchema, requestOtpSchema, verifyOtpSchema } from '@elite/validation';
import { env } from '../../config/env.js';
import { AddressModel, OtpRequestModel, SessionModel, UserModel } from '../../database/models/index.js';
import { requireAuth, signAccessToken, signRefreshToken } from '../../middlewares/auth.js';
import { recordAudit } from '../../middlewares/audit.js';
import { AppError, asyncHandler } from '../../middlewares/errorHandler.js';
import { validateBody } from '../../middlewares/validate.js';
import { verifyFirebaseIdToken } from '../platform/firebaseService.js';
import { assertCustomerLoginAllowed, generateReferralCode } from './customerAccount.js';
import { customerSessionRouter, workLoginCookie } from './customerSession.js';
import { passkeyRouter } from './passkey.routes.js';

export const authRouter = Router();
authRouter.use('/passkey', passkeyRouter);
authRouter.use(customerSessionRouter);

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

const OTP_WINDOW_MINUTES = 15;
const MAX_OTP_REQUESTS_PER_WINDOW = 5;

/**
 * Finds or creates the customer behind a verified Firebase token. An email only counts
 * when Firebase has verified it: anyone can create a Firebase login with someone else's address.
 */
async function resolveFirebaseUser(idToken: string, name?: string) {
  if (!env.firebaseProjectId) throw new AppError('Firebase login is not configured on the server', 503);
  const fb = await verifyFirebaseIdToken(idToken).catch(() => {
    throw new AppError('Invalid or expired Firebase ID token', 401);
  });
  const email = fb.emailVerified ? fb.email : undefined;
  const phone = fb.phoneNumber?.replace(/^\+91/, '');

  const user =
    (await UserModel.findOne({ firebaseUid: fb.uid })) ||
    (fb.phoneNumber ? await UserModel.findOne({ phone: { $in: [phone, fb.phoneNumber] } }) : null) ||
    (email ? await UserModel.findOne({ email }) : null);

  if (!user) {
    const displayName = name || fb.name || email?.split('@')[0] || (phone ? `Customer ${phone.slice(-4)}` : 'Elite Customer');
    return UserModel.create({
      name: displayName,
      ...(email ? { email } : {}),
      ...(phone ? { phone } : {}),
      firebaseUid: fb.uid,
      roleCode: 'CUSTOMER',
      isVerified: true,
      lastLoginAt: new Date(),
      referralCode: generateReferralCode(displayName),
    });
  }

  assertCustomerLoginAllowed(user);
  user.firebaseUid = user.firebaseUid || fb.uid;
  user.isVerified = true;
  user.lastLoginAt = new Date();
  await user.save();
  return user;
}

// POST /api/v1/auth/otp/request
authRouter.post(
  '/otp/request',
  validateBody(requestOtpSchema),
  asyncHandler(async (req, res) => {
    const { phone, email, channel } = req.body;
    const identifier = (phone || email).trim().toLowerCase();

    const recentRequests = await OtpRequestModel.countDocuments({
      identifier,
      createdAt: { $gt: new Date(Date.now() - OTP_WINDOW_MINUTES * 60 * 1000) },
    });
    if (recentRequests >= MAX_OTP_REQUESTS_PER_WINDOW) {
      throw new AppError(`Too many OTP requests. Please try again after ${OTP_WINDOW_MINUTES} minutes.`, 429);
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const codeHash = await bcrypt.hash(code, 8);
    const expiresAt = new Date(Date.now() + env.otpExpiresMinutes * 60 * 1000);

    await OtpRequestModel.create({ identifier, channel, codeHash, expiresAt });
    if (!env.isProd) console.log(`[DEV OTP] ${identifier}: ${code}`);

    res.json({
      success: true,
      message: `OTP sent via ${channel}`,
      data: {
        identifier,
        expiresInSeconds: env.otpExpiresMinutes * 60,
        ...(env.otpDevEcho ? { devOtpHint: code } : {}),
      },
    });
  })
);

// POST /api/v1/auth/otp/verify
authRouter.post(
  '/otp/verify',
  validateBody(verifyOtpSchema),
  asyncHandler(async (req, res) => {
    const identifier = req.body.identifier.trim().toLowerCase();
    const { code, name } = req.body;

    const otpDoc = await OtpRequestModel.findOne({
      identifier,
      consumedAt: null,
      expiresAt: { $gt: new Date() },
    }).sort({ createdAt: -1 });

    if (!otpDoc) throw new AppError('OTP expired or not found', 400);
    if (otpDoc.attempts >= otpDoc.maxAttempts) throw new AppError('Maximum OTP attempts exceeded', 429);

    const valid = await bcrypt.compare(code, otpDoc.codeHash);
    if (!valid) {
      otpDoc.attempts += 1;
      await otpDoc.save();
      throw new AppError('Invalid OTP code', 400);
    }

    otpDoc.consumedAt = new Date();
    await otpDoc.save();

    const isEmail = identifier.includes('@');
    let user = await UserModel.findOne(isEmail ? { email: identifier } : { phone: identifier });

    if (!user) {
      const displayName = name || (isEmail ? identifier.split('@')[0] : `Customer ${identifier.slice(-4)}`);
      user = await UserModel.create({
        name: displayName,
        ...(isEmail ? { email: identifier } : { phone: identifier }),
        roleCode: 'CUSTOMER',
        isVerified: true,
        referralCode: generateReferralCode(displayName),
      });
    } else {
      assertCustomerLoginAllowed(user);
      user.isVerified = true;
      user.lastLoginAt = new Date();
      await user.save();
    }

    const session = await SessionModel.create({
      userId: user._id,
      refreshTokenHash: 'pending',
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    const accessToken = signAccessToken({ sub: String(user._id), roleCode: user.roleCode });
    const refreshToken = signRefreshToken({ sub: String(user._id), sid: String(session._id) });
    session.refreshTokenHash = hashToken(refreshToken);
    await session.save();

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.isProd,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        accessToken,
        user: {
          id: String(user._id),
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.roleCode,
          isVerified: user.isVerified,
          referralCode: user.referralCode,
          walletBalancePaise: user.walletBalancePaise,
          loyaltyPoints: user.loyaltyPoints,
        },
      },
    });
  })
);

// POST /api/v1/auth/firebase/verify — Exchange Firebase ID token for Elite Nonveg session JWT
authRouter.post(
  '/firebase/verify',
  asyncHandler(async (req, res) => {
    const idToken = String(req.body?.idToken || '').trim();
    if (!idToken) throw new AppError('Firebase idToken is required', 400);

    const user = await resolveFirebaseUser(idToken);

    const session = await SessionModel.create({
      userId: user._id,
      refreshTokenHash: 'pending',
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    const accessToken = signAccessToken({ sub: String(user._id), roleCode: user.roleCode });
    const refreshToken = signRefreshToken({ sub: String(user._id), sid: String(session._id) });
    session.refreshTokenHash = hashToken(refreshToken);
    await session.save();

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.isProd,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({
      success: true,
      message: 'Firebase login verified',
      data: {
        accessToken,
        user: {
          id: String(user._id),
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.roleCode,
          isVerified: user.isVerified,
          referralCode: user.referralCode,
          walletBalancePaise: user.walletBalancePaise,
          loyaltyPoints: user.loyaltyPoints,
        },
      },
    });
  })
);

// POST /api/v1/auth/admin/login
authRouter.post(
  '/admin/login',
  validateBody(adminLoginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const user = await UserModel.findOne({ email: email.toLowerCase() }).select('+passwordHash');
    if (!user || !user.passwordHash) throw new AppError('Invalid email or password', 401);
    if (!user.isActive || user.isBlocked) throw new AppError('Account is disabled', 403);

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) throw new AppError('Invalid email or password', 401);

    user.lastLoginAt = new Date();
    await user.save();

    const session = await SessionModel.create({
      userId: user._id,
      refreshTokenHash: 'pending',
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    const accessToken = signAccessToken({ sub: String(user._id), roleCode: user.roleCode });
    const refreshToken = signRefreshToken({ sub: String(user._id), sid: String(session._id) });
    session.refreshTokenHash = hashToken(refreshToken);
    await session.save();

    res.cookie(workLoginCookie(user.roleCode), refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.isProd,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    await recordAudit({
      req,
      action: 'ADMIN_LOGIN',
      module: 'auth',
      entityId: String(user._id),
      updatedValue: { email: user.email, role: user.roleCode },
    });

    res.json({
      success: true,
      message: 'Admin login successful',
      data: {
        accessToken,
        user: {
          id: String(user._id),
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.roleCode,
          isVerified: user.isVerified,
        },
      },
    });
  })
);

// GET /api/v1/auth/me
authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await UserModel.findById(req.user!.id).populate('wishlist', 'name slug primaryImage variants').lean();
    if (!user) throw new AppError('User not found', 404);
    const addresses = await AddressModel.find({ userId: user._id }).sort({ isDefault: -1, createdAt: -1 }).lean();
    res.json({
      success: true,
      data: {
        user: {
          id: String(user._id),
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.roleCode,
          permissions: req.user!.permissions,
          isVerified: user.isVerified,
          referralCode: user.referralCode,
          walletBalancePaise: user.walletBalancePaise,
          loyaltyPoints: user.loyaltyPoints,
          membershipPlan: user.membershipPlan,
          membershipExpiresAt: user.membershipExpiresAt,
          communicationPrefs: user.communicationPrefs,
          wishlist: user.wishlist,
        },
        addresses,
      },
    });
  })
);

// PATCH /api/v1/auth/profile
authRouter.patch(
  '/profile',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { name, email, contactPhone, communicationPrefs } = req.body;
    const updated = await UserModel.findByIdAndUpdate(
      req.user!.id,
      {
        ...(name ? { name } : {}),
        ...(contactPhone ? { contactPhone: phoneSchema.parse(contactPhone).slice(-10) } : {}),
        ...(email ? { email: String(email).toLowerCase() } : {}),
        ...(communicationPrefs ? { communicationPrefs } : {}),
      },
      { new: true }
    ).lean();
    res.json({ success: true, data: updated });
  })
);

// POST /api/v1/auth/logout-all
authRouter.post(
  '/logout-all',
  requireAuth,
  asyncHandler(async (req, res) => {
    await SessionModel.updateMany({ userId: req.user!.id, revokedAt: null }, { revokedAt: new Date() });
    res.clearCookie('refreshToken');
    res.json({ success: true, message: 'Logged out from all devices' });
  })
);

// POST /api/v1/auth/delete-request
authRouter.post(
  '/delete-request',
  requireAuth,
  asyncHandler(async (req, res) => {
    await UserModel.findByIdAndUpdate(req.user!.id, { deletionRequestedAt: new Date() });
    await recordAudit({ req, action: 'ACCOUNT_DELETION_REQUEST', module: 'auth', entityId: req.user!.id });
    res.json({ success: true, message: 'Account deletion request recorded for privacy review' });
  })
);

// Addresses CRUD
authRouter.get(
  '/addresses',
  requireAuth,
  asyncHandler(async (req, res) => {
    const addresses = await AddressModel.find({ userId: req.user!.id }).sort({ isDefault: -1, createdAt: -1 }).lean();
    res.json({ success: true, data: addresses });
  })
);

authRouter.post(
  '/addresses',
  requireAuth,
  validateBody(addressSchema),
  asyncHandler(async (req, res) => {
    if (req.body.isDefault) {
      await AddressModel.updateMany({ userId: req.user!.id }, { isDefault: false });
    }
    const addr = await AddressModel.create({ ...req.body, userId: req.user!.id });
    res.status(201).json({ success: true, data: addr });
  })
);

authRouter.delete(
  '/addresses/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    await AddressModel.deleteOne({ _id: req.params.id, userId: req.user!.id });
    res.json({ success: true, message: 'Address removed' });
  })
);

// POST /api/v1/auth/firebase — Exchange verified Firebase ID Token for platform JWT
authRouter.post(
  '/firebase',
  asyncHandler(async (req, res) => {
    const { idToken, name } = req.body as { idToken?: string; name?: string };
    if (!idToken) throw new AppError('Firebase idToken is required', 400);

    const user = await resolveFirebaseUser(idToken, name);

    const accessToken = signAccessToken({ sub: String(user._id), roleCode: user.roleCode });
    res.json({
      success: true,
      message: 'Firebase authentication successful',
      data: {
        accessToken,
        user: {
          id: String(user._id),
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.roleCode,
          isVerified: user.isVerified,
        },
      },
    });
  })
);

// POST /api/v1/auth/fcm-token — Register device push token for Firebase Cloud Messaging
authRouter.post(
  '/fcm-token',
  requireAuth,
  asyncHandler(async (req, res) => {
    const token = String(req.body.token || '').trim();
    if (!token) throw new AppError('FCM token is required', 400);
    await UserModel.findByIdAndUpdate(req.user!.id, { $addToSet: { fcmTokens: token } });
    res.json({ success: true, message: 'FCM push notification token registered' });
  })
);

// Wishlist toggle
authRouter.post(
  '/wishlist/:productId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await UserModel.findById(req.user!.id);
    if (!user) throw new AppError('User not found', 404);
    const pid = req.params.productId;
    const idx = user.wishlist.findIndex((id) => String(id) === pid);
    let added = false;
    if (idx >= 0) {
      user.wishlist.splice(idx, 1);
    } else {
      user.wishlist.push(pid as unknown as (typeof user.wishlist)[number]);
      added = true;
    }
    await user.save();
    res.json({ success: true, data: { added, count: user.wishlist.length } });
  })
);
