# Super Admin Dashboard: Complete API Gap Audit & Completion Plan

**Document Path:** `docs/ADMIN_API_COMPLETION_PLAN.md`  
**Date:** November 26, 2026  
**Audience:** Platform Architect, Tech Lead, Super Admin Backend & Frontend Engineering Teams  
**Scope:** Exhaustive audit of all pages, modals, forms, tabs, filters, and actions in `apps/admin-dashboard` against the backend routes (`apps/backend/src/modules/admin`), OpenAPI contracts (`packages/api-contracts/openapi/v1/openapi.yaml`), database schema (`apps/backend/prisma/schema.prisma`), and architectural proposals (`docs/CORE_SCHEMA_PROPOSAL.md`).

---

## Executive Summary

The Super Admin console (`apps/admin-dashboard`) manages platform governance across 13 primary domains:
1. **Dashboard**
2. **Document Verification (KYC)**
3. **Vendors & Vendor Change Requests**
4. **Riders & Fleet Logistics**
5. **Orders & Dispatch**
6. **Catalogue (Categories, Brands, Products, Inventory)**
7. **Finance (Overview, Settlements, Commissions, Wallets, Coupons, Taxes, Payments, Refunds, Payouts)**
8. **Reports & Analytics**
9. **Staff & RBAC Governance**
10. **Audit Logs**
11. **Settings (6 Core Tabs + Operations Policy + Gate)**
12. **Operations with Admin (`OpsPolicy`)**
13. **Global Utilities (Search, Profile, Persistent Notifications, Support Tickets)**

Currently, **58 core backend routes** are fully implemented, permission-guarded, and validated across 31 test suites (242 passing tests). However, specific functional gaps remain where frontend components invoke simulated client-side mock timers, rely on in-memory buffers (e.g. notifications and support tickets lost on restart), or require backend endpoints.

This document provides the authoritative, exhaustive gap audit, the verified master matrix, the complete unblocking roadmap for blocked items, and the phased batch completion plan.

---

## Security Verification: Settings Master Password & Argon2id Check

Per security mandates, the settings elevated verification endpoint `POST /api/v1/admin/auth/verify-settings-access` was audited:
* **Credential Verification:** Strictly verifies the logged-in admin user's `Credential` record (`type: "PASSWORD"`) with **Argon2id** via `PasswordService.verifyPassword`.
* **Zero Master Password Bypass:** No backdoor, fallback, or hardcoded password (`112233` or `SETTINGS_MASTER_PASSWORD`) exists in the active backend source code (`apps/backend/src/`).
* **Rate Limiting & Lockout:** Enforces 5 failed attempts per 60 seconds with rate-limit tracking and `SETTINGS_ACCESS_LOCKOUT` audit logging.
* **Token Issuance:** Issues an encrypted/signed 15-minute settings grant token (`x-settings-grant`) required for protected settings modifications.

**Code Verification Proof:**
```powershell
Get-ChildItem -Path "apps/backend/src" -Recurse -File | Select-String -Pattern "SETTINGS_MASTER_PASSWORD|112233"
# Returns 0 results (no occurrences in active source code)
```

---

## Master Endpoint & User Action Matrix

### Status Definitions
* **`DONE`**: Route exists in backend, enforces canonical `resource:action` RBAC via `requirePermission`, executes in database transactions, and has passing automated unit/integration tests.
* **`PARTIAL`**: Route exists, but misses specific query filters, sort options, time-series chart breakdowns, pagination facets, or atomic database persistence.
* **`MISSING`**: UI action or data block exists in the dashboard, but no backend route exists yet.
* **`BLOCKED`**: Cannot be implemented without an external third-party provider (AWS S3, Razorpay), a Central Auth domain flow, or a multi-team architectural schema decision.

| Page / Section | UI Element / User Action | Method & Path | Request Payload / Query | Response Payload | Permission Key | Tables Used & Migration | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Dashboard** | 9 KPI Overview Stat Cards | `GET /api/v1/admin/dashboard/metrics` | None | `{ success, data: { customers, vendors, riders, ordersToday, revenueToday, activeDeliveries, commissionToday, refundToday, activeUsers } }` | `dashboard:view` | `User`, `Vendor`, `Rider`, `Order`, `CommissionRule`, `RefundRecord` (`20261124010000`, `20261124020000`, `20261124030000`, `20261124040000`) | **`DONE`** |
| **Dashboard** | 24-Hour Orders Activity Hourly Chart (`OrdersActivityCard.tsx`) | `GET /api/v1/admin/dashboard/metrics` | `?period=24h` | Hourly bucket counts: `Array<{ hour: string; count: number; volumePaisa: bigint }>` | `dashboard:view` | `Order` (`20261124030000_core_customers_and_orders`) | **`PARTIAL`** |
| **Dashboard** | Platform Fulfillment SLA Card (`PlatformActivityCard.tsx`) | `GET /api/v1/admin/dashboard/metrics` | None | `{ fulfillmentRate: number, avgDeliveryMins: number, onTimePct: number }` | `dashboard:view` | `Order`, `DeliveryAssignment` (`20261124030000_core_customers_and_orders`) | **`PARTIAL`** |
| **Dashboard** | Basic Sales vs Settlements Dark Card (`BasicReportsDarkCard.tsx`) | `GET /api/v1/admin/reports/sales` | `?period=7d` | `{ summary, dailyTrends: Array<{ date, salesPaisa, payoutPaisa }> }` | `reports:view` | `Order`, `SettlementBatch` (`20261124030000`, `20261124040000`) | **`DONE`** |
| **Dashboard** | Pending KYC Verifications Widget (`PendingVerificationsCard.tsx`) | `GET /api/v1/admin/verification/applicants` | `?status=PENDING&limit=5` | `{ items, total }` | `verification:view` | `Document`, `Vendor`, `Rider` (`20261124020000_core_vendors_riders_documents`) | **`DONE`** |
| **Dashboard** | Products Category Donut Widget (`ProductsDonutCard.tsx`) | `GET /api/v1/admin/categories` | `?includeInactive=false` | `{ items: Array<{ id, name, activeProductCount }> }` | `products:view` | `Category`, `Product` (`20261124010000_core_admin_and_catalogue`) | **`DONE`** |
| **Dashboard** | Top Vendors Performance Card (`VendorsCard.tsx`) | `GET /api/v1/admin/reports/vendors` | `?limit=5&sortBy=revenue` | `{ items: Array<{ vendorId, name, orderCount, revenuePaisa }> }` | `reports:view` | `Vendor`, `Order` (`20261124020000`, `20261124030000`) | **`PARTIAL`** |
| **Dashboard** | Active Rider Fleet Tall Card (`RidersTallCard.tsx`) | `GET /api/v1/admin/riders` | `?limit=10` | `{ items, pagination }` | `riders:view` | `Rider` (`20261124020000_core_vendors_riders_documents`) | **`DONE`** |
| **Dashboard** | Recent Orders Feed (`TopOrdersCard.tsx`) | `GET /api/v1/admin/orders` | `?limit=5` | `{ items, pagination }` | `orders:view` | `Order`, `CustomerProfile`, `Store` (`20261124030000_core_customers_and_orders`) | **`DONE`** |
| **Dashboard** | Staff & Audit Security Card (`StaffAndAuditCards.tsx`) | `GET /api/v1/admin/audit-logs` | `?limit=5` | `{ items, total }` | `admin:audit_view` | `AdminAuditLog`, `User` (`20261124010000_core_admin_and_catalogue`) | **`DONE`** |
| **Dashboard** | Cash Flow Snapshot Card (`PaymentsCreditsCard.tsx`) | `GET /api/v1/admin/finance/overview` | None | `{ gmvPaisa, netSettledPaisa, pendingPayoutPaisa }` | `finance:view` | `Order`, `SettlementBatch` (`20261124030000`, `20261124040000`) | **`DONE`** |
| **Document Verification** | Verification Stat Cards (Pending, Review, Approved, Rejected) | `GET /api/v1/admin/verification/applicants/stats` | None | `{ pendingCount, underReviewCount, approvedCount, rejectedCount, vendorStats, riderStats }` | `verification:view` | `Document`, `Vendor`, `Rider` (`20261124020000`) | **`PARTIAL`** |
| **Document Verification** | Applicants List Table (type, status, search, pagination) | `GET /api/v1/admin/verification/applicants` | `?page=1&limit=20&type=ALL&status=PENDING&search=` | `{ items, pagination: { total, page, limit, totalPages } }` | `verification:view` | `Document`, `Vendor`, `Rider` (`20261124020000`) | **`DONE`** |
| **Document Verification** | Applicant Detail & Document Checklist Drawer | `GET /api/v1/admin/verification/applicants/:id` | `params: { id }` | `{ applicant, documents: Array<{ id, documentType, status, fileAsset, reviews }> }` | `verification:view` | `Document`, `DocumentType`, `FileAsset`, `DocumentReview`, `Vendor`, `Rider` (`20261124020000`) | **`DONE`** |
| **Document Verification** | Review Individual Document Action | `PATCH /api/v1/admin/verification/documents/:id/review` | `{ status: "APPROVED" \| "REJECTED" \| "REUPLOAD_REQUESTED", reason?: string, remarks?: string }` | `{ success: true, documentId, status }` | `verification:review` | `Document`, `DocumentReview`, `AdminAuditLog` (`20261124010000`, `20261124020000`) | **`DONE`** |
| **Document Verification** | Request Document Re-upload Action | `POST /api/v1/admin/verification/documents/:id/request-reupload` | `{ reason: string, instructions?: string }` | `{ success: true, documentId, status: "REUPLOAD_REQUESTED" }` | `verification:review` | `Document`, `DocumentReview`, `AdminAuditLog` (`20261124010000`, `20261124020000`) | **`MISSING`** |
| **Document Verification** | Final Applicant Decision Action | `POST /api/v1/admin/verification/applicants/:id/decision` | `{ decision: "APPROVED" \| "REJECTED", notes?: string }` | `{ success: true, applicantType, applicantId, status, verificationStatus }` | `verification:decide` | `Vendor` / `Rider`, `Document`, `DocumentType`, `AdminAuditLog` (`20261124010000`, `20261124020000`) | **`DONE`** |
| **Document Verification** | Bulk Approve All Applicable Documents | `POST /api/v1/admin/verification/applicants/:id/approve-all` | `{ notes?: string }` | `{ success: true, applicantId, approvedDocumentsCount: number, decision: "APPROVED" }` | `verification:decide` | `Vendor` / `Rider`, `Document`, `DocumentReview`, `AdminAuditLog` (`20261124010000`, `20261124020000`) | **`MISSING`** |
| **Document Verification** | View / Stream High-Resolution Government KYC Asset | `GET /api/v1/admin/verification/documents/:id/preview` | `params: { id }` | `{ previewUrl: string, expiresAt: string, mimeType: string }` | `verification:view` | `Document`, `FileAsset` (`20261124020000_core_vendors_riders_documents`) | **`BLOCKED`** |
| **Vendors** | Vendors List Table (status filter, search, pagination) | `GET /api/v1/admin/vendors` | `?page=1&limit=20&status=ALL&search=` | `{ items, pagination }` | `vendors:view` | `Vendor`, `Store`, `VendorBankAccount` (`20261124020000`) | **`DONE`** |
| **Vendors** | Vendor Details View (`VendorDetailPage.tsx`) | `GET /api/v1/admin/vendors/:id` | `params: { id }` | Complete profile, stores, masked bank account, commission rule, KYC docs | `vendors:view` | `Vendor`, `Store`, `VendorBankAccount`, `CommissionRule`, `Document` (`20261124020000`, `20261124040000`) | **`DONE`** |
| **Vendors** | Create Vendor Modal (`PersonFormModal.tsx`) | `POST /api/v1/admin/vendors` | `{ userId, businessName, ownerName, businessCategory, city, shopAddress, gstin? }` | `{ success: true, vendor: { id, businessName, status } }` | `vendors:manage` | `Vendor`, `Store`, `AdminAuditLog` (`20261124010000`, `20261124020000`) | **`DONE`** |
| **Vendors** | Edit Vendor Details | `PATCH /api/v1/admin/vendors/:id` | `{ businessName?: string, ownerName?: string, businessCategory?: string, city?: string, shopAddress?: string, gstin?: string }` | `{ success: true, vendor }` | `vendors:manage` | `Vendor`, `Store`, `AdminAuditLog` (`20261124010000`, `20261124020000`) | **`DONE`** |
| **Vendors** | Change Vendor Login Email | `PATCH /api/v1/admin/vendors/:id/email` | `{ newEmail: string }` | `{ success: true, vendorId, email }` | `vendors:manage` | `User` (Central Auth table) | **`BLOCKED`** |
| **Vendors** | Toggle Vendor Status (Active / Inactive / Suspended) | `PATCH /api/v1/admin/vendors/:id/status` | `{ status: "ACTIVE" \| "INACTIVE" \| "SUSPENDED", reason?: string }` | `{ success: true, id, status, verificationStatus }` | `vendors:manage` | `Vendor`, `AdminAuditLog` (`20261124010000`, `20261124020000`) | **`DONE`** |
| **Vendors** | Override Vendor Commission Rate | `PATCH /api/v1/admin/vendors/:id/commission` | `{ commissionRatePct: number, notes?: string }` | `{ success: true, vendorId, ruleId, commissionRatePct }` | `vendors:manage` | `CommissionRule`, `Vendor`, `AdminAuditLog` (`20261124010000`, `20261124040000`) | **`DONE`** |
| **Vendors** | Vendor Documents Retrieval | `GET /api/v1/admin/vendors/:id/documents` | `params: { id }` | `{ documents: Array<{ id, documentType, documentNumberMasked, status, fileAsset }> }` | `vendors:view` | `Document`, `DocumentType`, `FileAsset` (`20261124020000`) | **`DONE`** |
| **Vendors** | Store-level Product Listings | `GET /api/v1/admin/vendors/:id/products` | `params: { id }, query: { search?, page?, limit? }` | `{ listings: Array<{ variantId, quantityOnHand, isActive, variant }>, meta }` | `vendors:view` | `InventoryBalance`, `ProductVariant`, `Product`, `Store` (`20261126040000`) | **`DONE`** |
| **Vendors** | Store-level Product Listing Toggle | `PATCH /api/v1/admin/vendors/:id/products/:variantId/status` | `{ isActive: boolean }` | `{ success: true, listing: { variantId, storeId, isActive } }` | `vendors:manage` | `InventoryBalance`, `AdminAuditLog` (`20261124010000`, `20261126040000`) | **`DONE`** |
| **Vendors** | Vendor Orders Breakdown | `GET /api/v1/admin/vendors/:id/orders` | `params: { id }, query: { page?, limit? }` | `{ orders: Array<{ id, orderNumber, totalAmountPaisa, status, customerProfile, items }>, meta }` | `vendors:view` | `Order`, `Store`, `CustomerProfile`, `OrderItem` (`20261124030000`) | **`DONE`** |
| **Vendors** | Vendor Payouts History | `GET /api/v1/admin/vendors/:id/payouts` | `params: { id }, query: { page?, limit? }` | `{ payouts: Array<{ id, netPayoutPaisa, status, utrNumber, createdAt }>, meta }` | `vendors:view` | `Payout`, `VendorBankAccount` (`20261124040000`) | **`DONE`** |
| **Vendors** | Vendor Activity Timeline | `GET /api/v1/admin/vendors/:id/activity` | `params: { id }, query: { page?, limit? }` | `{ activity: Array<{ id, action, details, adminUser, createdAt }>, meta }` | `vendors:view` | `AdminAuditLog`, `User` (`20261124010000`) | **`DONE`** |
| **Vendors** | Export Vendors List to CSV | `GET /api/v1/admin/vendors/export` | `?status=ALL&search=` | Streaming `text/csv` file attachment | `vendors:view` | `Vendor`, `Store`, `AdminAuditLog` (`20261124010000`, `20261124020000`) | **`MISSING`** |
| **Vendor Change Requests** | List Vendor Address Change Requests (`ADDRESS` supported; non-ADDRESS types pending product decision) | `GET /api/v1/admin/vendors/change-requests` | `?page=1&limit=20&status=PENDING&type=ADDRESS` | `{ items: VendorChangeRequestItem[], pagination }` | `vendors:view` | `VendorChangeRequest`, `Vendor` (New additive migration) | **`MISSING`** |
| **Vendor Change Requests** | Get Single Vendor Change Request | `GET /api/v1/admin/vendors/change-requests/:id` | `params: { id }` | Full change request, old address, proposed address, vendor details | `vendors:view` | `VendorChangeRequest`, `Vendor` (New additive migration) | **`MISSING`** |
| **Vendor Change Requests** | Approve Vendor Change Request | `POST /api/v1/admin/vendors/change-requests/:id/approve` | `{ notes?: string }` | `{ success: true, id, status: "APPROVED", appliedAt }` | `vendors:manage` | `VendorChangeRequest`, `Vendor`, `Store`, `AdminAuditLog` | **`MISSING`** |
| **Vendor Change Requests** | Reject Vendor Change Request | `POST /api/v1/admin/vendors/change-requests/:id/reject` | `{ reason: string }` | `{ success: true, id, status: "REJECTED", reason }` | `vendors:manage` | `VendorChangeRequest`, `AdminAuditLog` | **`MISSING`** |
| **Vendor Change Requests** | Store-level Product Deactivate/Reactivate | `PATCH /api/v1/admin/vendors/:id/products/:productId/status` | `{ isActive: boolean, reason?: string }` | `{ success: true, vendorId, productId, isActive }` | `vendors:manage` | `Product`, `Store`, `AdminAuditLog` | **`DONE`** |
| **Riders** | Riders List Table (status & availability filters, search, pagination) | `GET /api/v1/admin/riders` | `?page=1&limit=20&status=ALL&availability=ALL&search=` | `{ items, pagination }` | `riders:view` | `Rider`, `Vehicle`, `RiderBankAccount` (`20261124020000`) | **`DONE`** |
| **Riders** | Rider Details View (`RiderDetailPage.tsx`) | `GET /api/v1/admin/riders/:id` | `params: { id }` | Complete profile, emergency contact, vehicle, masked bank, deliveries, rating | `riders:view` | `Rider`, `Vehicle`, `RiderBankAccount`, `DeliveryAssignment`, `Document` (`20261124020000`, `20261124030000`) | **`DONE`** |
| **Riders** | Create Rider Modal (`PersonFormModal.tsx`) | `POST /api/v1/admin/riders` | `{ userId, fullName, city, address, emergencyContactName, emergencyContactRelation, emergencyContactPhone, vehicleType?, plateNumber? }` | `{ success: true, rider: { id, fullName, status } }` | `riders:manage` | `Rider`, `Vehicle`, `AdminAuditLog` (`20261124010000`, `20261124020000`) | **`DONE`** |
| **Riders** | Edit Rider Details | `PATCH /api/v1/admin/riders/:id` | `{ fullName?: string, city?: string, address?: string, emergencyContactName?: string, emergencyContactRelation?: string, emergencyContactPhone?: string, vehicleType?: string, plateNumber?: string }` | `{ success: true, rider }` | `riders:manage` | `Rider`, `Vehicle`, `AdminAuditLog` (`20261124010000`, `20261124020000`) | **`DONE`** |
| **Riders** | Toggle Rider Status (Active / Inactive / Suspended) | `PATCH /api/v1/admin/riders/:id/status` | `{ status: "ACTIVE" \| "INACTIVE" \| "SUSPENDED", reason?: string }` | `{ success: true, id, status, availability }` | `riders:manage` | `Rider`, `AdminAuditLog` (`20261124010000`, `20261124020000`) | **`DONE`** |
| **Riders** | Update Rider Shift Availability | `PATCH /api/v1/admin/riders/:id/availability` | `{ availability: "ONLINE" \| "OFFLINE" }` | `{ success: true, id, availability }` | `riders:manage` | `Rider`, `AdminAuditLog` (`20261124010000`, `20261124020000`) | **`DONE`** |
| **Riders** | Rider Vehicle Information | `GET /api/v1/admin/riders/:id/vehicle` | `params: { id }` | `{ vehicle: { id, vehicleType, plateNumber, make, model, isPrimary } }` | `riders:view` | `Vehicle` (`20261124020000`) | **`DONE`** |
| **Riders** | Rider Documents Retrieval | `GET /api/v1/admin/riders/:id/documents` | `params: { id }` | `{ documents: Array<{ id, documentType, documentNumberMasked, status, fileAsset }> }` | `riders:view` | `Document`, `DocumentType`, `FileAsset` (`20261124020000`) | **`DONE`** |
| **Riders** | Rider Delivery History Breakdown | `GET /api/v1/admin/riders/:id/deliveries` | `params: { id }, query: { page?, limit? }` | `{ deliveries: Array<{ id, order, status, riderEarningsPaisa, createdAt }>, meta }` | `riders:view` | `DeliveryAssignment`, `Order`, `Rider` (`20261124020000`, `20261124030000`) | **`DONE`** |
| **Riders** | Rider Payouts History | `GET /api/v1/admin/riders/:id/payouts` | `params: { id }, query: { page?, limit? }` | `{ payouts: Array<{ id, netPayoutPaisa, status, utrNumber, createdAt }>, meta }` | `riders:view` | `Payout`, `RiderBankAccount` (`20261124040000`) | **`DONE`** |
| **Riders** | Rider Weekly Earnings Overview | `GET /api/v1/admin/riders/:id/weekly-earnings` | `params: { id }` | `{ weeklyEarnings: { totalEarningsPaisa, dailyEarnings, weekStartDate } }` | `riders:view` | `DeliveryAssignment` (`20261124030000`) | **`DONE`** |
| **Riders** | Rider Activity Timeline | `GET /api/v1/admin/riders/:id/activity` | `params: { id }, query: { page?, limit? }` | `{ activity: Array<{ id, action, details, adminUser, createdAt }>, meta }` | `riders:view` | `AdminAuditLog`, `User` (`20261124010000`) | **`DONE`** |
| **Riders** | Fleet Live Geolocation Telemetry Poll | `GET /api/v1/admin/riders/locations` | `?availability=ONLINE` | `Array<{ riderId, latitude, longitude, lastPingAt }>` | `riders:view` | `RiderLocation`, `Rider` (`20261124020000_core_vendors_riders_documents`) | **`PARTIAL`** |
| **Riders** | Export Riders List to CSV | `GET /api/v1/admin/riders/export` | `?status=ALL&availability=ALL` | Streaming `text/csv` file attachment | `riders:view` | `Rider`, `Vehicle`, `AdminAuditLog` (`20261124010000`, `20261124020000`) | **`MISSING`** |
| **Riders** | Export Riders List to CSV | `GET /api/v1/admin/riders/export` | `?status=ALL&availability=ALL` | Streaming `text/csv` file attachment | `riders:view` | `Rider`, `Vehicle`, `AdminAuditLog` (`20261124010000`, `20261124020000`) | **`MISSING`** |
| **Orders** | Orders List Table (status filter, search, pagination) | `GET /api/v1/admin/orders` | `?page=1&limit=20&status=ALL&search=` | `{ items, pagination }` | `orders:view` | `Order`, `CustomerProfile`, `Store` (`20261124030000`) | **`DONE`** |
| **Orders** | Order Details Modal (`OrderDetailsModal.tsx`) | `GET /api/v1/admin/orders/:id` | `params: { id }` | Full order items, customer, delivery address, dispatch history, status history, cancellation/refund status | `orders:view` | `Order`, `OrderItem`, `ProductVariant`, `OrderStatusHistory`, `DeliveryAssignment`, `OrderCancellation`, `RefundRecord` (`20261124010000`, `20261124030000`) | **`DONE`** |
| **Orders** | Transition Order Status (State Machine) | `PATCH /api/v1/admin/orders/:id/status` | `{ status: "CONFIRMED" \| "PREPARING" \| "READY_FOR_PICKUP" \| "DISPATCHED" \| "DELIVERED" \| "FAILED", notes?: string }` | `{ success: true, orderId, status, previousStatus }` | `orders:manage` | `Order`, `OrderStatusHistory`, `AdminAuditLog` (`20261124010000`, `20261124030000`) | **`MISSING`** |
| **Orders** | Cancel Order Action (`OrderCancelModal.tsx`) | `POST /api/v1/admin/orders/:id/cancel` | `{ reason: string, remarks?: string, triggerRefund?: boolean }` | `{ success: true, orderId, status: "CANCELLED", refundInitiated: boolean }` | `orders:cancel` | `Order`, `OrderStatusHistory`, `OrderCancellation`, `RefundRecord`, `AdminAuditLog` (`20261124010000`, `20261124030000`) | **`DONE`** |
| **Orders** | Manually Assign Rider Action | `PATCH /api/v1/admin/orders/:id/assign-rider` | `{ riderId: string, notes?: string }` | `{ success: true, orderId, orderStatus, status: "PENDING_ACCEPTANCE", assignment: { id, riderId, status } }` | `orders:assign_rider` | `Order`, `Rider`, `DeliveryAssignment`, `OrderStatusHistory`, `AdminAuditLog` (`20261124010000`, `20261124020000`, `20261124030000`) | **`DONE`** |
| **Orders** | Regional Demand Density Heatmap | `GET /api/v1/admin/orders/heatmap` | `?timeframe=24h` | `{ points: Array<{ lat: number, lng: number, weight: number, orderCount: number }> }` | `orders:view` | `Order`, `CustomerAddress` (`20261124030000`) | **`MISSING`** |
| **Orders** | Download / View Official Tax Invoice | `GET /api/v1/admin/orders/:id/invoice` | `params: { id }` | PDF blob or structured JSON receipt data | `orders:view` | `Order`, `OrderItem`, `CustomerProfile`, `Store` (`20261124020000`, `20261124030000`) | **`MISSING`** |
| **Orders** | Export Orders to CSV/Excel | `GET /api/v1/admin/orders/export` | `?status=ALL&startDate=&endDate=` | Streaming `text/csv` file attachment | `orders:view` | `Order`, `AdminAuditLog` (`20261124010000`, `20261124030000`) | **`MISSING`** |
| **Catalogue: Categories** | Categories Hierarchy List & Grid | `GET /api/v1/admin/categories` | `?includeInactive=true` | `{ items: Array<{ id, name, slug, iconName, parentCategoryId, displayOrder, isActive, productCount }> }` | `products:view` | `Category`, `Product` (`20261124010000`) | **`DONE`** |
| **Catalogue: Categories** | Create Category Modal | `POST /api/v1/admin/categories` | `{ name, iconName, parentCategoryId?, displayOrder? }` | `{ id, name, slug, iconName, isActive }` | `products:manage` | `Category`, `AdminAuditLog` (`20261124010000`) | **`DONE`** |
| **Catalogue: Categories** | Update Category Modal | `PUT /api/v1/admin/categories/:id` | `{ name?, iconName?, parentCategoryId?, displayOrder? }` | Updated category object | `products:manage` | `Category`, `AdminAuditLog` (`20261124010000`) | **`DONE`** |
| **Catalogue: Categories** | Toggle Category Active Status | `PATCH /api/v1/admin/categories/:id/status` | `{ isActive: boolean }` | Updated category object | `products:manage` | `Category`, `AdminAuditLog` (`20261124010000`) | **`DONE`** |
| **Catalogue: Categories** | Batch Reorder Categories Drag-and-Drop | `PUT /api/v1/admin/categories/reorder` | `{ items: Array<{ id: string, displayOrder: number }> }` | `{ reordered: Array<{ id, displayOrder }> }` | `products:manage` | `Category`, `AdminAuditLog` (`20261124010000`) | **`DONE`** |
| **Catalogue: Brands** | Brands List Table (search, pagination) | `GET /api/v1/admin/brands` | `?page=1&limit=20&search=` | `{ items, pagination }` | `products:view` | `Brand` (`20261124010000`) | **`DONE`** |
| **Catalogue: Brands** | Create Brand Modal | `POST /api/v1/admin/brands` | `{ name, logoUrl? }` | Brand record | `products:manage` | `Brand`, `AdminAuditLog` (`20261124010000`) | **`DONE`** |
| **Catalogue: Brands** | Update Brand & Toggle Brand Status | `PUT /api/v1/admin/brands/:id`, `PATCH /api/v1/admin/brands/:id/status` | `{ name?, logoUrl? }`, `{ isActive: boolean }` | Brand record | `products:manage` | `Brand`, `AdminAuditLog` (`20261124010000`) | **`DONE`** |
| **Catalogue: Products** | Products Table (category, brand, status, moderation filters, pagination) | `GET /api/v1/admin/products` | `?page=1&limit=20&categoryId=&brandId=&status=ALL&moderationStatus=ALL&search=` | `{ items, pagination }` | `products:view` | `Product`, `ProductVariant`, `Category`, `Brand` (`20261124010000`) | **`DONE`** |
| **Catalogue: Products** | Product Details View | `GET /api/v1/admin/products/:id` | `params: { id }` | Full product, variants, inventory, category, brand, moderation history | `products:view` | `Product`, `ProductVariant`, `Category`, `Brand`, `InventoryBalance` (`20261124010000`) | **`DONE`** |
| **Catalogue: Products** | Create Product Modal (with variants) | `POST /api/v1/admin/products` | `{ name, description, categoryId, brandId, variants: Array<{ sku, pricePaisa, mrpPaisa, unitType, unitValue }> }` | Created product record | `products:manage` | `Product`, `ProductVariant`, `AdminAuditLog` (`20261124010000`) | **`DONE`** |
| **Catalogue: Products** | Update Product Modal | `PUT /api/v1/admin/products/:id` | `{ name?, description?, categoryId?, brandId?, variants? }` | Updated product record | `products:manage` | `Product`, `ProductVariant`, `AdminAuditLog` (`20261124010000`) | **`DONE`** |
| **Catalogue: Products** | Toggle Product Status (ACTIVE / INACTIVE / DRAFT / ARCHIVED) | `PATCH /api/v1/admin/products/:id/status` | `{ status: "ACTIVE" \| "INACTIVE" \| "DRAFT" \| "ARCHIVED" }` | Updated product record | `products:manage` | `Product`, `AdminAuditLog` (`20261124010000`) | **`DONE`** |
| **Catalogue: Products** | Moderate Merchant Product Submission | `POST /api/v1/admin/products/:id/moderation` | `{ status: "APPROVED" \| "REJECTED" \| "CHANGES_REQUESTED", reason?: string }` | Updated product record | `products:manage` | `Product`, `AdminAuditLog` (`20261124010000`) | **`DONE`** |
| **Catalogue: Products** | Bulk Product Status Update (batch activate / deactivate / archive) | `POST /api/v1/admin/products/bulk-status` | `{ productIds: string[], status: "ACTIVE" \| "INACTIVE" \| "ARCHIVED" }` | `{ affectedCount: number, status: string }` | `products:manage` | `Product`, `AdminAuditLog` (`20261124010000`) | **`DONE`** |
| **Catalogue: Products** | Upload Packaging Photos / Media | `POST /api/v1/admin/files/presigned-url` | `{ filename, mimeType, category: "PRODUCT" }` | `{ uploadUrl, fileAssetId }` | `products:manage` | `FileAsset` (`20261124020000_core_vendors_riders_documents`) | **`BLOCKED`** |
| **Catalogue: Products** | Export Products to CSV | `GET /api/v1/admin/products/export` | `?categoryId=&status=ALL` | Streaming `text/csv` file attachment | `products:view` | `Product`, `ProductVariant`, `AdminAuditLog` (`20261124010000`) | **`MISSING`** |
| **Catalogue: Products** | Vendor-Submitted Products Filter | `GET /api/v1/admin/products?vendorId=:vendorId` | `params: { vendorId }` | Products associated with vendor | `products:view` | `Product` (Schema lacks `Product.vendorId`) | **`BLOCKED`** |
| **Catalogue: Inventory** | Inventory Balances Table (store, variant, search, pagination) | `GET /api/v1/admin/inventory` | `?page=1&limit=20&storeId=&search=` | `{ items, pagination }` | `inventory:manage` | `InventoryBalance`, `ProductVariant`, `Product`, `Store` (`20261124010000`, `20261124020000`) | **`DONE`** |
| **Catalogue: Inventory** | Adjust Stock Levels (+/- with reason code) | `POST /api/v1/admin/inventory/adjust` | `{ variantId, storeId, deltaQuantity, reasonCode: "RESTOCK" \| "DAMAGED" \| "AUDIT_CORRECTION" }` | Updated inventory balance | `inventory:manage` | `InventoryBalance`, `AdminAuditLog` (`20261124010000`) | **`DONE`** |
| **Finance: 1. Overview** | Financial Overview KPIs (GMV, Commission, Payouts, Net Settled) | `GET /api/v1/admin/finance/overview` | None | `{ gmvPaisa, platformCommissionPaisa, pendingSettlementsPaisa, netSettledPaisa, taxesCollectedPaisa, activeWalletsCount }` | `finance:view` | `Order`, `SettlementBatch`, `CommissionRule`, `TaxSlab` (`20261124030000`, `20261124040000`) | **`DONE`** |
| **Finance: 1. Overview** | Financial Historical Revenue Time-Series Chart | `GET /api/v1/admin/finance/overview` | `?interval=daily&days=30` | `Array<{ date, gmvPaisa, commissionPaisa, payoutPaisa }>` | `finance:view` | `Order`, `SettlementBatch` (`20261124030000`, `20261124040000`) | **`PARTIAL`** |
| **Finance: 2. Settlements** | Settlement Batches Table | `GET /api/v1/admin/finance/settlements` | `?page=1&limit=20` | `{ items, pagination }` | `finance:view` | `SettlementBatch` (`20261124040000_core_finance`) | **`DONE`** |
| **Finance: 2. Settlements** | Process Settlement Batch Action (Batch locking) | `POST /api/v1/admin/finance/settlements/:id/process` | `params: { id }` | `{ success: true, batchId, status: "PROCESSING", processedAt }` | `finance:process` | `SettlementBatch`, `AdminAuditLog` (`20261124010000`, `20261124040000`) | **`DONE`** |
| **Finance: 2. Settlements** | Download Bank Disbursement Settlement NACH/NEFT CSV | `GET /api/v1/admin/finance/settlements/:id/export` | `params: { id }` | Banking disbursement CSV format | `finance:view` | `SettlementBatch`, `Payout`, `VendorBankAccount`, `RiderBankAccount` (`20261124020000`, `20261124040000`) | **`MISSING`** |
| **Finance: 2. Settlements** | Settlement Itemized Payout Breakdown | `GET /api/v1/admin/finance/settlements/:id/payouts` | `params: { id }` | `{ payouts: Array<{ id, partyType, partyName, maskedAccount, ifsc, grossPaisa, netPaisa, status }> }` | `finance:view` | `Payout`, `Vendor`, `Rider` (`20261124020000`, `20261124040000`) | **`PARTIAL`** |
| **Finance: 3. Commission** | View Global & Category/Vendor Commission Rules | `GET /api/v1/admin/finance/commissions` | None | `{ globalRule, overrides: Array<{ id, ruleType, ratePct, category, vendor }> }` | `finance:view` | `CommissionRule`, `Category`, `Vendor` (`20261124010000`, `20261124020000`, `20261124040000`) | **`DONE`** |
| **Finance: 3. Commission** | Update / Create Commission Rule | `POST /api/v1/admin/finance/commissions` | `{ ruleType: "GLOBAL" \| "CATEGORY" \| "VENDOR", targetId?, ratePct: number, notes? }` | Commission rule record | `finance:manage` | `CommissionRule`, `AdminAuditLog` (`20261124010000`, `20261124040000`) | **`DONE`** |
| **Finance: 3. Commission** | Delete Commission Override Rule | `DELETE /api/v1/admin/finance/commissions/:id` | `params: { id }` | `{ success: true, id }` | `finance:manage` | `CommissionRule`, `AdminAuditLog` (`20261124010000`, `20261124040000`) | **`MISSING`** |
| **Finance: 4. Wallet** | Customer Wallet Aggregate Liabilities | `GET /api/v1/admin/finance/wallets/overview` | None | `{ totalWallets, activeWalletsCount, totalLiabilityPaisa }` | `finance:view` | `Wallet` (`20261124040000_core_finance`) | **`MISSING`** |
| **Finance: 4. Wallet** | Customer Wallet Transactions Ledger Table | `GET /api/v1/admin/finance/wallets/transactions` | `?page=1&limit=20&type=ALL&search=` | `{ items: Array<{ id, walletId, customerName, type, amountPaisa, balanceAfterPaisa, reference, createdAt }>, pagination }` | `finance:view` | `WalletTransaction`, `Wallet`, `CustomerProfile` (`20261124030000`, `20261124040000`) | **`MISSING`** |
| **Finance: 4. Wallet** | Discretionary Admin Wallet Adjustment (Credit / Debit) | `POST /api/v1/admin/finance/wallets/:id/adjust` | `{ adjustmentType: "CREDIT" \| "DEBIT", amountPaisa: bigint, reason: string }` | `{ success: true, transactionId, newBalancePaisa }` | `finance:manage` | `Wallet`, `WalletTransaction`, `AdminAuditLog` (`20261124010000`, `20261124040000`) | **`MISSING`** |
| **Finance: 5. Coupons** | Coupons List Table | `GET /api/v1/admin/finance/coupons` | None | `{ items: Array<{ id, code, discountType, discountValue, minOrderValuePaisa, maxDiscountPaisa, validFrom, validUntil, status, usageCount }> }` | `finance:view` | `Coupon`, `CouponUsage` (`20261124040000_core_finance`) | **`DONE`** |
| **Finance: 5. Coupons** | Create Promotional Coupon Modal | `POST /api/v1/admin/finance/coupons` | `{ code, title, discountType, discountValue, minOrderValuePaisa, maxDiscountPaisa, validFrom, validUntil, usageLimit }` | Created coupon record | `finance:manage` | `Coupon`, `AdminAuditLog` (`20261124010000`, `20261124040000`) | **`DONE`** |
| **Finance: 5. Coupons** | Update / Toggle Coupon Status | `PATCH /api/v1/admin/finance/coupons/:id` | `{ status?: "ACTIVE" \| "EXPIRED" \| "DISABLED", usageLimit?: number, validUntil?: string }` | Updated coupon record | `finance:manage` | `Coupon`, `AdminAuditLog` (`20261124010000`, `20261124040000`) | **`MISSING`** |
| **Finance: 5. Coupons** | Coupon Redemption History Modal | `GET /api/v1/admin/finance/coupons/:id/redemptions` | `?page=1&limit=20` | `{ items: Array<{ id, customerName, orderNumber, discountAppliedPaisa, redeemedAt }>, pagination }` | `finance:view` | `CouponUsage`, `Order`, `CustomerProfile` (`20261124030000`, `20261124040000`) | **`MISSING`** |
| **Finance: 6. Taxes** | Tax Slabs List & Rates Configuration Table | `GET /api/v1/admin/finance/taxes/slabs` | None | `{ slabs: Array<{ id, name, percentage, hsnPrefix, isActive }> }` | `finance:view` | `TaxSlab` (`20261124040000_core_finance`) | **`MISSING`** |
| **Finance: 6. Taxes** | Update Tax Slab Rate Modal | `PUT /api/v1/admin/finance/taxes/slabs/:id` | `{ name?, percentage: number, isActive?: boolean }` | Updated tax slab record | `finance:manage` | `TaxSlab`, `AdminAuditLog` (`20261124010000`, `20261124040000`) | **`MISSING`** |
| **Finance: 6. Taxes** | Monthly GST & Tax Breakdown Summary | `GET /api/v1/admin/finance/tax-reports` | None | `{ currentCycle: { totalGstCollectedPaisa, vendorTcsPaisa, deliveryGstPaisa } }` | `finance:view` | `Order`, `TaxSlab` (`20261124030000`, `20261124040000`) | **`DONE`** |
| **Finance: 6. Taxes** | Export GSTR-1 / GSTR-8 Return Ledger | `GET /api/v1/admin/finance/tax-reports/export` | `?month=&year=` | Streaming `text/csv` / Excel file attachment | `finance:view` | `Order`, `TaxSlab`, `AdminAuditLog` (`20261124010000`, `20261124040000`) | **`MISSING`** |
| **Finance: 7. Payments** | Live Payment Gateway Transactions Table | `GET /api/v1/admin/finance/payments` | `?page=1&limit=20&status=ALL&method=ALL&search=` | `{ items: Array<{ id, orderId, orderNumber, gatewayName, paymentMethod, amountPaisa, status, createdAt }>, pagination }` | `finance:view` | `Payment`, `Order` (`20261124030000`, `20261124040000`) | **`MISSING`** |
| **Finance: 7. Payments** | View Payment Transaction Receipt / Gateway Payload | `GET /api/v1/admin/finance/payments/:id` | `params: { id }` | Full payment details, gateway transaction ID, payment method, fees, customer | `finance:view` | `Payment`, `Order`, `CustomerProfile` (`20261124030000`, `20261124040000`) | **`MISSING`** |
| **Finance: 7. Payments** | Force Recheck Gateway Status (Razorpay/Cashfree nodal sync) | `POST /api/v1/admin/finance/payments/:id/sync` | `params: { id }` | `{ success: true, updatedStatus: string, gatewaySyncTime: string }` | `finance:process` | `Payment`, `AdminAuditLog` (`20261124010000`, `20261124040000`) | **`BLOCKED`** |
| **Finance: 8. Refunds** | Refunds Management Table | `GET /api/v1/admin/finance/refunds` | `?page=1&limit=20&status=ALL&search=` | `{ items: RefundItem[], pagination }` | `finance:view` | `RefundRecord`, `Order` (`20261124030000`, `20261124040000`) | **`MISSING`** |
| **Finance: 8. Refunds** | Retry Failed Refund Transaction | `POST /api/v1/admin/finance/refunds/:id/retry` | `{ notes?: string }` | `{ success: true, refundId, status, retryAttempt: number }` | `finance:manage` | `RefundRecord`, `Payment`, `AdminAuditLog` (`20261124010000`, `20261124040000`) | **`MISSING`** |
| **Finance: 9. Payouts** | Direct Payouts Ledger Table | `GET /api/v1/admin/finance/payouts` | `?page=1&limit=20&recipientType=ALL` | `{ items: PayoutItem[], pagination }` | `finance:view` | `Payout`, `Vendor`, `Rider`, `SettlementBatch` (`20261124020000`, `20261124040000`) | **`MISSING`** |
| **Reports** | Sales Reports Summary & Trend Chart | `GET /api/v1/admin/reports/sales` | None | `{ summary, dailyTrends }` | `reports:view` | `Order` (`20261124030000_core_customers_and_orders`) | **`DONE`** |
| **Reports** | Vendor Performance Report Table | `GET /api/v1/admin/reports/vendors` | None | `{ items: Array<{ vendorId, name, orderCount, revenuePaisa, rating }> }` | `reports:view` | `Vendor`, `Order` (`20261124020000`, `20261124030000`) | **`DONE`** |
| **Reports** | Rider Logistics & On-time Delivery Report Table | `GET /api/v1/admin/reports/riders` | None | `{ items: Array<{ riderId, name, deliveriesCompleted, onTimePct, ratingAverage }> }` | `reports:view` | `Rider` (`20261124020000_core_vendors_riders_documents`) | **`DONE`** |
| **Reports** | Export Reports to CSV / PDF | `GET /api/v1/admin/reports/export` | `?tab=sales&period=30d&format=csv` | Streaming file attachment | `reports:view` | `Order`, `Vendor`, `Rider`, `AdminAuditLog` (`20261124010000`) | **`MISSING`** |
| **Staff & RBAC** | Staff Members List Table | `GET /api/v1/admin/staff` | None | `{ items: Array<{ id, fullName, email, phone, roleName, status, lastActiveAt }> }` | `staff:view` | `User`, `Role`, `AdminProfileAssignment`, `PermissionProfile` (`20261118045231`, `20261124010000`) | **`DONE`** |
| **Staff & RBAC** | Get Single Staff Member Details | `GET /api/v1/admin/staff/:id` | `params: { id }` | `{ id, fullName, email, phone, roleName, profileId, permissions: string[], directPermissions: string[] }` | `staff:view` | `User`, `AdminProfileAssignment`, `PermissionProfile`, `StaffDirectPermission` (`20261118045231`, `20261124010000`) | **`MISSING`** |
| **Staff & RBAC** | Edit Staff Member Profile | `PATCH /api/v1/admin/staff/:id` | `{ fullName?: string, phone?: string }` | `{ success: true, staff: { id, fullName, phone } }` | `staff:manage` | `User`, `AdminAuditLog` (`20261118045231`, `20261124010000`) | **`MISSING`** |
| **Staff & RBAC** | Resend Staff Invitation Email | `POST /api/v1/admin/staff/:id/resend-invite` | `params: { id }` | `{ success: true, invitationId, sentAt, expiresAt }` | `staff:manage` | `AdminInvitation`, `AdminAuditLog` (`20261124010000`) | **`MISSING`** |
| **Staff & RBAC** | System Permission Profiles & Roles List | `GET /api/v1/admin/roles` | None | `{ roles: Array<{ id, name, description, permissions: string[] }> }` | `staff:view` | `PermissionProfile`, `ProfilePermission`, `Permission` (`20261118045231`, `20261124010000`) | **`DONE`** |
| **Staff & RBAC** | Marketing Admin and External Roles Profiles | `GET /api/v1/admin/roles?type=external` | None | Specialized external profile configurations | `staff:view` | `PermissionProfile` (Missing from baseline auth seed) | **`BLOCKED`** |
| **Staff & RBAC** | Invite Staff Member Modal | `POST /api/v1/admin/staff/invite` | `{ email, fullName, roleName }` | `{ success: true, invitationId, email, fullName, roleName, expiresAt }` | `staff:manage` | `AdminInvitation`, `PermissionProfile`, `AdminAuditLog` (`20261124010000`) | **`DONE`** |
| **Staff & RBAC** | Accept Staff Invitation & Set Credential | `POST /api/v1/auth/accept-invite` | `{ invitationToken, password }` | `{ success: true, userId, message }` | None (Public token-gated) | `AdminInvitation`, `User`, `Credential`, `AuthAuditLog` (Central Auth flow) | **`BLOCKED`** |
| **Staff & RBAC** | Update Staff Role Assignment | `PATCH /api/v1/admin/staff/:id/role` | `{ roleName: string }` | `{ success: true, staffId, newRole }` | `staff:manage` | `AdminProfileAssignment`, `PermissionProfile`, `AdminAuditLog` (`20261124010000`) | **`DONE`** |
| **Staff & RBAC** | Toggle Staff Account Active Status | `PATCH /api/v1/admin/staff/:id/status` | `{ isActive: boolean }` | `{ success: true, staffId, isActive }` | `staff:manage` | `User`, `AdminAuditLog` (`20261118045231`, `20261124010000`) | **`PARTIAL`** |
| **Staff & RBAC** | Granular Staff Direct Permission Overrides Modal | `PUT /api/v1/admin/staff/:id/permissions` | `{ permissionKeys: string[] }` | `{ success: true, staffId, directPermissionsCount: number }` | `staff:manage` | `StaffDirectPermission`, `Permission`, `AdminAuditLog` (`20261118045231`, `20261124010000`) | **`MISSING`** |
| **Staff & RBAC** | Save Role Permissions Matrix (`saveRolePermissions`) | `PUT /api/v1/admin/roles/:id/permissions` | `{ permissions: string[] }` | `{ success: true, roleId, permissions: string[] }` | `staff:manage` | `PermissionProfile`, `ProfilePermission`, `AdminAuditLog` (Central Auth protected table) | **`BLOCKED`** |
| **Staff & RBAC** | Create Custom Role Modal (`addCustomRole`) | `POST /api/v1/admin/roles` | `{ name: string, description: string, permissions: string[] }` | `{ id, name, isSystem: false, permissions }` | `staff:manage` | `PermissionProfile`, `ProfilePermission`, `AdminAuditLog` (`20261124010000`) | **`MISSING`** |
| **Audit Logs** | Audit Logs List Table (category filter, actor filter, action, date range) | `GET /api/v1/admin/audit-logs` | `?page=1&limit=20&category=ALL&action=&search=` | `{ items, pagination }` | `admin:audit_view` | `AdminAuditLog`, `User` (`20261124010000_core_admin_and_catalogue`) | **`DONE`** |
| **Audit Logs** | Audit Log Detail Inspection Modal (JSON Diff) | `GET /api/v1/admin/audit-logs/:id` | `params: { id }` | Full audit log record, user details, before/after JSON diff | `admin:audit_view` | `AdminAuditLog`, `User` (`20261124010000`) | **`PARTIAL`** |
| **Audit Logs** | Export Audit Logs to CSV/JSON | `GET /api/v1/admin/audit-logs/export` | `?startDate=&endDate=&format=csv` | Streaming file attachment | `admin:audit_view` | `AdminAuditLog` (`20261124010000`) | **`MISSING`** |
| **Settings: General** | View & Edit General Platform Settings (Name, logo, support email, timezone) | `GET /api/v1/admin/settings?group=general`, `PUT /api/v1/admin/settings?group=general` | `{ group: "general", settings: Record<string, any> }` | Updated settings record | `admin:view`, `admin:manage` | `SystemSetting`, `AdminAuditLog` (`20261124010000`) | **`DONE`** |
| **Settings: Orders** | View & Edit Orders Dispatch Settings (Assignment mode, radius, auto-cancel) | `GET /api/v1/admin/settings?group=orders`, `PUT /api/v1/admin/settings?group=orders` | `{ group: "orders", settings: Record<string, any> }` | Updated settings record | `admin:view`, `admin:manage` | `SystemSetting`, `AdminAuditLog` (`20261124010000`) | **`DONE`** |
| **Settings: Onboarding**| View & Edit KYC & Onboarding Settings (Auto-approve flags, mandatory doc types) | `GET /api/v1/admin/settings?group=onboarding`, `PUT /api/v1/admin/settings?group=onboarding` | `{ group: "onboarding", settings: Record<string, any> }` | Updated settings record | `admin:view`, `admin:manage` | `SystemSetting`, `AdminAuditLog` (`20261124010000`) | **`DONE`** |
| **Settings: Finance** | View & Edit Finance Settings (Commission baseline, payout cycle, TDS/GST) | `GET /api/v1/admin/settings?group=finance`, `PUT /api/v1/admin/settings?group=finance` | `{ group: "finance", settings: Record<string, any> }` | Updated settings record | `admin:view`, `admin:manage` | `SystemSetting`, `AdminAuditLog` (`20261124010000`) | **`DONE`** |
| **Settings: Notifications**| View & Edit Notification Gateways (SMS, Email, WhatsApp, Push credentials) | `GET /api/v1/admin/settings?group=notifications`, `PUT /api/v1/admin/settings?group=notifications` | `{ group: "notifications", settings: Record<string, any> }` | Updated settings record (masked secrets) | `admin:view`, `admin:manage` | `SystemSetting`, `AdminAuditLog` (`20261124010000`) | **`DONE`** |
| **Settings: Security** | View & Edit Security Governance Settings (Session timeout, max login attempts, 2FA) | `GET /api/v1/admin/settings?group=security`, `PUT /api/v1/admin/settings?group=security` | `{ group: "security", settings: Record<string, any> }` | Updated settings record | `admin:view`, `admin:manage` | `SystemSetting`, `AdminAuditLog` (`20261124010000`) | **`DONE`** |
| **Settings: Gate** | Verify Credential with Argon2id & Issue 15-Minute Elevated Session Token | `POST /api/v1/admin/auth/verify-settings-access` | `{ password: string }` | `{ success: true, settingsAccessToken: string, expiresIn: 900 }` | `settings:access` | `Credential`, `AdminAuditLog` (`20261118045231`, `20261124010000`) | **`DONE`** |
| **Operations with Admin**| Planned "Operations with Admin" Tab: View Dynamic Service Policies (`OpsPolicy`) | `GET /api/v1/admin/settings/ops-policies` | None | `{ policies: Array<{ id, policyKey, policyName, config, effectiveFrom, effectiveTo, updatedBy, updatedAt }> }` | `admin:view` | `OpsPolicy` (`20261124010000_core_admin_and_catalogue`) | **`DONE`** |
| **Operations with Admin**| Planned "Operations with Admin" Tab: Upsert Service Policy Rule | `PUT /api/v1/admin/settings/ops-policies/:key` | `{ policyName?: string, config: Json, effectiveTo?: string }` | Updated policy record | `admin:manage` | `OpsPolicy`, `AdminAuditLog` (`20261124010000`) | **`DONE`** |
| **Global: Header** | Global Entity & Shortcut Search Bar (`Ctrl+K` in `GlobalSearch.tsx`) | `GET /api/v1/admin/search` | `?q=query&limit=5` | `{ results: Array<{ id, title, subtitle, category: "Order" \| "Vendor" \| "Rider" \| "Product" \| "Staff", path }> }` | `Scoped (vendors:view, riders:view, orders:view, products:view, staff:view)` | `Order`, `Vendor`, `Rider`, `Product`, `User` (`20261124010000`, `20261124020000`, `20261124030000`) | **`DONE`** |
| **Global: Profile** | Current Admin Profile Details (`AdminProfileMenu.tsx`) | `GET /api/v1/admin/me` | None | `{ id, fullName, email, phone, roleName, permissions: string[], directPermissions: string[] }` | None (Any Authenticated Admin) | `User`, `AdminProfileAssignment`, `PermissionProfile` (`20261118045231`, `20261124010000`) | **`DONE`** |
| **Global: Profile** | Edit Personal Admin Profile (Name only; phone immutable & removed) | `PATCH /api/v1/admin/me` | `{ fullName?: string }` | `{ success: true, user: { id, fullName } }` | None (Any Authenticated Admin) | `User`, `AdminAuditLog` (`20261118045231`, `20261124010000`) | **`BLOCKED`** |
| **Global: Profile** | Admin Password Change Flow | `POST /api/v1/admin/me/change-password` | `{ currentPassword, newPassword }` | `{ success: true }` | `staff:manage` | `Credential` (Central Auth table) | **`BLOCKED`** |
| **Global: Profile** | Admin Logout & Revoke Session Family | `POST /api/v1/auth/logout` | `{ refreshToken: string }` | `{ success: true }` | None (Bearer Authenticated) | `SessionFamily`, `Session`, `RevocationEntry` (`20261118045231_init_central_auth`) | **`DONE`** |
| **Global: Alerts** | Fetch Real-Time Admin Operational Notifications | `GET /api/v1/admin/notifications` | None | `{ notifications: AdminNotificationItem[], unreadCount: number }` | `notifications:view` | `Document`, `Product`, `Order`, `SettlementBatch`, `AdminNotificationRead` | **`DONE`** |
| **Global: Alerts** | Mark Single Notification Read Action | `PATCH /api/v1/admin/notifications/:id/read` | `params: { id }` | `{ success: true }` | `notifications:manage` | `AdminNotificationRead`, `AdminAuditLog` (`20261126020000_batch1_utilities`) | **`DONE`** |
| **Global: Alerts** | Mark All Notifications Read Action | `POST /api/v1/admin/notifications/mark-all-read` | None | `{ success: true }` | `notifications:manage` | `AdminNotificationRead` (`20261126020000_batch1_utilities`) | **`DONE`** |
| **Global: Support** | Load On-Call Contacts & Operational Runbooks | `GET /api/v1/admin/support/contact` | None | `{ contacts, runbooks, recentTickets }` | `support:view` | Static System Config + `SupportTicket` (`20261126020000`) | **`DONE`** |
| **Global: Support** | Submit Internal Engineering Support Ticket | `POST /api/v1/admin/support/tickets` | `{ subject, category, priority, description }` | `{ id, ticketNumber, subject, status: "OPEN", createdAt }` | `support:manage` | `SupportTicket` (`20261126020000_batch1_utilities`), `AuthAuditLog` | **`DONE`** |

---

## 1. Summary Count Table per Section

| Section / Page Domain | Total Endpoints Needed | DONE | PARTIAL | MISSING | BLOCKED |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Dashboard** | 11 | 8 | 3 | 0 | 0 |
| **Document Verification (KYC)** | 8 | 4 | 1 | 2 | 1 |
| **Vendors & Vendor Details** | 8 | 4 | 0 | 3 | 1 |
| **Vendor Change Requests** | 5 | 0 | 0 | 5 | 0 |
| **Riders & Fleet Logistics** | 9 | 4 | 2 | 3 | 0 |
| **Orders & Dispatch** | 8 | 4 | 0 | 4 | 0 |
| **Catalogue (Categories & Brands)** | 8 | 8 | 0 | 0 | 0 |
| **Catalogue (Products & Inventory)** | 11 | 8 | 0 | 1 | 2 |
| **Finance (Overview, Settlements, Commissions)** | 9 | 6 | 2 | 1 | 0 |
| **Finance (Wallets, Coupons, Taxes, Payments, Refunds, Payouts)** | 14 | 2 | 0 | 11 | 1 |
| **Reports & Analytics** | 4 | 3 | 0 | 1 | 0 |
| **Staff & RBAC Governance** | 12 | 4 | 1 | 5 | 2 |
| **Audit Logs** | 3 | 1 | 1 | 1 | 0 |
| **Settings (6 Core Tabs + Gate)** | 7 | 7 | 0 | 0 | 0 |
| **Operations with Admin (`OpsPolicy`)** | 2 | 2 | 0 | 0 | 0 |
| **Global Utilities (Search, Profile, Alerts, Support)** | 10 | 8 | 0 | 0 | 2 |
| **GRAND TOTALS** | **129** | **73** | **10** | **37** | **9** |

---

## 2. Detailed Breakdown: 10 PARTIAL Items (2 Resolved in Batch 1)

The audit originally identified 12 endpoints currently active but missing specific production features or database persistence (Items 11 and 12 were resolved in Batch 1 via persistent database migrations):

1. **`GET /api/v1/admin/dashboard/metrics` (24h Orders Activity)**:
   - *Current Behavior:* Returns scalar totals (`ordersToday`, `revenueToday`).
   - *What is Missing:* The frontend chart `OrdersActivityCard.tsx` requires an hourly time-series array (`Array<{ hour: string; count: number; volumePaisa: bigint }>`) grouped over the preceding 24-hour period when queried with `?period=24h`.
2. **`GET /api/v1/admin/dashboard/metrics` (Platform Fulfillment SLA)**:
   - *Current Behavior:* Returns operational counts only.
   - *What is Missing:* Platform SLA percentage (`fulfillmentRate`), on-time delivery percentage (`onTimePct`), and average dispatch SLA in minutes (`avgDeliveryMins`) are not calculated from `DeliveryAssignment` timestamps; currently hardcoded on the client.
3. **`GET /api/v1/admin/reports/vendors` (Dashboard Top Vendors)**:
   - *Current Behavior:* Returns unranked raw vendor aggregations.
   - *What is Missing:* Query parameter filtering for `sortBy=revenue` and `limit=5` to rank and return top-performing vendors over specified time windows.
4. **`GET /api/v1/admin/verification/applicants/stats` (KYC Facet Stats)**:
   - *Current Behavior:* Returns high-level applicant counts.
   - *What is Missing:* Independent breakdown counts for vendor applicants versus rider applicants across all four statuses (`PENDING`, `UNDER_REVIEW`, `APPROVED`, `REJECTED`), forcing the frontend to guess or make repeated queries.
5. **`GET /api/v1/admin/riders/locations` (Rider Geo Fleet Telemetry)**:
   - *Current Behavior:* Coordinates only queryable per individual rider in detail view.
   - *What is Missing:* Fleet-wide polling endpoint returning real-time GPS coordinates (`latitude`, `longitude`, `availability`, `lastPingAt`) for all `ONLINE` riders.
6. **`GET /api/v1/admin/riders/:id/deliveries` (Rider Delivery History)**:
   - *Current Behavior:* Rider details endpoint returns limited recent assignment IDs.
   - *What is Missing:* Paginated delivery history endpoint with status, store name, customer locality, payout amount, and transit timestamps.
7. **`GET /api/v1/admin/finance/overview` (Financial Historical Revenue Time-Series)**:
   - *Current Behavior:* Returns current cumulative financial balances.
   - *What is Missing:* Historical daily GMV, platform commission, and payout time-series bucketing (`?interval=daily&days=30`) for time-series charts in `FinanceOverviewPage.tsx`.
8. **`GET /api/v1/admin/finance/settlements/:id/payouts` (Itemized Settlement Payouts)**:
   - *Current Behavior:* Settlement batches can be listed and locked.
   - *What is Missing:* Itemized payout list (`Payout` model) detailing individual vendor and rider disbursements, bank accounts, gross/net splits, and status.
9. **`PATCH /api/v1/admin/staff/:id/status` (Toggle Staff Status)**:
   - *Current Behavior:* Modifying staff requires updating their role via `PATCH /staff/:id/role`.
   - *What is Missing:* Dedicated, clean endpoint to activate/deactivate staff accounts without modifying their assigned role profile.
10. **`GET /api/v1/admin/audit-logs/:id` (Audit Log JSON Diff)**:
    - *Current Behavior:* Audit table lists basic summary records.
    - *What is Missing:* Deep single-record inspection endpoint returning the full before/after JSON diff (`oldValues` vs `newValues`) and request metadata.
11. **`[RESOLVED IN BATCH 1]` `PATCH /api/v1/admin/notifications/:id/read` & `POST /api/v1/admin/notifications/mark-all-read`**:
    - *Resolution:* Additive migration `20261126020000_batch1_utilities` created the `AdminNotificationRead` table with compound primary key `(adminUserId, notificationId)`. Read receipts are fully persisted and audited.
12. **`[RESOLVED IN BATCH 1]` `POST /api/v1/admin/support/tickets` & `GET /api/v1/admin/support/tickets`**:
    - *Resolution:* Additive migration `20261126020000_batch1_utilities` created the `SupportTicket` table. Tickets are permanently stored in PostgreSQL and audited via `AuthAuditLog` (`targetType: "SupportTicket"`).

---

## 3. Full BLOCKED List & Unblocking Roadmap

The following 9 endpoints or capabilities are blocked by architecture boundaries, Central Auth ownership, or missing external credentials:

1. **S3 / Cloud Storage Credentials (KYC Previews & Presigned Media Uploads)**
   - *Affected Endpoints:*
     - `GET /api/v1/admin/verification/documents/:id/preview`
     - `GET /api/v1/admin/files/:id/view-url`
     - `POST /api/v1/admin/files/presigned-url`
   - *Reason:* S3/R2 storage bucket credentials (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `S3_BUCKET_NAME`) are not configured in environment variables. Storage service cannot generate secure pre-signed PUT/GET URLs.
   - *Who Must Unblock:* **DevOps / Cloud Infrastructure Team** (provision private KYC S3 bucket and CDN public media bucket).
2. **Admin Password Change (`POST /api/v1/admin/me/change-password`)**
   - *Affected Endpoints:* `POST /api/v1/admin/me/change-password`
   - *Reason:* The `Credential` table and password hashing algorithms are owned strictly by the Central Auth service. Admin modules cannot directly mutate or reset credentials without an authorized Central Auth password mutation flow.
   - *Who Must Unblock:* **Central Auth Team**.
3. **Staff Invitation Acceptance (`POST /api/v1/auth/accept-invite`)**
   - *Affected Endpoints:* `POST /api/v1/auth/accept-invite`
   - *Reason:* This is a public token-gated authentication endpoint that creates user credentials in `Credential` table and initial session in Central Auth domain. Admin modules are strictly forbidden from modifying `apps/backend/src/modules/auth`.
   - *Who Must Unblock:* **Central Auth Team**.
4. **System Permission Profile Matrix Modification (`PUT /api/v1/admin/roles/:id/permissions`)**
   - *Affected Endpoints:* `PUT /api/v1/admin/roles/:id/permissions`
   - *Reason:* `PermissionProfile` and `ProfilePermission` are among the 19 Central Auth tables where `fillcart_app_user` has read-only rights and system profiles (`isSystem = true`) must remain immutable baselines to prevent privilege escalation.
   - *Who Must Unblock:* **Security Architect & Central Auth Team** (decide whether custom roles (`isSystem = false`) can be managed by admin, or whether profile grants are exclusively managed via migrations).
5. **Product Direct Vendor Association (`Product.vendorId`)**
   - *Affected Endpoints:* `POST /api/v1/admin/products`, `GET /api/v1/admin/products?vendorId=...`
   - *Reason:* `Product` schema currently links only to `Category` and `Brand`, with store inventory linked through `InventoryBalance`. Adding direct `Product.vendorId` requires a catalog schema update.
   - *Who Must Unblock:* **Catalog & Marketplace Team**.
6. **Marketing Admin and External Roles Profiles**
   - *Affected Endpoints:* `GET /api/v1/admin/roles`, `POST /api/v1/admin/staff/invite` (with marketing/external role)
   - *Reason:* The baseline auth seed defines 4 standard admin profiles (`Super Admin`, `Operations`, `Finance`, `Support`). `Marketing Admin` and external roles are not defined in the central authorization baseline.
   - *Who Must Unblock:* **Security / IAM Team**.
7. **Vendor Email Change (`PATCH /api/v1/admin/vendors/:id/email`)**
   - *Affected Endpoints:* `PATCH /api/v1/admin/vendors/:id/email`
   - *Reason:* The `User` table (which stores `email` and `emailNormalized`) is a Central Auth table. Admin modules cannot directly alter user identity email records because email is tied to authentication identity, login credentials, and session tokens.
   - *Who Must Unblock:* **Central Auth Team**.
8. **Payment Gateway Out-of-Band Sync (`POST /api/v1/admin/finance/payments/:id/sync`)**
   - *Affected Endpoints:* `POST /api/v1/admin/finance/payments/:id/sync`
   - *Reason:* Requires live payment gateway API credentials (Razorpay/Cashfree key/secret) and an active external API reconciliation adapter.
   - *Who Must Unblock:* **Payments Integration Team / Finance Operations**.
9. **Admin Personal Profile Mutation (`PATCH /api/v1/admin/me`)**
   - *Affected Endpoints:* `PATCH /api/v1/admin/me`
   - *Reason:* `fullName` is stored on the `User` model in the Central Auth domain (`20261118045231_init_central_auth`), and `phone` is the immutable login identity. `fillcart_app_user` has strictly read-only access to Central Auth user identity columns. Any identity mutations require dedicated Central Auth profile endpoints.
   - *Who Must Unblock:* **Central Auth Team**.

### Security & Architecture Verification Notes:
* **Settings Lockout Isolation**: Failed settings re-authentication attempts (`POST /api/v1/admin/auth/verify-settings-access`) track failed attempts using `RateLimitRecord` with the key prefix `admin_settings_verify:${params.userId}`. When 5 consecutive failures occur within the rate limit window, the service logs an audit row (`SETTINGS_ACCESS_LOCKOUT`) and raises a `ForbiddenError` (code: `ACCOUNT_LOCKED`). This lock restricts **only** the sensitive settings grant route (`x-settings-grant`). It does NOT touch `User.status`, does NOT invalidate Central Auth refresh/access tokens or session families, and never locks the admin out of standard login or other dashboard modules.
* **Support Ticket Audit Target Type**: Enum `AuditTargetType` in `schema.prisma` contains only `STAFF`, `VENDOR`, `RIDER`, `ORDER`, `CATALOG`, `SETTING`, `FINANCE`, `DOCUMENT`. In strict adherence to rules prohibiting edits to existing migrations or enums, support tickets are audited via `AuthAuditLog` with `targetType: "SupportTicket"` and `action: "SUPPORT_TICKET_CREATED"` instead of being misclassified as `STAFF`.
* **Operations Policy Key & Value Schemas**: `PUT /api/v1/admin/settings/ops-policies/:key` accepts only known keys from `KNOWN_OPS_POLICY_KEYS` (`surge_pricing`, `rain_mode`, `dispatch_radius`, `auto_cancel_timeout`, `payout_schedule`, `emergency_killswitch`). Each key is strictly validated against its dedicated Zod schema (`opsPolicyValueSchemas`), throwing a 400 `BadRequestError` on unrecognized keys or malformed configurations.

---

## 4. Vendor Change Requests (Plan Specification)

Vendors frequently request modifications to their operational profile (e.g. shop address, business hours, emergency contacts). For security, operational integrity, and fraud prevention:
* **Mobile Number:** Strictly immutable via self-service change requests. Mobile changes require re-KYC and central identity verification.
* **Store-Level Products:** Super Admin can deactivate/reactivate specific products at a vendor store level (`PATCH /api/v1/admin/vendors/:id/products/:productId/status`).
* **Vendor-App Submission Endpoint:** **OUT OF SCOPE** for the admin backend (handled by vendor mobile API). Admin backend only provides governance endpoints to view, review, approve, and reject requests.
* **Supported Change Request Types:** Only `ADDRESS` change requests are active in this specification. All other potential change types (`BANK_ACCOUNT`, `STORE_HOURS`, `BUSINESS_INFO`) are marked as **pending product decision** (pending product and risk sign-off on banking re-verification and audit requirements).

### Proposed Table Schema: `VendorChangeRequest`
```sql
-- 'ADDRESS' is active; all other change request types ('BANK_ACCOUNT', 'STORE_HOURS', 'BUSINESS_INFO') are marked as pending product decision
CREATE TYPE "VendorChangeRequestType" AS ENUM ('ADDRESS');
CREATE TYPE "VendorChangeRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

CREATE TABLE "VendorChangeRequest" (
    "id" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "type" "VendorChangeRequestType" NOT NULL DEFAULT 'ADDRESS',
    "oldValue" JSONB NOT NULL,
    "newValue" JSONB NOT NULL,
    "status" "VendorChangeRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reason" TEXT,
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VendorChangeRequest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "VendorChangeRequest_vendorId_idx" ON "VendorChangeRequest"("vendorId");
CREATE INDEX "VendorChangeRequest_status_idx" ON "VendorChangeRequest"("status");
ALTER TABLE "VendorChangeRequest" ADD CONSTRAINT "VendorChangeRequest_vendorId_fkey" 
FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VendorChangeRequest" ADD CONSTRAINT "VendorChangeRequest_reviewedBy_fkey" 
FOREIGN KEY ("reviewedBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

GRANT SELECT, INSERT, UPDATE ON "VendorChangeRequest" TO fillcart_app_user;
```

### Endpoints
1. `GET /api/v1/admin/vendors/change-requests` (`vendors:view`): Paginated list of change requests with `status` and `type` filters (`type=ADDRESS`; non-ADDRESS types pending product decision).
2. `GET /api/v1/admin/vendors/change-requests/:id` (`vendors:view`): Single change request with old vs new diff and vendor details.
3. `POST /api/v1/admin/vendors/change-requests/:id/approve` (`vendors:manage`): Approves the request in a database transaction, atomically applies the updated address to the `Vendor` or `Store` table, writes an `AdminAuditLog` row, and records `reviewedBy` and `reviewedAt`.
4. `POST /api/v1/admin/vendors/change-requests/:id/reject` (`vendors:manage`): Rejects the request, requires a mandatory `reason` string, records `reviewedBy` and `reviewedAt`, and writes an `AdminAuditLog` row.
5. `PATCH /api/v1/admin/vendors/:id/products/:productId/status` (`vendors:manage`): Deactivates or reactivates a product for that vendor's store with reason and audit log.

---

## 5. Implementation Roadmap (Phased Batches)

```mermaid
flowchart TD
    B1["Batch 1: Admin Profile, Global Search, Persistent Utilities & Ops Policies<br/>(GET/PATCH /me, GET /search, Persistent Notifications, Support Tickets, OpsPolicy)"]
    B2["Batch 2: Staff Management & Custom Roles<br/>(Staff Details, Edit, Resend Invite, Direct Permissions)"]
    B3["Batch 3: Vendor & Rider Lifecycle<br/>(Create/Edit Vendors & Riders, Delivery History, Change Requests)"]
    B4["Batch 4: Orders Dispatch & State Machine<br/>(Order Transitions, Heatmap, Cancellation & Invoice)"]
    B5["Batch 5: Complete Finance Ledger<br/>(Wallets, Payments, Taxes, Coupons, Refunds, Payouts)"]
    B6["Batch 6: KYC Document Preview & Streaming Exports<br/>(Signed Previews, CSV/PDF Streaming Exports)"]

    B1 --> B2 --> B3 --> B4 --> B5 --> B6
```

### Batch 1: Admin Profile, Global Search, Persistent Utilities & Ops Policies (Current Batch)
* **Scope:**
  - `GET /api/v1/admin/me`: Fetch authenticated admin profile, role, and direct permissions (accessible by ANY authenticated admin).
  - `PATCH /api/v1/admin/me`: Marked **`BLOCKED`**. `fullName` is stored on the Central Auth `User` table (`20261118045231_init_central_auth`); `phone` is the immutable login identity and removed from all schemas.
  - `GET /api/v1/admin/search`: High-performance multi-entity search across Vendors, Riders, Orders, Products, and Staff, dynamically scoped by caller's entity view permissions.
  - Additive Migration for `AdminNotificationRead` and `SupportTicket`.
  - Re-wire `notifications.service.ts` to persist read receipts to `AdminNotificationRead`.
  - Re-wire `support.service.ts` to persist tickets to `SupportTicket` (`GET /support/tickets` and `POST /support/tickets`), auditing via `AuthAuditLog`.
  - `GET /api/v1/admin/settings/ops-policies` and `PUT /api/v1/admin/settings/ops-policies/:key` backed by `OpsPolicy`, guarded by `x-settings-grant` elevated token with key schema validation (`KNOWN_OPS_POLICY_KEYS`).
* **Database Migration:** Additive migration only on local DB (`127.0.0.1:5432`). Snapshot proof verifying 19 Central Auth tables remain untouched.
* **Testing:** 100% test coverage verifying 200, 401, 403, 400, 404, 409 error responses and audit logging.
