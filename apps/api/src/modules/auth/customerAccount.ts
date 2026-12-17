import crypto from 'node:crypto';
import { isStaffRole } from '../../middlewares/auth.js';
import { AppError } from '../../middlewares/errorHandler.js';

export function generateReferralCode(name: string): string {
  const prefix = name.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase() || 'ELIT';
  return `${prefix}${crypto.randomInt(100000, 1000000)}`;
}

/** Staff accounts open the admin panel, so they can only be entered with their password. */
export function assertCustomerLoginAllowed(user: { roleCode: string; isActive?: boolean; isBlocked?: boolean }): void {
  if (isStaffRole(user.roleCode)) throw new AppError('Staff accounts must sign in with their password', 403);
  if (user.isActive === false || user.isBlocked) throw new AppError('Account is disabled', 403);
}
