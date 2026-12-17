import crypto from 'node:crypto';
import { Router, type CookieOptions, type Request, type Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { SessionModel, UserModel, type IUser } from '../../database/models/index.js';
import { isStaffRole, signAccessToken, signRefreshToken } from '../../middlewares/auth.js';
import { asyncHandler } from '../../middlewares/errorHandler.js';

/** Separate from the staff cookie, so signing in to the admin panel never signs a customer out or in. */
const COOKIE = 'eliteCustomerSession';
const SESSION_DAYS = 7;
const cookieOptions = (): CookieOptions => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: env.isProd,
  path: '/api/v1/auth',
});

const hashToken = (raw: string) => crypto.createHash('sha256').update(raw).digest('hex');

/** What the website gets to know about the signed-in customer. */
function sessionData(user: IUser) {
  return {
    accessToken: signAccessToken({ sub: String(user._id), roleCode: user.roleCode }),
    user: {
      id: String(user._id),
      name: user.name,
      phone: user.phone || user.contactPhone || '',
      email: user.email || '',
      referralCode: user.referralCode,
    },
  };
}

export async function startCustomerSession(req: Request, res: Response, user: IUser) {
  const maxAge = SESSION_DAYS * 24 * 60 * 60 * 1000;
  const session = new SessionModel({
    userId: user._id,
    userAgent: req.headers['user-agent'],
    ipAddress: req.ip,
    expiresAt: new Date(Date.now() + maxAge),
  });
  const refreshToken = signRefreshToken({ sub: String(user._id), sid: String(session._id) });
  session.refreshTokenHash = hashToken(refreshToken);
  await session.save();
  res.cookie(COOKIE, refreshToken, { ...cookieOptions(), maxAge });
  return sessionData(user);
}

/** The session behind a login cookie, if it is still valid. */
async function findSession(req: Request, cookie = COOKIE) {
  const token = String(req.cookies?.[cookie] || '');
  if (!token) return null;
  try {
    const { sid } = jwt.verify(token, env.jwtRefreshSecret) as { sid?: string };
    if (!sid) return null;
    return await SessionModel.findOne({
      _id: sid,
      refreshTokenHash: hashToken(token),
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    });
  } catch {
    return null;
  }
}

export const customerSessionRouter = Router();

/** Set by /auth/admin/login. Separate, so a rider and a staff login in one browser do not replace each other. */
const STAFF_COOKIE = 'refreshToken';
const RIDER_COOKIE = 'eliteRiderSession';
export const workLoginCookie = (roleCode: string) => (roleCode === 'RIDER' ? RIDER_COOKIE : STAFF_COOKIE);

/** A fresh access token for a login that is still open, so the admin panel and the rider app work all day. */
const renewWorkLogin = (cookie: string, isAllowed: (roleCode: string) => boolean) =>
  asyncHandler(async (req, res) => {
    const session = await findSession(req, cookie);
    const user = session && (await UserModel.findById(session.userId));
    const isValid = user && isAllowed(user.roleCode) && user.isActive && !user.isBlocked;
    res.json({
      success: true,
      data: isValid ? { accessToken: signAccessToken({ sub: String(user._id), roleCode: user.roleCode }) } : null,
    });
  });

const endWorkLogin = (cookie: string) =>
  asyncHandler(async (req, res) => {
    const session = await findSession(req, cookie);
    if (session) {
      session.revokedAt = new Date();
      await session.save();
    }
    res.clearCookie(cookie);
    res.json({ success: true, message: 'Signed out' });
  });

// POST /api/v1/auth/{admin,rider}/{session,logout}
customerSessionRouter.post('/admin/session', renewWorkLogin(STAFF_COOKIE, isStaffRole));
customerSessionRouter.post('/admin/logout', endWorkLogin(STAFF_COOKIE));
customerSessionRouter.post('/rider/session', renewWorkLogin(RIDER_COOKIE, (roleCode) => roleCode === 'RIDER'));
customerSessionRouter.post('/rider/logout', endWorkLogin(RIDER_COOKIE));

// POST /api/v1/auth/session — a fresh access token while the customer is signed in, otherwise data: null
customerSessionRouter.post(
  '/session',
  asyncHandler(async (req, res) => {
    const session = await findSession(req);
    const user = session && (await UserModel.findOne({ _id: session.userId, roleCode: 'CUSTOMER' }));
    if (!user || !user.isActive || user.isBlocked) {
      if (req.cookies?.[COOKIE]) res.clearCookie(COOKIE, cookieOptions());
      res.json({ success: true, data: null });
      return;
    }
    res.json({ success: true, data: sessionData(user) });
  })
);

// POST /api/v1/auth/session/end — sign out on this device
customerSessionRouter.post(
  '/session/end',
  asyncHandler(async (req, res) => {
    const session = await findSession(req);
    if (session) {
      session.revokedAt = new Date();
      await session.save();
    }
    res.clearCookie(COOKIE, cookieOptions());
    res.json({ success: true, message: 'Signed out' });
  })
);
