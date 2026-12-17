# Core Business Workflows

## 1. Fresh Order & Kanban Fulfillment Workflow
`PAYMENT_PENDING` → `NEW` (or `PRE_BOOKED`) → `ACCEPTED` (Accept & Print POS/Packaging Label) → `PREPARING` (Fresh cutting) → `PACKING` (0–4°C vacuum pack) → `READY_FOR_DISPATCH` → `RIDER_ASSIGNED` → `OUT_FOR_DELIVERY` → `DELIVERED` (POD OTP + COD collection).

## 2. Coastal Fish Pre-Booking Workflow
1. Customer selects a pre-bookable seafood product (e.g., Seer Fish / Vanjaram), chooses weight & cutting style (Steaks/Fillet), and books before the configurable daily cutoff (`fish_prebook_cutoff_time`, default `18:00` IST).
2. Checkout creates a `FishPreBooking` record linked to the order.
3. Operations prepares the morning catch; if coastal supply is short, staff flags `SUPPLY_SHORTAGE`, triggering customer notification and approved refund/substitution.

## 3. Abandoned Checkout Recovery (CRM)
1. When a customer enters contact/pincode details during checkout, `/api/v1/checkout/session` records the session and upserts a `DROP_OFF` lead in CRM.
2. Automation rule `ABANDONED_CHECKOUT_20M` queues a consent-respecting recovery reminder.
3. Immediately upon order completion, the checkout session and lead are marked `CONVERTED`, stopping further reminders.

## 4. Approval & Audit Governance
- Price edits >20% by non-Owner staff, refunds >₹1,000, marketing campaigns, and AI-generated blogs/social posts require explicit Owner approval in `approval_requests`.
- All sensitive mutations write to the immutable `audit_logs` collection.
