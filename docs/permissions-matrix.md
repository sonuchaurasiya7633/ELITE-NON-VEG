# Roles & Permissions Matrix (Backend-Enforced RBAC)

| Module / Capability | Owner (`OWNER`) | Operations & POS (`OPERATIONS_POS`) | Sales, CRM & Growth (`SALES_CRM_GROWTH`) | Finance (`FINANCE_MANAGER`) | Rider (`RIDER`) | Customer (`CUSTOMER`) |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| Dashboard & Live Metrics | Full | View | View | View | — | — |
| Order Board & Status Updates | Full | Full | — | View | Assigned Only | Own Orders |
| POS Billing & Shift Reconciliation | Full | Full | — | View | — | — |
| Products & Pricing | Full | View / Edit (>20% needs approval) | — | — | — | Public Read |
| Inventory & Batch Adjustments | Full | Full | — | — | — | — |
| Customers & CRM Leads | Full | — | Full | — | — | Own Profile |
| Delivery Zones, Slots & Riders | Full | Full | — | — | Own Deliveries | Pincode Check |
| Marketing, Social, SEO & Blogs | Full | — | Manage (Publish gated) | — | — | Public Read |
| Payments & Refunds | Full | — | — | Full (>₹1000 needs approval) | COD Collect | Own Payments |
| Users, Roles, Approvals & Audit | Full | — | — | — | — | — |
| System Settings & Integrations | Full | — | — | — | — | — |

## Security Rules
- Permissions are evaluated on every protected Express route via `requireAuth` + `requirePermission(...)`.
- Staff cannot assign `OWNER` or escalate their own role.
- Sensitive operations (price changes >20%, refunds >₹1,000, campaigns, AI-generated blogs/social posts) route through `approval_requests`.
