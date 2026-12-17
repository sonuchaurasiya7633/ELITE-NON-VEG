# Database Schema & Indexing Guide

## Core Collections (MongoDB Atlas + Mongoose ODM)

| Domain | Collections | Key Indexes & Integrity Rules |
|---|---|---|
| **Identity & Security** | `users`, `roles`, `sessions`, `otp_requests`, `addresses`, `audit_logs`, `approval_requests`, `system_settings` | Unique `email`/`phone` (sparse), unique `role.code`, TTL expiry on `sessions` and `otp_requests`, immutable `audit_logs` |
| **Catalog & Inventory** | `categories`, `cutting_styles`, `products`, `inventory_batches`, `inventory_movements`, `stock_reservations` | Unique `product.sku`, unique `slug`, text index on `name/tags/sku`, `variants.sku` index, TTL on `stock_reservations`, non-negative stock enforcement |
| **Commerce & Finance** | `carts`, `checkout_sessions`, `orders`, `fish_prebookings`, `payments`, `refunds`, `invoices`, `pos_shifts`, `coupons`, `wallet_transactions`, `referrals`, `membership_plans` | Unique `orderNumber`, unique `idempotencyKey` (sparse), unique `providerOrderId`/`providerPaymentId`, immutable `wallet_transactions` ledger |
| **Operations & CRM** | `delivery_zones`, `delivery_slots`, `riders`, `rider_applications`, `vendors`, `purchase_orders`, `leads`, `crm_tasks`, `reviews`, `support_tickets`, `bulk_enquiries` | `delivery_zones.pincodes` index, `leads.phone` + `stage` index, unique `ticketNumber` |
| **Growth, SEO & CMS** | `campaigns`, `notifications`, `automation_rules`, `automation_logs`, `social_posts`, `blog_posts`, `cms_pages`, `cms_sections`, `navigation_menus`, `banners`, `media_assets`, `redirect_rules`, `integration_settings`, `webhook_events`, `ai_usage_logs`, `faqs`, `testimonials`, `subscribers` | Unique `webhook_events.eventId` (deduplication), unique `blog_posts.slug`, unique `redirect_rules.fromPath`, revision history on `cms_sections` and `blog_posts` |
