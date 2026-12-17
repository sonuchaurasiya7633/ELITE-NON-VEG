import type { OrderStatus, PermissionKey, RoleCode } from '@elite/types';

export const BRAND_COLORS = {
  brandRed: '#D32323',
  darkRed: '#A91818',
  softRed: '#FFF1F1',
  primaryBlack: '#141518',
  charcoal: '#22242A',
  white: '#FFFFFF',
  background: '#F6F7F9',
  mutedText: '#64748B',
  border: '#E2E6EC',
} as const;

export const APP_TIMEZONE = 'Asia/Kolkata';

export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PAYMENT_PENDING: ['NEW', 'PRE_BOOKED', 'CANCELLED'],
  PRE_BOOKED: ['NEW', 'ACCEPTED', 'ON_HOLD', 'CANCELLED'],
  NEW: ['ACCEPTED', 'ON_HOLD', 'CANCELLED'],
  ACCEPTED: ['PREPARING', 'PACKING', 'READY_FOR_DISPATCH', 'ON_HOLD', 'CANCELLED'],
  PREPARING: ['PACKING', 'READY_FOR_DISPATCH', 'ON_HOLD', 'CANCELLED'],
  PACKING: ['READY_FOR_DISPATCH', 'ON_HOLD', 'CANCELLED'],
  READY_FOR_DISPATCH: ['RIDER_ASSIGNED', 'OUT_FOR_DELIVERY', 'ON_HOLD', 'CANCELLED'],
  RIDER_ASSIGNED: ['OUT_FOR_DELIVERY', 'READY_FOR_DISPATCH', 'ON_HOLD', 'CANCELLED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'DELIVERY_FAILED'],
  DELIVERY_FAILED: ['RIDER_ASSIGNED', 'OUT_FOR_DELIVERY', 'CANCELLED', 'REFUND_INITIATED'],
  ON_HOLD: ['NEW', 'ACCEPTED', 'PREPARING', 'PACKING', 'READY_FOR_DISPATCH', 'CANCELLED'],
  DELIVERED: ['RETURN_REQUESTED', 'REFUND_INITIATED'],
  RETURN_REQUESTED: ['REFUND_INITIATED', 'DELIVERED'],
  REFUND_INITIATED: ['REFUNDED'],
  CANCELLED: ['REFUND_INITIATED'],
  REFUNDED: [],
};

export const ORDER_BOARD_COLUMNS: OrderStatus[] = [
  'NEW',
  'ACCEPTED',
  'PREPARING',
  'PACKING',
  'READY_FOR_DISPATCH',
  'RIDER_ASSIGNED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];

export const DEFAULT_ROLE_PERMISSIONS: Record<RoleCode, PermissionKey[]> = {
  OWNER: ['*'],
  OPERATIONS: [
    'dashboard:view',
    'orders:view',
    'orders:create',
    'orders:edit',
    'orders:status',
    'products:view',
    'products:edit',
    'inventory:view',
    'inventory:adjust',
    'delivery:view',
    'delivery:manage',
    'riders:manage',
    'vendors:manage',
  ],
  SALES_CRM_GROWTH: [
    'dashboard:view',
    'customers:view',
    'customers:edit',
    'crm:view',
    'crm:manage',
    'reviews:moderate',
    'marketing:view',
    'marketing:manage',
    'social:view',
    'social:manage',
    'blogs:view',
    'blogs:manage',
    'seo:view',
    'seo:manage',
    'analytics:view',
    'ai:use',
  ],
  INVENTORY_MANAGER: ['dashboard:view', 'products:view', 'products:edit', 'inventory:view', 'inventory:adjust', 'vendors:manage'],
  DELIVERY_MANAGER: ['dashboard:view', 'orders:view', 'orders:status', 'delivery:view', 'delivery:manage', 'riders:manage'],
  CONTENT_MANAGER: ['dashboard:view', 'cms:manage', 'media:manage', 'blogs:view', 'blogs:manage', 'seo:view', 'seo:manage'],
  FINANCE_MANAGER: ['dashboard:view', 'orders:view', 'payments:view', 'payments:refund', 'analytics:view'],
  SUPPORT_EXECUTIVE: ['dashboard:view', 'orders:view', 'customers:view', 'support:manage', 'reviews:moderate'],
  RIDER: ['delivery:view'],
  CUSTOMER: [],
};

export function formatINR(paise: number): string {
  const rupees = (paise || 0) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2,
  }).format(rupees);
}

export function formatWeight(grams: number): string {
  if (grams >= 1000) {
    const kg = grams / 1000;
    return `${kg % 1 === 0 ? kg.toFixed(0) : kg.toFixed(2)} kg`;
  }
  return `${grams} g`;
}
