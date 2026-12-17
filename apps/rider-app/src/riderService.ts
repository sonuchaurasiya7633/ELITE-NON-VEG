import { createApiClient } from '@elite/api-client';

/**
 * Mobile Rider App Service Layer (Android-first React Native / Expo)
 * Connects directly to the shared /api/v1 backend for:
 * - Rider OTP/password login
 * - Availability toggle
 * - Assigned deliveries & Google Maps deep-link navigation
 * - Pickup & Proof-of-Delivery OTP verification
 * - COD cash collection recording
 * - Permission-gated live location updates via Socket.IO
 */
export function createRiderMobileService(apiBaseUrl: string, getToken: () => string | null) {
  const client = createApiClient({ baseUrl: apiBaseUrl, getToken });

  return {
    confirmDeliveryWithOtp: (orderId: string, deliveryOtp: string, codCollectedPaise?: number) =>
      client.post(`/riders/confirm-delivery/${orderId}`, { deliveryOtp, codCollectedPaise }),
    trackOrder: (orderNumber: string) => client.get(`/orders/track/${orderNumber}`),
  };
}
