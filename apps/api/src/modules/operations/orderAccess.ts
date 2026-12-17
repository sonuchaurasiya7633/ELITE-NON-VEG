import crypto from 'node:crypto';
import { env } from '../../config/env.js';

/**
 * An order number is easy to guess, so on its own it must not reveal order details. Whoever places an order gets this token, and has to send
 * it back to see the delivery OTP, items, rider location or live updates.
 */
export function createOrderAccessToken(orderNumber: string): string {
  return crypto
    .createHmac('sha256', env.jwtAccessSecret)
    .update(`order-access:${orderNumber.toUpperCase()}`)
    .digest('base64url')
    .slice(0, 32);
}

export function isValidOrderAccessToken(orderNumber: string, token: unknown): boolean {
  const expected = Buffer.from(createOrderAccessToken(orderNumber));
  const actual = Buffer.from(String(token || ''));
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

/** Reads "ORDER.token" references (array or comma separated) and returns the order numbers that check out. */
export function verifiedOrderNumbers(refs: unknown, limit = 25): string[] {
  const list = Array.isArray(refs) ? refs : String(refs || '').split(',');
  const verified = new Set<string>();
  for (const raw of list.slice(0, limit)) {
    const [orderNumber, token] = String(raw || '').trim().split('.');
    if (orderNumber && token && isValidOrderAccessToken(orderNumber, token)) verified.add(orderNumber.toUpperCase());
  }
  return Array.from(verified);
}

export function createDeliveryOtp(): string {
  return String(crypto.randomInt(1000, 10000));
}
