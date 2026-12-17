import { vi } from 'vitest';
import { env } from '../config/env.js';

export const TEST_WEBHOOK_SECRET = 'test_webhook_secret';

/**
 * The root .env can hold live Razorpay, Firebase and Cloudinary keys. Tests must never reach those
 * services: Razorpay orders get a fake reply and every other outgoing request fails.
 */
export function blockOutboundRequests() {
  env.razorpayKeyId = 'rzp_test_fake';
  env.razorpayKeySecret = 'test_key_secret';
  env.razorpayWebhookSecret = TEST_WEBHOOK_SECRET;
  let count = 0;
  const fakeFetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    if (String(url) === 'https://api.razorpay.com/v1/orders') {
      const body = JSON.parse(String(init?.body));
      count += 1;
      return new Response(
        JSON.stringify({ id: `order_fake_${count}`, amount: body.amount, currency: 'INR', receipt: body.receipt })
      );
    }
    throw new Error(`Blocked outgoing request in tests: ${new URL(String(url)).host}`);
  });
  vi.stubGlobal('fetch', fakeFetch);
  return fakeFetch;
}
