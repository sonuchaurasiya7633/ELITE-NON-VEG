import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { DEFAULT_ROLE_PERMISSIONS } from '@elite/constants';
import type { PermissionKey } from '@elite/types';
import { env } from '../config/env.js';
import { RoleModel, UserModel } from '../database/models/index.js';

export interface AuthenticatedUser {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  roleCode: string;
  permissions: PermissionKey[];
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      requestId?: string;
    }
  }
}

export function signAccessToken(payload: { sub: string; roleCode: string }): string {
  return jwt.sign(payload, env.jwtAccessSecret, { expiresIn: env.jwtAccessExpiresIn as jwt.SignOptions['expiresIn'] });
}

export function signRefreshToken(payload: { sub: string; sid: string }): string {
  return jwt.sign(payload, env.jwtRefreshSecret, { expiresIn: env.jwtRefreshExpiresIn as jwt.SignOptions['expiresIn'] });
}

async function resolvePermissions(roleCode: string, customPermissions: string[]): Promise<PermissionKey[]> {
  const dbRole = await RoleModel.findOne({ code: roleCode }).lean();
  const base = (dbRole?.permissions as PermissionKey[] | undefined) || DEFAULT_ROLE_PERMISSIONS[roleCode] || [];
  return Array.from(new Set([...base, ...(customPermissions as PermissionKey[])]));
}

/** Resolves an access token to an active user, or null. Also used where no Authorization header exists (SSE, sockets). */
export async function authenticateAccessToken(token: string): Promise<AuthenticatedUser | null> {
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, env.jwtAccessSecret) as { sub: string };
    const user = await UserModel.findById(decoded.sub).lean();
    if (!user || !user.isActive || user.isBlocked) return null;
    return {
      id: String(user._id),
      name: user.name,
      email: user.email,
      phone: user.phone,
      roleCode: user.roleCode,
      permissions: await resolvePermissions(user.roleCode, user.customPermissions || []),
    };
  } catch {
    return null;
  }
}

/** Staff are all logins that are neither customers nor riders. */
export function isStaffRole(roleCode?: string): boolean {
  return Boolean(roleCode) && !['CUSTOMER', 'RIDER'].includes(roleCode!);
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    req.user = (await authenticateAccessToken(header.slice(7))) || undefined;
  }
  next();
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ success: false, message: 'Authentication required' });
    return;
  }
  try {
    const token = header.slice(7);
    const decoded = jwt.verify(token, env.jwtAccessSecret) as { sub: string; roleCode: string };
    const user = await UserModel.findById(decoded.sub).lean();
    if (!user || !user.isActive || user.isBlocked) {
      res.status(401).json({ success: false, message: 'Account inactive or unauthorized' });
      return;
    }
    const permissions = await resolvePermissions(user.roleCode, user.customPermissions || []);
    req.user = {
      id: String(user._id),
      name: user.name,
      email: user.email,
      phone: user.phone,
      roleCode: user.roleCode,
      permissions,
    };
    next();
  } catch {
    res.status(401).json({ success: false, message: 'Invalid or expired access token' });
  }
}

export function requirePermission(...required: PermissionKey[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required' });
      return;
    }
    if (req.user.permissions.includes('*')) {
      next();
      return;
    }
    const allowed = required.some((perm) => req.user!.permissions.includes(perm));
    if (!allowed) {
      res.status(403).json({
        success: false,
        message: `Forbidden: missing required permission (${required.join(' or ')})`,
      });
      return;
    }
    next();
  };
}
