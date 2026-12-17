import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { AppError } from '../../middlewares/errorHandler.js';

export interface RazorpayOrderResponse {
  id: string;
  entity: string;
  amount: number;
  amount_paid: number;
  amount_due: number;
  currency: string;
  receipt?: string;
  status: string;
  attempts: number;
  notes?: Record<string, string>;
  created_at: number;
}

export function isRazorpayConfigured(): boolean {
  return Boolean(env.razorpayKeyId?.trim() && env.razorpayKeySecret?.trim());
}

export function getRazorpayMode(): 'live' | 'test' {
  if (env.razorpayKeyId?.startsWith('rzp_live_')) return 'live';
  if (env.razorpayKeyId?.startsWith('rzp_test_')) return 'test';
  return env.razorpayMode === 'live' ? 'live' : 'test';
}

function getRazorpayAuthHeader(): string {
  const token = Buffer.from(`${env.razorpayKeyId.trim()}:${env.razorpayKeySecret.trim()}`).toString('base64');
  return `Basic ${token}`;
}

export async function createRazorpayOrder(input: {
  amountPaise: number;
  currency?: string;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<RazorpayOrderResponse> {
  if (!isRazorpayConfigured()) {
    throw new AppError('Razorpay credentials are not configured on the server', 503);
  }

  const amount = Math.round(Number(input.amountPaise || 0));
  if (!Number.isFinite(amount) || amount < 100) {
    throw new AppError('Minimum online payment amount is ₹1 (100 paise)', 400);
  }

  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: getRazorpayAuthHeader(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount,
      currency: input.currency || 'INR',
      receipt: String(input.receipt).slice(0, 40),
      payment_capture: 1,
      notes: input.notes || {},
    }),
  });

  const payload = (await res.json().catch(() => ({}))) as {
    error?: { description?: string; reason?: string; code?: string };
  } & Partial<RazorpayOrderResponse>;

  if (!res.ok || !payload?.id) {
    const reason = payload?.error?.description || payload?.error?.reason || `Razorpay error (${res.status})`;
    throw new AppError(`Could not initialize Razorpay order: ${reason}`, 502);
  }

  return payload as RazorpayOrderResponse;
}

export function verifyRazorpayPaymentSignature(input: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}): boolean {
  if (!env.razorpayKeySecret?.trim()) return false;
  const expected = crypto
    .createHmac('sha256', env.razorpayKeySecret.trim())
    .update(`${input.razorpay_order_id}|${input.razorpay_payment_id}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(String(input.razorpay_signature || ''), 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function verifyRazorpayWebhookSignature(rawBody: Buffer | string, signature: string): boolean {
  const secret = env.razorpayWebhookSecret?.trim();
  if (!secret || !signature) return false;

  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(String(signature).trim(), 'utf8');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export interface RazorpayPaymentEntity {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed';
  method?: string;
  captured?: boolean;
  email?: string;
  contact?: string;
  error_code?: string;
  error_description?: string;
  created_at?: number;
}

export async function fetchRazorpayOrderPayments(razorpayOrderId: string): Promise<RazorpayPaymentEntity[]> {
  if (!isRazorpayConfigured()) {
    throw new AppError('Razorpay credentials are not configured on the server', 503);
  }
  const cleanOrderId = String(razorpayOrderId || '').trim();
  if (!cleanOrderId) {
    throw new AppError('Razorpay Order ID is required', 400);
  }

  const res = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(cleanOrderId)}/payments`, {
    method: 'GET',
    headers: {
      Authorization: getRazorpayAuthHeader(),
      'Content-Type': 'application/json',
    },
  });

  const payload = (await res.json().catch(() => ({}))) as {
    items?: RazorpayPaymentEntity[];
    error?: { description?: string; reason?: string };
  };

  if (!res.ok) {
    const reason = payload?.error?.description || payload?.error?.reason || `Razorpay API error (${res.status})`;
    throw new AppError(`Razorpay sync failed: ${reason}`, 502);
  }

  return Array.isArray(payload.items) ? payload.items : [];
}

export async function createRazorpayRefund(input: {
  paymentId: string;
  amountPaise: number;
  notes?: Record<string, string>;
}): Promise<{ id: string; status: string; amount: number }> {
  if (!isRazorpayConfigured()) {
    throw new AppError('Razorpay credentials are not configured on the server', 503);
  }
  const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(input.paymentId)}/refund`, {
    method: 'POST',
    headers: {
      Authorization: getRazorpayAuthHeader(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: Math.round(Number(input.amountPaise)),
      notes: input.notes || {},
    }),
  });

  const payload = (await res.json().catch(() => ({}))) as {
    id?: string;
    status?: string;
    amount?: number;
    error?: { description?: string; reason?: string };
  };

  if (!res.ok || !payload?.id) {
    const reason = payload?.error?.description || payload?.error?.reason || `Razorpay refund error (${res.status})`;
    throw new AppError(`Razorpay refund failed: ${reason}`, 502);
  }

  return {
    id: payload.id,
    status: payload.status || 'processed',
    amount: Number(payload.amount || input.amountPaise),
  };
}
