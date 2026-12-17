# Testing & Quality Assurance Guide

## Automated Test Suite
Run the full backend integration & edge-case test suite (powered by Vitest + Supertest + MongoDB Memory Server):
```bash
pnpm test
```

## Covered Critical Scenarios & Edge Cases
- Health & OpenAPI 3.0 endpoint verification
- Customer OTP request/verify & Admin password authentication
- Backend RBAC enforcement (blocking Customers and Operations staff from Owner-only endpoints)
- Smart search with regional synonym expansion (`vanjaram` → `Seer Fish / Vanjaram`)
- Server-side cart hydration with cutting charges & coupon validation (rejecting invalid coupons)
- Invalid pincode rejection at checkout
- Atomic stock deduction & idempotency key preventing duplicate orders
- Order status state-machine validation (rejecting illegal jumps like `NEW -> DELIVERED`)
- Razorpay HMAC signature verification (rejecting forged signatures, accepting valid HMAC)
- Public Rider Join Us onboarding, Dynamic CMS bootstrap, Sitemap XML, and real DB Dashboard KPIs

## Build & Typecheck Verification
```bash
pnpm typecheck
pnpm build
```
