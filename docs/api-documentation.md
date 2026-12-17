# API Documentation — Elite Nonveg REST API (`/api/v1`)

Live OpenAPI 3.0 specification is served at `GET /api/docs` and health status at `GET /health`.

## Base Route Groups
- `/api/v1/auth` — OTP request/verify, admin login, profile, addresses, wishlist, logout-all, privacy deletion request
- `/api/v1/categories` — Main/sub-categories hierarchy & cutting styles master
- `/api/v1/products` — Catalog listing, smart search + synonyms + filters, predictive suggestions, CRUD (with >20% price approval gate)
- `/api/v1/inventory` — Low-stock alerts, expiring batches, stock movements, atomic adjustments
- `/api/v1/cart` — Server-hydrated cart, item add/update, coupon validation, guest-to-account merge
- `/api/v1/checkout` — Drop-off session capture (`POST /session`) & atomic idempotent checkout (`POST /place-order`)
- `/api/v1/payments` — Razorpay HMAC signature verification, verified webhook handler, transactions, COD & refunds
- `/api/v1/pos` — Walk-in/phone/WhatsApp POS billing & cash shift reconciliation
- `/api/v1/orders` — Public tracking (`/track/:orderNumber`), customer history (`/my`), order list, orders typed in by staff (`/manual`), state-machine status updates, Fish Pre-Bookings
- `/api/v1/delivery` — Pincode serviceability check, zones, PIN codes (`POST /pincodes` adds, moves, pauses or removes) & delivery slots
- `/api/v1/riders` — Public Rider Join Us application, KYC review/approval, active riders, Proof-of-Delivery OTP confirmation
- `/api/v1/vendors` — Suppliers, purchase orders & incoming batch receiving
- `/api/v1/customers` — Customer LTV directory, memberships, wallet ledger, reviews moderation, support tickets, bulk order enquiries
- `/api/v1/crm` — Pipeline overview, abandoned checkout leads, follow-up tasks
- `/api/v1/marketing` — Coupons, approval-gated campaigns, automation rules & execution logs
- `/api/v1/social` — Social Media Auto-Studio generation, drafts & honest provider publishing
- `/api/v1/seo` — SEO audit, redirects, dynamic `/sitemap.xml` & `/robots.txt`
- `/api/v1/blogs` — Blog listing, detail & approval-gated AI drafts
- `/api/v1/cms` — Dynamic `/bootstrap`, homepage sections with revisions, banners, pages & newsletter subscribe
- `/api/v1/media` — Cloudinary-backed Media Library (rejects base64 payloads)
- `/api/v1/analytics` — Real database-driven Super Admin KPI dashboard, sales report (`/business?from=&to=&group=`)
- `/api/v1/ai` — Customer AI assistant, Admin AI assistant & scoped read-only MCP tools (`/mcp/tools`)
- `/api/v1/admin` — Staff, custom roles, approval queue, immutable audit logs & integration status manager
- `/api/v1/settings` — Centralized system settings (fish cutoff, business info, announcements, feature flags)
