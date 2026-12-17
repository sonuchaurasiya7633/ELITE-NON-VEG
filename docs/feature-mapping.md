# Elite Nonveg — Source-to-Feature Mapping & Conflict Resolution

## 1. Reference Sources Analyzed
1. **`elite-nonveg-admin-v14-smart.html`** (Primary reference for Smart Operations & Admin UI)
2. **`elite-nonveg-admin-v13-seo-automations.html`** (Additional operational, CRM, SEO, CMS, Bulk CSV, and MCP modules)
3. **`Website (1).docx`** (Core customer, product category, hygiene, delivery, and Rider Join Us requirements)
4. **`Elite_Nonveg_Commerce_Proposal (1).pdf`** (Full-stack architecture, AI smart commerce, security, and future expansion)

## 2. Source-to-Module Feature Mapping

| Unified Platform Module | V14 Reference | V13 Reference | Website (1).docx | Commerce Proposal (PDF) | Production Implementation |
|---|---|---|---|---|---|
| **Brand & Design System** | `#D32323` red, `#141518` dark sidebar, `#F6F7F9` bg, status pills | `#d32323` red, `#17181c` nav | Responsive web + mobile | Premium food commerce UI | Shared Tailwind theme + `@elite/ui` primitives |
| **Overview & Live Metrics** | `viewDashboard` KPI cards & quick actions | `dashboard`, `liveViewV8/V9`, `visitorReportsV8` | Sales & top products | Admin analytics dashboard | Real MongoDB aggregation APIs + privacy-aware session analytics |
| **Orders & Live Order Board** | `viewOrderBoard`, `acceptAndPrint`, `moveOrder`, `openOrderModal` | `orders`, `orderBoardV8/V9`, `setOrderStageV9` | View/process orders, status updates | Order processing & tracking | Real-time Socket.IO Kanban board + backend state-machine validation + audit log |
| **POS & Label Print** | `viewPosCenter`, `printPosLabel` | `printPosV8` | Walk-in/manual orders | Invoice & tax generation | Integrated POS billing, shift cash reconciliation, 58mm/80mm receipt & packaging label print views |
| **Fish Pre-Bookings** | `viewFishBookings` (6 PM cutoff) | — | Same-day/next-day slots | Scheduled deliveries | Configurable cutoff time, separate capacity pool, supply cancellation/refund workflow |
| **Products & Studio** | `viewProducts`, `openProductModal` (tabbed form), `autoFillProdSeo` | `products`, `productStudioV8`, `productManagerV9`, `bulk` CSV | Add/edit/delete, price/kg, stock | Dynamic pricing, media uploads | Unified Product Manager with 8 tabs, integer paise/grams, cutting rules, CSV import/export |
| **Categories & Cutting Styles** | `viewCategoriesCutting`, `openCutMasterModal` | `cutting`, `v13Hierarchy`, `v13UpdateSubs` | Raw, RTC, Pickles, Cooked | Full meat/seafood/pickle taxonomy | Unlimited parent/sub-category hierarchy + per-product cutting charges & prep times |
| **Inventory & Freshness** | Low stock checks | Stock tracking | Real-time stock, low-stock alerts, cold chain | Inventory monitoring | Batch & expiry tracking (FEFO), checkout stock reservations, wastage & reconciliation |
| **Customers & Loyalty** | `viewCustomers` | `customers`, `referralV8`, `retentionV8` | User list, order history, tickets | Membership, wallet, referral rewards | Customer CRM profile, immutable wallet/loyalty ledger, referral anti-abuse, memberships |
| **CRM & Abandoned Checkout** | `viewDropoffLeads`, `sendDropoffWhatsapp`, `convertLeadToOrder` | `crmOverview`, `crmPipeline`, `crmAbandoned`, `crmTasks`, `crmSegments`, `crmReports`, `crmSettings` | — | AI engagement workflows | Full CRM pipeline, checkout drop-off capture, BullMQ recovery reminders, consent-aware messaging |
| **Delivery, Zones & Riders** | Delivery settings | `pincodes`, `rules` | Area slots, Rider Join Us (City, Pincode, Bike, KYC) | Hyperlocal delivery, rider app | Multi-city zones/pincodes, slot capacity, public Rider Join Us, KYC approval, live tracking & OTP POD |
| **Vendors & Suppliers** | — | — | Traceability & freshness | Vendor management system | Supplier directory, purchase orders, incoming batch stock integration, supplier payments |
| **Marketing & Automations** | `viewWhatsappOffers`, `toggleAuto`, `openCouponModal` | `marketing`, `coupons` | Promo codes & discounts | Campaign & coupon management | Server-validated coupons, multi-channel campaigns, BullMQ automation engine (Asia/Kolkata schedules) |
| **Social Media Auto-Studio** | `viewSocialStudio`, `autoGenerateSocialPost`, `publishSocialPost` | — | — | AI promotional content | Content calendar, draft/approval workflow, Meta Graph API connector + manual WhatsApp Status export |
| **Payments & Finance** | Delivery & payment settings | `razorpay`, `transactions` | COD, UPI, Cards, Wallet | Razorpay + GST invoices | Backend-created Razorpay orders, HMAC signature & webhook verification, COD handover, refunds |
| **SEO & Blog CMS** | `viewSeoBlog`, `openBlogModal`, `publishBlog` | `seo`, `seoAuditV8`, `seoRankV9`, `blogAutomationV8` | — | SEO & content growth | Dynamic sitemap/robots, redirects, audit, GSC connector (real data only), AI blog drafts with approval |
| **Storefront & Dynamic CMS** | — | `storefrontV8`, `bannerDesignerV8`, `media` | Full customer portal | Personalized homepage | Section-based Homepage Builder, Banner Designer, Menus, Pages, Revisions, Cloudinary Media Library |
| **AI & MCP Connectors** | Auto SEO & social captions | `connectorsV8`, `mcpAccessV9` | — | OpenAI chatbot, recommendations, voice/image search | Centralized AI service with budget limits, fallback mode, Customer/Admin assistants, scoped MCP server |
| **RBAC, Approvals & Audit** | `viewTeam`, `switchRole` (3 roles) | `users`, `settingsPage` | Secure admin access | Role-based security | Backend JWT + RBAC (`Owner`, `Operations`, `Growth`, + custom roles), approval queue, immutable audit logs |

## 3. Conflicts Identified & Chosen Solutions

1. **Database Engine (`Website (1).docx` vs Proposal/Spec)**:
   - *Conflict*: `Website (1).docx` suggested MySQL/PostgreSQL; the Commerce Proposal and platform architecture specify MongoDB Atlas + Mongoose + Redis.
   - *Resolution*: Standardized on **MongoDB Atlas + Mongoose ODM + Redis + BullMQ**, storing monetary amounts in integer paise and weights in integer grams for precision.
2. **Persistence & Media (`V14/V13` vs Production Spec)**:
   - *Conflict*: V14/V13 HTML prototypes used `localStorage` and embedded base64 JPEG strings (`defaultImages`).
   - *Resolution*: Eliminated `localStorage` as a database and banned base64 storage in business records. All records persist in MongoDB; media uses Cloudinary URLs with structured asset metadata.
3. **Authorization (`V14` dropdown vs Production RBAC)**:
   - *Conflict*: V14 simulated role switching via a client-side dropdown (`switchRole`).
   - *Resolution*: Enforced strict backend JWT authentication + granular permission middleware on every protected API route, preventing self-escalation.
4. **Duplicate Admin Views (`V13` v8/v9/v10 vs `V14`)**:
   - *Conflict*: V13 accumulated overlapping prototype functions (`orderBoardV8` vs `orderBoardV9`, `productStudioV8` vs `productManagerV9`).
   - *Resolution*: Consolidated into a single clean Admin Control Center with unified navigation matching Section 17.
5. **Hardcoded Rules (`V14` 6 PM Fish Cutoff & Hyderabad Pincodes)**:
   - *Conflict*: V14 hardcoded Hyderabad zones and the 6 PM fish cutoff.
   - *Resolution*: Moved all cutoffs, zones, pincodes, slots, taxes, and branding into database-driven `system_settings` and `delivery_zones`, seeding Hyderabad data strictly in the development-only seed script.
