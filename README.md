# Elite Nonveg — Next.js App Router + Express Full-Stack Commerce, Smart Operations & PWA Platform

Production-grade monorepo powering **Elite Nonveg** — fresh-cut chicken, tender goat mutton, coastal & freshwater fish, seafood, prawns, crab, ready-to-cook, cooked food, and artisanal pickles.

## Technology Stack

- **Frontend**: Next.js 15 (App Router, SSR & ISR), React 19, TypeScript, Tailwind CSS v4, Framer Motion, Redux Toolkit, Lucide React, Recharts
- **PWA**: Installable Customer PWA (`apps/storefront`) & Installable Rider Partner PWA (`apps/rider-app`) with `manifest.json`, Service Workers (`sw.js`), offline fallback (`/offline`), and Web Push notifications
- **Backend**: Node.js, Express.js, TypeScript, REST APIs (`/api/v1`), Socket.IO, Redis & BullMQ
- **Database & Storage**: MongoDB Atlas + Mongoose ODM + Cloudinary CDN
- **Auth & Notifications**: Firebase Authentication + Mobile/Email OTP + Backend-Enforced JWT RBAC + Firebase Cloud Messaging (FCM)
- **Payments & Integrations**: Razorpay (HMAC signature & webhook verification), WhatsApp Business Cloud API, OpenAI API + Scoped MCP, Google Maps, Google Analytics 4 & Google Search Console

## Monorepo Architecture

```text
elite-nonveg/
├── apps/
│   ├── storefront/     # Customer E-Commerce Next.js App Router + PWA (SSR/ISR) — :3000
│   ├── admin/          # Super Admin Control Center (Next.js App Router + RBAC) — :3001
│   ├── rider-app/      # Installable Rider Delivery PWA (Next.js App Router)    — :3002
│   └── api/            # Express + TypeScript + Mongoose + Socket.IO REST API   — :5000
├── packages/
│   ├── types/          # Shared TypeScript interfaces, enums & RBAC keys
│   ├── constants/      # Brand palette, state-machine transitions, default role permissions
│   ├── validation/     # Shared Zod schemas
│   ├── ui/             # Reusable brand UI primitives
│   └── api-client/     # Typed HTTP client with token injection & error normalization
└── docs/               # Architecture, DB schema, API, RBAC, workflows, deployment & QA docs
```

## Quick Start (Local Development)

1. **Install dependencies**
   ```powershell
   pnpm install
   ```
2. **Configure environment**
   ```powershell
   Copy-Item .env.example .env
   ```
   - Set `USE_IN_MEMORY_DB=true` for instant local preview with auto-seeded demo data, or provide your MongoDB Atlas `MONGODB_URI` and run `pnpm seed`.
3. **Start the applications** (in separate PowerShell terminals):
   - Backend API (`http://localhost:5000`): `pnpm dev:api`
   - Customer Storefront PWA (`http://localhost:3000`): `pnpm dev:storefront`
   - Super Admin Control Center (`http://localhost:3001`): `pnpm dev:admin`
   - Rider Delivery PWA (`http://localhost:3002`): `pnpm dev:rider`
4. **Build & Test**
   ```powershell
   pnpm build
   pnpm test
   ```

## Default Seeded Development Accounts (Non-Production Only)
- **Owner / Super Admin**: `owner@elitenonveg.com` / `Owner@123`
- **Operations & POS Lead**: `ops@elitenonveg.com` / `Ops@123`
- **Sales, CRM & Growth Lead**: `growth@elitenonveg.com` / `Growth@123`
- **Customer login (website)**: fingerprint / face / screen lock (WebAuthn passkeys), at `/login` and at checkout. Website orders need this login. It works on `https://elitenonveg.com`, on the address in `STOREFRONT_URL`, and on `http://localhost:3000` outside production.
- **Customer OTP API (Dev, not used by the website)**: Any 10-digit Indian mobile number or email. The random OTP is printed in the API console (`[DEV OTP]`), or returned in the response when `OTP_DEV_ECHO=true`. Staff accounts can only sign in with their password.
