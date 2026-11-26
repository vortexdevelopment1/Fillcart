# Super Admin Dashboard: Complete API Gap Audit & Completion Plan

**Document Path:** `docs/ADMIN_API_COMPLETION_PLAN.md`  
**Date:** November 26, 2026  
**Audience:** Platform Architect, Tech Lead, Super Admin Backend & Frontend Engineering Teams  
**Scope:** Exhaustive audit of all pages, modals, forms, tabs, filters, and actions in `apps/admin-dashboard` against the backend routes (`apps/backend/src/modules/admin`), OpenAPI contracts (`packages/api-contracts/openapi/v1/openapi.yaml`), database schema (`apps/backend/prisma/schema.prisma`), and architectural proposals (`docs/CORE_SCHEMA_PROPOSAL.md`).

---

## Executive Summary

The Super Admin console (`apps/admin-dashboard`) manages platform governance across 12 primary domains: **Dashboard**, **Document Verification (KYC)**, **Vendors**, **Riders**, **Orders**, **Products & Catalogue**, **Finance (7 Tabs)**, **Reports**, **Staff & RBAC**, **Audit Logs**, **Settings (6 Tabs + Operations Policy)**, and **Global Utilities (Search, Profile, Notifications, Support)**.

Currently, **58 core backend routes** are fully implemented, permission-guarded, and validated across 30 test suites (233 passing tests). However, significant functional gaps remain where frontend components either invoke purely simulated client-side mock timers (`mockDelay(300)` in `ordersService.ts`, `vendorsService.ts`, `ridersService.ts`, `reportsService.ts`, `settlementsService.ts`), rely on in-memory process buffers (e.g., dynamic notifications and support tickets lost on restart), or lack backend endpoints entirely (e.g., wallet ledgers, payment gateway transactions, custom role creation, direct permission overrides, CSV/PDF streaming exports, and unified global search).

This document provides the authoritative, exhaustive gap audit and concrete phased completion blueprint.

---

## Master Endpoint & User Action Matrix

**Status Definitions:**
* **`DONE`**: Route exists in backend, enforces canonical `resource:action` RBAC, uses database transactions, and has passing automated unit/integration tests.
* **`PARTIAL`**: Route exists, but misses specific query filters, sort options, time-series chart breakdowns, pagination facets, or atomic database persistence.
* **`MISSING`**: UI action or data block exists in the dashboard, but no backend route exists.
* **`BLOCKED`**: Cannot be implemented without a new additive database migration, external third-party provider integration (AWS S3, Razorpay/Cashfree webhooks), or a multi-team policy decision.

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
| **Document Verification** | Verification Stat Cards (Pending, Review, Approved, Rejected) | `GET /api/v1/admin/verification/applicants/stats` | None | `{ pendingCount, underReviewCount, approvedCount, rejectedCount }` | `verification:view` | `Document`, `Vendor`, `Rider` (`20261124020000`) | **`PARTIAL`** |
| **Document Verification** | Applicants List Table (type, status, search, pagination) | `GET /api/v1/admin/verification/applicants` | `?page=1&limit=20&type=ALL&status=PENDING&search=` | `{ items, pagination: { total, page, limit, totalPages } }` | `verification:view` | `Document`, `Vendor`, `Rider` (`20261124020000`) | **`DONE`** |
| **Document Verification** | Applicant Detail & Document Checklist Drawer | `GET /api/v1/admin/verification/applicants/:id` | `params: { id }` | `{ applicant, documents: Array<{ id, documentType, status, fileAsset, reviews }> }` | `verification:view` | `Document`, `DocumentType`, `FileAsset`, `DocumentReview`, `Vendor`, `Rider` (`20261124020000`) | **`DONE`** |
| **Document Verification** | Review Individual Document Action | `PATCH /api/v1/admin/verification/documents/:id/review` | `{ status: "APPROVED" \| "REJECTED" \| "REUPLOAD_REQUESTED", reason?: string, remarks?: string }` | `{ success: true, documentId, status }` | `verification:review` | `Document`, `DocumentReview`, `AdminAuditLog` (`20261124010000`, `20261124020000`) | **`DONE`** |
| **Document Verification** | Final Applicant Decision Action | `POST /api/v1/admin/verification/applicants/:id/decision` | `{ decision: "APPROVED" \| "REJECTED", notes?: string }` | `{ success: true, applicantType, applicantId, status, verificationStatus }` | `verification:decide` | `Vendor` / `Rider`, `Document`, `DocumentType`, `AdminAuditLog` (`20261124010000`, `20261124020000`) | **`DONE`** |
| **Document Verification** | View / Stream High-Resolution Government KYC Asset | `GET /api/v1/admin/files/:id/view-url` | `params: { id }` | `{ presignedUrl: string, expiresAt: string }` | `verification:view` | `FileAsset` (`20261124020000_core_vendors_riders_documents`) | **`BLOCKED`** |
| **Vendors** | Vendors List Table (status filter, search, pagination) | `GET /api/v1/admin/vendors` | `?page=1&limit=20&status=ALL&search=` | `{ items, pagination }` | `vendors:view` | `Vendor`, `Store`, `VendorBankAccount` (`20261124020000`) | **`DONE`** |
| **Vendors** | Vendor Details View (`VendorDetailPage.tsx`) | `GET /api/v1/admin/vendors/:id` | `params: { id }` | Complete profile, stores, masked bank account, commission rule, KYC docs | `vendors:view` | `Vendor`, `Store`, `VendorBankAccount`, `CommissionRule`, `Document` (`20261124020000`, `20261124040000`) | **`DONE`** |
| **Vendors** | Toggle Vendor Status (Active / Inactive / Suspended) | `PATCH /api/v1/admin/vendors/:id/status` | `{ status: "ACTIVE" \| "INACTIVE" \| "SUSPENDED", reason?: string }` | `{ success: true, id, status, verificationStatus }` | `vendors:manage` | `Vendor`, `AdminAuditLog` (`20261124010000`, `20261124020000`) | **`DONE`** |
| **Vendors** | Override Vendor Commission Rate | `PATCH /api/v1/admin/vendors/:id/commission` | `{ commissionRatePct: number, notes?: string }` | `{ success: true, vendorId, ruleId, commissionRatePct }` | `vendors:manage` | `CommissionRule`, `Vendor`, `AdminAuditLog` (`20261124010000`, `20261124040000`) | **`DONE`** |
| **Vendors** | Manual Admin Create Vendor Modal (`PersonFormModal.tsx`) | `POST /api/v1/admin/vendors` | `{ businessName, ownerName, businessCategory, city, shopAddress, phone, email }` | `{ success: true, vendor: { id, businessName, status } }` | `vendors:manage` | `Vendor`, `Store`, `User`, `AdminAuditLog` (`20261118045231`, `20261124010000`, `20261124020000`) | **`MISSING`** |
| **Vendors** | Export Vendors List to CSV | `GET /api/v1/admin/vendors/export` | `?status=ALL&search=` | Streaming `text/csv` file attachment | `vendors:view` | `Vendor`, `Store`, `AdminAuditLog` (`20261124010000`, `20261124020000`) | **`MISSING`** |
| **Riders** | Riders List Table (status & availability filters, search, pagination) | `GET /api/v1/admin/riders` | `?page=1&limit=20&status=ALL&availability=ALL&search=` | `{ items, pagination }` | `riders:view` | `Rider`, `Vehicle`, `RiderBankAccount` (`20261124020000`) | **`DONE`** |
| **Riders** | Rider Details View (`RiderDetailPage.tsx`) | `GET /api/v1/admin/riders/:id` | `params: { id }` | Complete profile, emergency contact, vehicle, masked bank, deliveries, rating | `riders:view` | `Rider`, `Vehicle`, `RiderBankAccount`, `DeliveryAssignment`, `Document` (`20261124020000`, `20261124030000`) | **`DONE`** |
| **Riders** | Toggle Rider Status (Active / Inactive / Suspended) | `PATCH /api/v1/admin/riders/:id/status` | `{ status: "ACTIVE" \| "INACTIVE" \| "SUSPENDED", reason?: string }` | `{ success: true, id, status, availability }` | `riders:manage` | `Rider`, `AdminAuditLog` (`20261124010000`, `20261124020000`) | **`DONE`** |
| **Riders** | Update Rider Shift Availability | `PATCH /api/v1/admin/riders/:id/availability` | `{ availability: "ONLINE" \| "OFFLINE" }` | `{ success: true, id, availability }` | `riders:manage` | `Rider`, `AdminAuditLog` (`20261124010000`, `20261124020000`) | **`DONE`** |
| **Riders** | Manual Admin Create Rider Modal (`PersonFormModal.tsx`) | `POST /api/v1/admin/riders` | `{ fullName, phone, city, address, vehicleType, registrationNumber, emergencyContactName, emergencyContactPhone }` | `{ success: true, rider: { id, fullName, status } }` | `riders:manage` | `Rider`, `Vehicle`, `User`, `AdminAuditLog` (`20261118045231`, `20261124010000`, `20261124020000`) | **`MISSING`** |
| **Riders** | Fleet Live Geolocation Telemetry Poll | `GET /api/v1/admin/riders/locations` | `?availability=ONLINE` | `Array<{ riderId, latitude, longitude, lastPingAt }>` | `riders:view` | `RiderLocation`, `Rider` (`20261124020000_core_vendors_riders_documents`) | **`PARTIAL`** |
| **Riders** | Export Riders List to CSV | `GET /api/v1/admin/riders/export` | `?status=ALL&availability=ALL` | Streaming `text/csv` file attachment | `riders:view` | `Rider`, `Vehicle`, `AdminAuditLog` (`20261124010000`, `20261124020000`) | **`MISSING`** |
| **Orders** | Orders List Table (status filter, search, pagination) | `GET /api/v1/admin/orders` | `?page=1&limit=20&status=ALL&search=` | `{ items, pagination }` | `orders:view` | `Order`, `CustomerProfile`, `Store` (`20261124030000`) | **`DONE`** |
| **Orders** | Order Details Modal (`OrderDetailsModal.tsx`) | `GET /api/v1/admin/orders/:id` | `params: { id }` | Full order items, customer, delivery address, dispatch history, status history, cancellation/refund status | `orders:view` | `Order`, `OrderItem`, `ProductVariant`, `OrderStatusHistory`, `DeliveryAssignment`, `OrderCancellation`, `RefundRecord` (`20261124010000`, `20261124030000`) | **`DONE`** |
| **Orders** | Cancel Order Action (`OrderCancelModal.tsx`) | `POST /api/v1/admin/orders/:id/cancel` | `{ reason: string, remarks?: string, triggerRefund?: boolean }` | `{ success: true, orderId, status: "CANCELLED", refundInitiated: boolean }` | `orders:cancel` | `Order`, `OrderStatusHistory`, `OrderCancellation`, `RefundRecord`, `AdminAuditLog` (`20261124010000`, `20261124030000`) | **`DONE`** |
| **Orders** | Manually Assign Rider Action | `PATCH /api/v1/admin/orders/:id/assign-rider` | `{ riderId: string, notes?: string }` | `{ success: true, orderId, orderStatus, status: "PENDING_ACCEPTANCE", assignment: { id, riderId, status } }` | `orders:assign_rider` | `Order`, `Rider`, `DeliveryAssignment`, `OrderStatusHistory`, `AdminAuditLog` (`20261124010000`, `20261124020000`, `20261124030000`) | **`DONE`** |
| **Orders** | Dispatch Assignment Mode Toggle | `PUT /api/v1/admin/settings?group=orders` | `{ assignmentMode: "Manual" \| "Auto" }` | Updated settings group | `admin:manage` | `SystemSetting`, `AdminAuditLog` (`20261124010000_core_admin_and_catalogue`) | **`DONE`** |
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
| **Reports** | Sales Reports Summary & Trend Chart | `GET /api/v1/admin/reports/sales` | None | `{ summary, dailyTrends }` | `reports:view` | `Order` (`20261124030000_core_customers_and_orders`) | **`DONE`** |
| **Reports** | Vendor Performance Report Table | `GET /api/v1/admin/reports/vendors` | None | `{ items: Array<{ vendorId, name, orderCount, revenuePaisa, rating }> }` | `reports:view` | `Vendor`, `Order` (`20261124020000`, `20261124030000`) | **`DONE`** |
| **Reports** | Rider Logistics & On-time Delivery Report Table | `GET /api/v1/admin/reports/riders` | None | `{ items: Array<{ riderId, name, deliveriesCompleted, onTimePct, ratingAverage }> }` | `reports:view` | `Rider` (`20261124020000_core_vendors_riders_documents`) | **`DONE`** |
| **Reports** | Export Reports to CSV / PDF | `GET /api/v1/admin/reports/export` | `?tab=sales&period=30d&format=csv` | Streaming file attachment | `reports:view` | `Order`, `Vendor`, `Rider`, `AdminAuditLog` (`20261124010000`) | **`MISSING`** |
| **Staff & RBAC** | Staff Members List Table | `GET /api/v1/admin/staff` | None | `{ items: Array<{ id, fullName, email, phone, roleName, status, lastActiveAt }> }` | `staff:view` | `User`, `Role`, `AdminProfileAssignment`, `PermissionProfile` (`20261118045231`, `20261124010000`) | **`DONE`** |
| **Staff & RBAC** | System Permission Profiles & Roles List | `GET /api/v1/admin/roles` | None | `{ roles: Array<{ id, name, description, permissions: string[] }> }` | `staff:view` | `PermissionProfile`, `ProfilePermission`, `Permission` (`20261118045231`, `20261124010000`) | **`DONE`** |
| **Staff & RBAC** | Invite Staff Member Modal | `POST /api/v1/admin/staff/invite` | `{ email, fullName, roleName }` | `{ success: true, invitationId, email, fullName, roleName, expiresAt }` | `staff:manage` | `AdminInvitation`, `PermissionProfile`, `AdminAuditLog` (`20261124010000`) | **`DONE`** |
| **Staff & RBAC** | Accept Staff Invitation & Set Credential | `POST /api/v1/auth/accept-invite` | `{ invitationToken, password }` | `{ success: true, userId, message }` | None (Public token-gated) | `AdminInvitation`, `User`, `Credential`, `AuthAuditLog` (`20261118045231`, `20261124010000`) | **`MISSING`** |
| **Staff & RBAC** | Update Staff Profile / Role Assignment | `PATCH /api/v1/admin/staff/:id/role` | `{ roleName: string }` | `{ success: true, staffId, newRole }` | `staff:manage` | `AdminProfileAssignment`, `PermissionProfile`, `AdminAuditLog` (`20261124010000`) | **`DONE`** |
| **Staff & RBAC** | Toggle Staff Account Active Status | `PATCH /api/v1/admin/staff/:id/status` | `{ isActive: boolean }` | `{ success: true, staffId, isActive }` | `staff:manage` | `User`, `AdminAuditLog` (`20261118045231`, `20261124010000`) | **`PARTIAL`** |
| **Staff & RBAC** | Granular Staff Direct Permission Overrides Modal | `PUT /api/v1/admin/staff/:id/permissions` | `{ permissionKeys: string[] }` | `{ success: true, staffId, directPermissionsCount: number }` | `staff:manage` | `StaffDirectPermission`, `Permission`, `AdminAuditLog` (`20261118045231`, `20261124010000`) | **`MISSING`** |
| **Staff & RBAC** | Save Role Permissions Matrix (`saveRolePermissions`) | `PUT /api/v1/admin/roles/:id/permissions` | `{ permissions: string[] }` | `{ success: true, roleId, permissions: string[] }` | `staff:manage` | `PermissionProfile`, `ProfilePermission`, `AdminAuditLog` (`20261124010000`) | **`BLOCKED`** |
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
| **Settings: Ops Policy**| Planned "Operations with Admin" Tab: View Dynamic Service Policies (`OpsPolicy`) | `GET /api/v1/admin/settings/ops-policies` | None | `{ policies: Array<{ id, policyKey, policyName, config, effectiveFrom, effectiveTo }> }` | `admin:view` | `OpsPolicy` (`20261124010000_core_admin_and_catalogue`) | **`MISSING`** |
| **Settings: Ops Policy**| Planned "Operations with Admin" Tab: Upsert Service Policy Rule | `PUT /api/v1/admin/settings/ops-policies/:key` | `{ policyName: string, config: Json, effectiveFrom?: string, effectiveTo?: string }` | Updated policy record | `admin:manage` | `OpsPolicy`, `AdminAuditLog` (`20261124010000`) | **`MISSING`** |
| **Settings: Gate** | Verify Master Password & Issue 15-Minute Elevated Session Token | `POST /api/v1/admin/auth/verify-settings-access` | `{ password: string }` | `{ success: true, settingsAccessToken: string, expiresIn: 900 }` | `settings:access` | `Credential`, `AdminAuditLog` (`20261118045231`, `20261124010000`) | **`DONE`** |
| **Global: Header** | Global Entity & Shortcut Search Bar (`Ctrl+K` in `GlobalSearch.tsx`) | `GET /api/v1/admin/search` | `?q=query` | `{ results: Array<{ id, title, subtitle, category: "Order" \| "Vendor" \| "Rider" \| "Page", path }> }` | `dashboard:view` | `Order`, `Vendor`, `Rider`, `Product` (`20261124010000`, `20261124020000`, `20261124030000`) | **`MISSING`** |
| **Global: Profile** | Current Admin Profile Details (`AdminProfileMenu.tsx`) | `GET /api/v1/admin/me` | None | `{ id, fullName, email, phone, roleName, directPermissions: string[] }` | `staff:view` | `User`, `AdminProfileAssignment`, `PermissionProfile` (`20261118045231`, `20261124010000`) | **`MISSING`** |
| **Global: Profile** | Edit Personal Admin Profile (Name, phone) | `PATCH /api/v1/admin/me` | `{ fullName?: string, phone?: string }` | `{ success: true, user: { id, fullName, phone } }` | `staff:manage` | `User`, `AdminAuditLog` (`20261118045231`, `20261124010000`) | **`MISSING`** |
| **Global: Profile** | Admin Logout & Revoke Session Family | `POST /api/v1/auth/logout` | `{ refreshToken: string }` | `{ success: true }` | None (Bearer Authenticated) | `SessionFamily`, `Session`, `RevocationEntry` (`20261118045231_init_central_auth`) | **`DONE`** |
| **Global: Alerts** | Fetch Real-Time Admin Operational Notifications | `GET /api/v1/admin/notifications` | None | `{ notifications: AdminNotificationItem[], unreadCount: number }` | `notifications:view` | `Document`, `Product`, `Order`, `SettlementBatch` (`20261124010000`, `20261124020000`, `20261124030000`, `20261124040000`) | **`DONE`** |
| **Global: Alerts** | Mark Single Notification Read Action | `PATCH /api/v1/admin/notifications/:id/read` | `params: { id }` | `{ success: true }` | `notifications:manage` | **In-Memory Only** (Missing `AdminNotificationRead` table) | **`PARTIAL`** |
| **Global: Alerts** | Mark All Notifications Read Action | `POST /api/v1/admin/notifications/mark-all-read` | None | `{ success: true }` | `notifications:manage` | **In-Memory Only** (Missing `AdminNotificationRead` table) | **`PARTIAL`** |
| **Global: Support** | Load On-Call Contacts & Operational Runbooks | `GET /api/v1/admin/support/contact` | None | `{ contacts, runbooks, recentTickets }` | `support:view` | Static System Config + In-Memory Tickets | **`DONE`** |
| **Global: Support** | Submit Internal Engineering Support Ticket | `POST /api/v1/admin/support/ticket` | `{ subject, category, priority, description }` | `{ id, ticketNumber, subject, status: "OPEN", createdAt }` | `support:manage` | **In-Memory Array** (Missing `SupportTicket` table) | **`PARTIAL`** |

---

## 1. Summary Count Table per Section

| Section / Page Domain | Total Endpoints Needed | DONE | PARTIAL | MISSING | BLOCKED |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Dashboard** | 11 | 8 | 3 | 0 | 0 |
| **Document Verification (KYC)** | 6 | 4 | 1 | 0 | 1 |
| **Vendors & Vendor Details** | 6 | 4 | 0 | 2 | 0 |
| **Riders & Rider Details** | 7 | 4 | 1 | 2 | 0 |
| **Orders & Dispatch** | 7 | 5 | 0 | 2 | 0 |
| **Catalogue (Categories & Brands)** | 8 | 8 | 0 | 0 | 0 |
| **Catalogue (Products & Inventory)** | 10 | 8 | 0 | 1 | 1 |
| **Finance (Overview, Settlements, Commissions)** | 9 | 6 | 2 | 1 | 0 |
| **Finance (Wallet, Coupons, Taxes, Payments)** | 12 | 2 | 0 | 9 | 1 |
| **Reports & Analytics** | 4 | 3 | 0 | 1 | 0 |
| **Staff & RBAC Governance** | 8 | 4 | 1 | 2 | 1 |
| **Audit Logs** | 3 | 1 | 1 | 1 | 0 |
| **Settings (6 Tabs + Ops Policy + Gate)** | 9 | 7 | 0 | 2 | 0 |
| **Global Utilities (Search, Profile, Alerts, Support)** | 9 | 3 | 3 | 3 | 0 |
| **GRAND TOTALS** | **109** | **67** | **12** | **26** | **4** |

---

## 2. Detailed Breakdown: PARTIAL & BLOCKED Items

### Detailed Gap Analysis for PARTIAL Endpoints (12 Total)
1. **`GET /api/v1/admin/dashboard/metrics` (24h Orders Activity)**:
   - *What is missing:* Endpoint returns scalar totals (`ordersToday`, `revenueToday`). The frontend chart `OrdersActivityCard.tsx` requires an hourly time-series array (`Array<{ hour: string, count: number, volumePaisa: bigint }>`) grouped over the preceding 24 hours.
2. **`GET /api/v1/admin/dashboard/metrics` (SLA Metrics)**:
   - *What is missing:* Order fulfillment percentage and average dispatch SLA in minutes are not aggregated; currently hardcoded on the client.
3. **`GET /api/v1/admin/reports/vendors` (Dashboard Top Vendors)**:
   - *What is missing:* Does not accept `sortBy=revenue` or `limit` query parameters; returns unranked raw vendor aggregations.
4. **`GET /api/v1/admin/verification/applicants` (KYC Facet Stats)**:
   - *What is missing:* The stat cards on `DocumentVerificationPage.tsx` require counts broken down by `PENDING`, `UNDER_REVIEW`, `APPROVED`, and `REJECTED`. The current endpoint only returns the total count for the filtered query, forcing the frontend to make 4 separate HTTP requests or guess counts.
5. **`GET /api/v1/admin/riders/locations` (Rider Geo Fleet)**:
   - *What is missing:* `GET /riders/:id` exposes individual coordinates, but there is no fleet-wide polling endpoint returning active coordinates (`latitude`, `longitude`, `availability`, `lastPingAt`) for all `ONLINE` riders.
6. **`GET /api/v1/admin/finance/overview` (Historical Time-Series)**:
   - *What is missing:* Overview returns current totals; missing historical daily GMV and commission trend arrays needed for charts in `FinanceOverviewPage.tsx`.
7. **`GET /api/v1/admin/finance/settlements/:id/payouts`**:
   - *What is missing:* Settlement batches are listed and locked, but individual vendor and rider payout items (`Payout` model) are not returned as an itemized breakdown.
8. **`PATCH /api/v1/admin/staff/:id/status`**:
   - *What is missing:* Dedicated toggle endpoint to deactivate/reactivate staff without modifying their assigned role profile.
9. **`GET /api/v1/admin/audit-logs/:id`**:
   - *What is missing:* Detailed single-record audit log inspection route for viewing the complete JSON diff payload.
10. **`PATCH /api/v1/admin/notifications/:id/read`**:
    - *What is missing:* Tracked only in a transient JavaScript `Set<string>` in memory; read receipts are lost upon server restart or load balancer worker recycling.
11. **`POST /api/v1/admin/notifications/mark-all-read`**:
    - *What is missing:* In-memory only; lacks database persistence.
12. **`POST /api/v1/admin/support/ticket`**:
    - *What is missing:* Generates an ID and writes an `AuthAuditLog` event, but stores the actual ticket payload in an in-memory array (`inMemoryTickets = []`) because no `SupportTicket` table exists.

### Unblocking Roadmap for BLOCKED Endpoints (4 Total)
1. **`GET /api/v1/admin/files/:id/view-url` (KYC Asset Streaming)**:
   - *Blocker:* `FileAsset` exists in schema, but there is no S3/Cloud storage client configured to generate time-limited presigned GET URLs for sensitive government documents.
   - *How to Unblock:* Provision S3 / Cloudflare R2 bucket credentials and implement `StorageService.getPresignedDownloadUrl(fileAsset.storageKey)`.
2. **`POST /api/v1/admin/files/presigned-url` (Product Image Uploads)**:
   - *Blocker:* Frontend currently bypasses the backend and uploads directly to unsigned Cloudinary presets.
   - *How to Unblock:* Implement `POST /api/v1/admin/files/presigned-url` to generate secure, pre-authenticated PUT URLs and register the resulting `FileAsset` record in PostgreSQL.
3. **`POST /api/v1/admin/finance/payments/:id/sync` (Gateway Webhook Nodal Sync)**:
   - *Blocker:* Requires active payment gateway credentials (Razorpay / Cashfree) and an external gateway API client to query payment reconciliation status out-of-band.
   - *How to Unblock:* Configure `PAYMENT_GATEWAY_KEY` and implement provider polling adapter.
4. **`PUT /api/v1/admin/roles/:id/permissions` (System Profile Permission Matrix Save)**:
   - *Blocker:* `PermissionProfile.isSystem` is `true` for Super Admin, Operations, Finance, and Support. Mutating system profiles dynamically risks corrupting foundational authorization baselines.
   - *How to Unblock:* Architectural decision: enforce that system profiles are immutable baselines, while custom roles (`isSystem = false`) are freely editable via `POST /roles` and `PUT /roles/:id/permissions`.

---

## 3. Schema Gaps & Proposed Additive Migrations

To support all missing and partial features without breaking runtime permissions or altering existing migrations, the following **additive migrations** are proposed:

### Proposed Additive Migration: `20261126120000_admin_features_completion`

```sql
-- 1. Persistent Admin Notification Read Receipts
CREATE TABLE "AdminNotificationRead" (
    "id" TEXT NOT NULL,
    "adminUserId" TEXT NOT NULL,
    "notificationId" TEXT NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminNotificationRead_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AdminNotificationRead_adminUserId_notificationId_key" 
ON "AdminNotificationRead"("adminUserId", "notificationId");
CREATE INDEX "AdminNotificationRead_adminUserId_idx" ON "AdminNotificationRead"("adminUserId");

ALTER TABLE "AdminNotificationRead" ADD CONSTRAINT "AdminNotificationRead_adminUserId_fkey" 
FOREIGN KEY ("adminUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 2. Internal Engineering & Operational Support Tickets
CREATE TYPE "SupportTicketCategory" AS ENUM (
    'BUG_REPORT', 
    'PAYMENT_GATEWAY', 
    'DISPATCH_SYSTEM', 
    'DATABASE_SYNC', 
    'ACCESS_PERMISSION', 
    'FEATURE_REQUEST', 
    'OTHER'
);

CREATE TYPE "SupportTicketPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');
CREATE TYPE "SupportTicketStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');

CREATE TABLE "SupportTicket" (
    "id" TEXT NOT NULL,
    "ticketNumber" TEXT NOT NULL,
    "adminUserId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "category" "SupportTicketCategory" NOT NULL,
    "priority" "SupportTicketPriority" NOT NULL DEFAULT 'MEDIUM',
    "description" TEXT NOT NULL,
    "status" "SupportTicketStatus" NOT NULL DEFAULT 'OPEN',
    "resolvedAt" TIMESTAMP(3),
    "resolvedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupportTicket_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SupportTicket_ticketNumber_key" ON "SupportTicket"("ticketNumber");
CREATE INDEX "SupportTicket_adminUserId_idx" ON "SupportTicket"("adminUserId");
CREATE INDEX "SupportTicket_status_priority_idx" ON "SupportTicket"("status", "priority");

ALTER TABLE "SupportTicket" ADD CONSTRAINT "SupportTicket_adminUserId_fkey" 
FOREIGN KEY ("adminUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SupportTicket" ADD CONSTRAINT "SupportTicket_resolvedByUserId_fkey" 
FOREIGN KEY ("resolvedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 3. Product-to-Vendor Direct Ownership Association
-- In schema.prisma, Product only links to Category and Brand.
-- Add nullable vendorId to allow vendor-submitted catalog products.
ALTER TABLE "Product" ADD COLUMN "vendorId" TEXT;
CREATE INDEX "Product_vendorId_idx" ON "Product"("vendorId");
ALTER TABLE "Product" ADD CONSTRAINT "Product_vendorId_fkey" 
FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 4. Grant Runtime Permissions to fillcart_app_user
GRANT SELECT, INSERT, UPDATE ON "AdminNotificationRead" TO fillcart_app_user;
GRANT SELECT, INSERT, UPDATE ON "SupportTicket" TO fillcart_app_user;
```

---

## 4. Shared Concerns Architecture

### 1. File Upload & Download Pipeline (KYC & Product Media)
* **Current State:** Frontend uses direct, unsigned Cloudinary uploads with Data URL fallback (`cloudinaryService.ts`). Document verification loads mock preview URLs.
* **Architecture Solution:** Implement an S3/R2-compatible storage abstraction:
  - `POST /api/v1/admin/files/presigned-upload`: Accepts `{ filename, mimeType, fileSizeBytes, category }`, validates size/MIME whitelist, creates a `FileAsset` row with `storageKey = "uploads/${uuid}/${filename}"`, and returns a 15-minute presigned PUT URL.
  - `GET /api/v1/admin/files/:id/view-url`: Verifies admin permissions (`verification:view` for documents, `products:view` for media), generates a 5-minute presigned GET URL with `Content-Disposition: inline`.
  - Storage bucket isolation: KYC government documents must reside in a strictly private, non-public bucket (`fillcart-kyc-documents`), while product photos reside in a CDN-cached public bucket (`fillcart-media-public`).

### 2. Streaming CSV & Excel Exports
* **Current State:** Export buttons on Vendors, Riders, Orders, and Audit Logs trigger browser mock timeouts or alert toasts.
* **Architecture Solution:** Never buffer full datasets in Node.js process memory:
  - Implement streaming cursor queries using Prisma (`prisma.order.findMany({ cursor: ... })` or PostgreSQL server-side cursors).
  - Pipe rows through `csv-stringify` directly into the HTTP response stream (`Content-Type: text/csv`, `Transfer-Encoding: chunked`).
  - Cap maximum export window to 30 days or 50,000 records per export; enforce strict rate limits (maximum 3 exports per admin per 10 minutes) to prevent database denial-of-service.

### 3. Unified Global Search
* **Current State:** `GlobalSearch.tsx` executes against a static client-side array `SEARCH_DATABASE` of 30 mock items.
* **Architecture Solution:**
  - Route: `GET /api/v1/admin/search?q=:query`
  - When query matches `ORD-` prefix: executes targeted index query against `Order.orderNumber`.
  - When query is alphanumeric: executes concurrent parallel queries (`Promise.all`) using PostgreSQL ILIKE / prefix indexes:
    1. `Vendor.findMany({ where: { businessName: { startsWith: q, mode: 'insensitive' } }, take: 4 })`
    2. `Rider.findMany({ where: { fullName: { startsWith: q, mode: 'insensitive' } }, take: 4 })`
    3. `Product.findMany({ where: { name: { startsWith: q, mode: 'insensitive' } }, take: 4 })`
  - Returns unified JSON array: `Array<{ id, title, subtitle, category: 'Order' | 'Vendor' | 'Rider' | 'Product', path }>` within 50ms SLA.

### 4. Concurrency, Locking & Idempotency
* All state mutations and financial actions (`orders/:id/cancel`, `orders/:id/assign-rider`, `finance/settlements/:id/process`, `finance/wallets/:id/adjust`) must:
  1. Enforce transactional consistency with `prisma.$transaction`.
  2. Implement optimistic concurrency checks (`where: { id, updatedAt: existing.updatedAt }`) to prevent lost updates or double-clicks.
  3. Support client-supplied `Idempotency-Key` headers stored in Redis/DB with 24-hour expiration for payment and payout disbursements.

---

## 5. Recommended Build Order (Batches 1 to 6)

```mermaid
flowchart TD
    B1["Batch 1: Staff, Roles & Authentication<br/>(6 endpoints)"] --> B2["Batch 2: Global Search, Admin Profile & Persistent Alerts<br/>(7 endpoints)"]
    B2 --> B3["Batch 3: Finance Ledger (Wallets, Payments, Taxes, Coupons)<br/>(11 endpoints)"]
    B3 --> B4["Batch 4: Streaming Exports & File Storage Pipeline<br/>(8 endpoints)"]
    B4 --> B5["Batch 5: Operations Policies & Emergency Controls<br/>(3 endpoints)"]
    B5 --> B6["Batch 6: Advanced Analytics & Logistics Telemetry<br/>(7 endpoints)"]
```

### Batch 1: Staff Onboarding, RBAC Matrix & Profile Persistence
* **Estimated Endpoints:** 6 endpoints
* **Scope:**
  - `POST /api/v1/auth/accept-invite`: Staff invitation acceptance and credential creation.
  - `PATCH /api/v1/admin/staff/:id/status`: Dedicated active/deactivate toggle.
  - `PUT /api/v1/admin/staff/:id/permissions`: Direct staff permission overrides (`StaffDirectPermission`).
  - `POST /api/v1/admin/roles`: Create custom `PermissionProfile`.
  - `PUT /api/v1/admin/roles/:id/permissions`: Update custom profile permissions.
* **Dependencies & Pre-Decisions:**
  - Establish that system profiles (`Super Admin`, `Operations`, `Finance`, `Support`) cannot be mutated; only custom profiles can be modified.
  - Token hashing scheme for `AdminInvitation.tokenHash`.

### Batch 2: Global Search, Admin Profile & Persistent Notifications
* **Estimated Endpoints:** 7 endpoints
* **Scope:**
  - `GET /api/v1/admin/me`: Fetch authenticated admin profile details.
  - `PATCH /api/v1/admin/me`: Edit admin profile information.
  - `GET /api/v1/admin/search`: High-performance multi-entity search endpoint.
  - Apply Additive Migration for `AdminNotificationRead` and `SupportTicket`.
  - Re-wire `notifications.service.ts` to persist read receipts to `AdminNotificationRead`.
  - Re-wire `support.service.ts` to persist tickets to `SupportTicket`.

### Batch 3: Complete Finance Ledger (Wallets, Payments, Taxes, Coupons)
* **Estimated Endpoints:** 11 endpoints
* **Scope:**
  - Wallet overview, transactions ledger, and admin adjustments (`GET/POST /finance/wallets/...`).
  - Live payment gateway transactions list and receipt view (`GET /finance/payments/...`).
  - Tax slabs list, update, and GSTR reporting (`GET/PUT /finance/taxes/...`).
  - Coupon status toggles, edits, and redemptions history (`PATCH/GET /finance/coupons/...`).
  - Itemized settlement payouts list (`GET /finance/settlements/:id/payouts`).
* **Dependencies & Pre-Decisions:**
  - All database tables already exist in `20261124040000_core_finance`.

### Batch 4: Streaming Exports & S3 Presigned File Storage
* **Estimated Endpoints:** 8 endpoints
* **Scope:**
  - Presigned upload and download endpoints (`/files/presigned-url`, `/files/:id/view-url`).
  - Streaming CSV exports for Vendors, Riders, Orders, Audit Logs, and Tax Reports.
  - Bank NACH/NEFT settlement disbursement file download (`GET /finance/settlements/:id/export`).
* **Dependencies & Pre-Decisions:**
  - Cloud storage bucket provisioning and credentials.

### Batch 5: Operations Policies & Emergency Controls
* **Estimated Endpoints:** 3 endpoints
* **Scope:**
  - Implement planned "Operations with Admin" tab using existing `OpsPolicy` table (`GET/PUT /settings/ops-policies/...`).
  - Support emergency platform killswitches, rain/surge pricing multipliers, and holiday dispatch rules.

### Batch 6: Advanced Analytics & Logistics Telemetry
* **Estimated Endpoints:** 7 endpoints
* **Scope:**
  - Hourly 24h order activity bucketing.
  - Real-time online rider location telemetry polling (`GET /riders/locations`).
  - PDF invoice generation for customer orders.

---

## 6. Frontend Mock-Only Features & Simplification Recommendations

### Features That Currently Have No Backend (Pure Mock)
1. **Cloudinary Direct Unsigned Uploads (`cloudinaryService.ts`):** Directly attempts to upload packaging and KYC images to third-party Cloudinary using client-side keys; falls back to raw data URLs in local memory.
2. **Order Receipt Modal (`ReceiptModal.tsx`):** Purely generates an in-browser mock HTML receipt without querying or validating official tax invoice records.
3. **Financial Statement Generation Modal (`GenerateStatementModal.tsx`):** Emits simulated download progress bars and generates mock CSV files on the client.
4. **Export Buttons Across All Tables:** Clicking "Export to CSV" on Orders, Vendors, Riders, Audit Logs, and Taxes currently calls mock delays and triggers fake browser downloads.
5. **Global Search Database (`GlobalSearch.tsx`):** Searches a hardcoded static array of 30 mock strings.
6. **Support Runbooks & Ticket Creation (`AdminSupportModal.tsx`):** Displays static runbook text and stores created tickets in an in-memory array that resets on server reload.

### Recommended Frontend Simplifications & Removals
1. **Remove In-Browser Role Switcher (`AdminProfileMenu.tsx`):**
   - *Issue:* The profile menu contains tabs allowing the user to switch their active role (`Super Admin`, `Operations`, `Finance`, `Support`) on the fly inside the browser.
   - *Recommendation:* Remove this dev-only toggle in production. Staff roles must be governed strictly by the JWT identity and `AdminProfileAssignment` table in the database.
2. **Consolidate Duplicate Export Modals:**
   - *Issue:* Multiple custom export dialogs (`GenerateStatementModal`, `ExportModal`) exist with duplicate date pickers and format dropdowns.
   - *Recommendation:* Unify into a single, standardized `<ExportButton endpoint="/api/v1/admin/.../export" />` component that handles stream downloads and toast notifications automatically.
3. **Remove Client-Side Mock Fallback Mode (`VITE_USE_MOCK_API`):**
   - *Issue:* Dual code paths in `adminApi.ts` check `if (isMockMode())` and return stale data from `staffData.ts` or `products.ts`, masking real backend errors during integration testing.
   - *Recommendation:* Deprecate `isMockMode()`; ensure the dashboard fails visibly with clear connection error boundaries when the backend is unreachable.
