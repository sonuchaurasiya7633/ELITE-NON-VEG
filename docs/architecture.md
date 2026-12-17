# System Architecture — Elite Nonveg Platform (Next.js App Router + Express + PWA)

## High-Level Component Diagram

```mermaid
flowchart LR
  Customer["Customer Web & Installable PWA\n(apps/storefront · Next.js App Router · SSR/ISR)"] -->|"HTTPS REST + Socket.IO"| API["Express + TypeScript API\n(apps/api · Render)"]
  Admin["Super Admin & POS Control Center\n(apps/admin · Next.js App Router)"] -->|"JWT + RBAC REST + Socket.IO"| API
  Rider["Installable Rider Delivery PWA\n(apps/rider-app · Next.js App Router)"] -->|"REST + GPS + POD OTP"| API

  API --> Mongo["MongoDB Atlas\n(Mongoose ODM + Indexes)"]
  API --> Redis["Managed Redis\n(Cache + BullMQ Queues)"]
  API --> Firebase["Firebase Auth & FCM\n(OTP + Push Notifications)"]
  API --> Cloudinary["Cloudinary CDN\n(Media Management)"]
  API --> Razorpay["Razorpay\n(Payments & Verified Webhooks)"]
  API --> WhatsApp["WhatsApp Cloud / SMS / Email"]
  API --> OpenAI["OpenAI API + Scoped MCP\n(Fallback-Safe AI Layer)"]
```

## Key Architectural Highlights
- **SEO & Performance via Next.js SSR/ISR**: Public homepage, categories, product detail pages (with `generateMetadata` & Open Graph tags), blogs, CMS pages, `sitemap.ts`, and `robots.ts` render on the server with Incremental Static Regeneration (`revalidate = 60`–`300`s).
- **Installable Customer & Rider PWAs**: Both `apps/storefront` and `apps/rider-app` ship with `manifest.json`, Service Workers (`sw.js`), `/offline` fallback pages, and push notification listeners.
- **Single Source of Truth & Integer Precision**: All prices (integer paise), weights (integer grams), stock levels, and CMS configurations live in MongoDB. Checkout performs atomic stock deduction and idempotent order creation.
- **Backend-Enforced RBAC**: Every protected Express route enforces JWT authentication and granular `PermissionKey` checks, logging sensitive operations to an immutable `audit_logs` collection.
