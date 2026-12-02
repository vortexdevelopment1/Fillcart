# Fillcart Customer Website — Frontend-to-Backend Integration Readiness Audit & Plan

> **Document Type:** Read-Only Integration Readiness & Gap Analysis Audit  
> **Target Scope:** Customer Frontend (`apps/website/frontend`) to Customer Backend (`apps/website/backend`)  
> **Auditor:** Antigravity Engineering AI Assistant  
> **Date:** November 30, 2026  
> **Status:** Final Read-Only Baseline (No Code Changed)  
> **Reference Inputs:** `docs/FRONTEND_PAGE_INVENTORY.md`, `docs/API_AUDIT.md`, `README.md`, backend routes & repositories, frontend components, config & services.

---

## 1. Executive Summary Table

Below is the master summary of all **22 VISIBLE pages** in the Customer Storefront (excluding the already-completed Checkout & Payment flow).

| # | Page / Route | Primary UI Component | Backend Feeder Endpoints | MISSING in Backend (Count) | Contract Mismatches | Effort | Rec. Order |
|---|---|---|---|:---:|---|:---:|:---:|
| 1 | **Home (`/`)** | `AppKartHome.jsx` | `GET /api/v1/home`, `GET /api/v1/stores`, `GET /api/v1/categories`, `GET /api/v1/products` | **3** (`distance`, `badge`, `eyebrow/themeColor`) | None (Composite `/home` exists) | **M** | **#1** |
| 2 | **Stores Listing (`/stores`)** | `StoresListingPage.jsx` | `GET /api/v1/stores` | **2** (`distanceKm`, `deliveryTimeEstimate`) | Distance calculation missing in backend | **S** | **#2** |
| 3 | **Store Detail (`/store/:slug`)** | `StoreDetailPage.jsx` | `GET /api/v1/stores/:slug`, `GET /api/v1/stores/:slug/products` | **4** (`verified`, `ratingCount`, `freeDeliveryAbove`, `tags`) | Subcategory/brand filters client-side | **M** | **#3** |
| 4 | **Category Listing (`/category/:slug`)** | `CategoryListingPage.jsx` | `GET /api/v1/categories/:slug`, `GET /api/v1/products?category=...` | **3** (`subcategories`, `banner`, `discountPercent`) | Filter params (brand, discount, inStock) not in backend schema | **L** | **#5** |
| 5 | **Search Results (`/search`)** | `SearchResultsPage.jsx` | `GET /api/v1/search?q=...`, `GET /api/v1/search/suggestions` | **2** (`similarProducts`, `searchScore`) | `limit` capped at 20 (UI requests 100); category filter missing in `/search` | **M** | **#4** |
| 6 | **Product Detail (`/product/:slug`)** | `ProductDetailPage.jsx` | `GET /api/v1/products/:slug`, `GET /api/v1/delivery-slots`, `GET /api/v1/products/:slug/reviews` | **6** (`tagline`, `boughtThisWeek`, `packSizes`, `highlights`, `info`, `seller.orders`) | Pack sizes variants missing in flat DB model | **L** | **#6** |
| 7 | **Cart Sidebar / Page (`/cart`)** | `CartPage.jsx` | `GET /api/v1/cart`, `POST /api/v1/cart/items`, `PATCH /api/v1/cart/items/:id`, `DELETE /api/v1/cart/items/:id`, `POST /api/v1/coupons/apply` | **0** | Item identifier (UUID vs slug) synced | **S** | **#7** |
| 8 | **Wishlist (`/wishlist`)** | `WishlistPage.jsx` | `GET /api/v1/wishlist`, `POST /api/v1/wishlist`, `DELETE /api/v1/wishlist/:productId` | **0** | UI stores in `localStorage`; requires login merge | **S** | **#8** |
| 9 | **Payment Offers (`/offers/payment`)** | `PaymentOffersPage.jsx` | `GET /api/v1/offers?type=...` | **2** (`termsUrl`, `details[]` array) | DB stores `description` string, UI expects bullet array | **S** | **#9** |
| 10 | **Profile Orders (`/profile/orders`)** | `ProfileOrders.jsx` | `GET /api/v1/orders`, `GET /api/v1/orders/:orderId/track` | **1** (`vendorName`) | **Status Casing** (`"Placed"` vs `"PLACED"`), `item.price` vs `item.unitPrice` | **M** | **#10** |
| 11 | **Profile Addresses (`/profile/addresses`)** | `ProfileAddresses.jsx` | `GET /api/v1/addresses`, `POST /api/v1/addresses`, `PATCH /api/v1/addresses/:id`, `DELETE /api/v1/addresses/:id` | **0** | **HTTP Method** (`PUT` vs `PATCH`), **Field Names** (`name` vs `fullName`, `addressLine1` vs `line1`) | **M** | **#11** |
| 12 | **Profile Prescriptions (`/profile/prescriptions`)** | `ProfilePrescriptions.jsx` | `GET /api/v1/prescriptions`, `POST /api/v1/prescriptions`, `DELETE /api/v1/prescriptions/:id` | **0** | **Binary Multipart Mismatch:** UI sends `multipart/form-data`, backend expects JSON `{ fileUrl }` | **L** | **#12** |
| 13 | **Profile Account (`/profile/account`)** | `ProfileAccount.jsx` | `GET /api/v1/me/profile`, `PATCH /api/v1/me/profile` | **2** (`dateOfBirth`, `notifications`) | **Path & Method:** UI calls `PUT /customer/profile`, backend is `PATCH /me/profile`; `name` vs `fullName` | **S** | **#13** |
| 14 | **Profile Catch-All (`/profile/:tab`)** | `UserProfilePage.jsx` | All Profile endpoints above | **2** (Same as individual profile tabs) | Shared mismatches from tabs 10-13 | **M** | **#14** |
| 15 | **Customer Login (`/login`)** | `CustomerLoginPage.jsx` | Central Auth `POST /api/v1/auth/login` | **0** | None (Central Auth port 4000 live) | **S** | **#0** (Pre-req) |
| 16 | **Customer Register (`/register`)** | `CustomerRegistrationPage.jsx` | Central Auth `POST /api/v1/auth/register`, `POST /api/v1/auth/otp/*` | **0** | None (Central Auth port 4000 live) | **S** | **#0** (Pre-req) |
| 17 | **Support & FAQs (`/support`)** | `SupportPage.jsx` | `GET /api/v1/faqs`, `POST /api/v1/support/messages` | **1** (`feedbackGiven`) | Local bot simulator vs live ticket API | **S** | **#15** |
| 18 | **Careers Listing & Apply (`/careers`)** | `CareersPage.jsx` | `GET /api/v1/careers/openings`, `POST /api/v1/careers/applications` | **1** (`resumeUrl` file upload) | UI has file input, backend expects URL string | **M** | **#16** |
| 19 | **Blog Posts & Press (`/blog`)** | `BlogPage.jsx` | `GET /api/v1/blogs`, `GET /api/v1/blogs/:slug`, `POST /api/v1/newsletter/subscribe` | **1** (`authorRole`) | Slug matching vs numeric mock ID | **S** | **#17** |
| 20 | **Contact Us (`/contact`)** | `ContactPage.jsx` | `POST /api/v1/contact` | **0** | None (Exact 1:1 schema match) | **S** | **#18** |
| 21 | **Become Vendor (`/become-vendor`)** | `BecomeVendorPage.jsx` | `POST /api/v1/partners/vendor-applications` | **0** | None (Exact 1:1 schema match) | **S** | **#19** |
| 22 | **Become Rider (`/become-rider`)** | `BecomeRiderPage.jsx` | `POST /api/v1/partners/rider-applications` | **0** | None (Exact 1:1 schema match) | **S** | **#20** |

---

## 2. Page-by-Page Field-Level Gap Analysis

### 2.1 Home Page (`/`)
* **Frontend Component:** `src/features/home/AppKartHome.jsx:24-307`
* **Data Sources Currently Used:**
  - `stores`: hardcoded `stores` in `src/lib/data/storesData.js:14-118` (used at `AppKartHome.jsx:29`)
  - `popularProducts`: `POPULAR_PRODUCTS` in `src/lib/config/popularProducts.js:6-66` (`AppKartHome.jsx:33`)
  - `homeProducts`: `HOME_ESSENTIALS_PRODUCTS` in `src/lib/config/homeEssentialsProducts.js:6-66` (`AppKartHome.jsx:37`)
  - `dailyCareProducts`: `DAILY_CARE_PRODUCTS` in `src/lib/config/dailyCareProducts.js:6-66` (`AppKartHome.jsx:41`)
  - `chillProducts`: `CHILL_FROZEN_PRODUCTS` in `src/lib/config/chillFrozenProducts.js:6-66` (`AppKartHome.jsx:45`)
  - `categories`: `SHOP_BY_CATEGORY` in `src/lib/config/shopByCategory.js:13-108` (`AppKartHome.jsx:172`)
  - `heroBanners`: `HomeBannerCarousel.jsx:34-45`
  - `offerBanners`: `OfferBannersRow.jsx:18-40`

#### Field Mapping Table
| UI Field | Backend Field | Match Type | Notes & File:Line Reference |
|---|---|:---:|---|
| `store.name` | `store.name` | **SAME** | `StoreCard.jsx:38` vs `serialize.js:47` |
| `store.slug` | `store.slug` | **SAME** | `StoreCard.jsx:39` vs `Store.slug` in schema |
| `store.cover` | `store.cover` / `coverImageUrl` | **SAME** | `serialize.js:50` maps `cover` fallback |
| `store.logo` | `store.logo` / `logoImageUrl` | **SAME** | `serialize.js:51` maps `logo` fallback |
| `store.rating` | `store.rating` | **SAME** | Decimal converted to Number via `serialize.js:9` |
| `store.deliveryTimeEstimate` | `store.deliveryTimeMin` + `Max` | **TRANSFORM** | UI expects string `"12 min"` (`StoreCard.jsx:66`). Backend has integers `deliveryTimeMin: 10, deliveryTimeMax: 20` |
| `store.distance` | N/A | ⚠️ **MISSING IN BACKEND** | UI reads `store.distance` (`StoreCard.jsx:72`). Backend has `latitude`, `longitude` without haversine distance calculator |
| `product.name` | `product.name` | **SAME** | `ProductCard.jsx:28` vs `Product.name` |
| `product.unit` | `product.unit` | **SAME** | `ProductCard.jsx:29` vs `Product.unit` |
| `product.price` | `product.price` | **SAME** | `ProductCard.jsx:30` vs `serialize.js:9` |
| `product.oldPrice` | `product.oldPrice` / `mrp` | **SAME** | `serialize.js:38` maps `oldPrice: mrp` |
| `product.image` | `product.image` / `primaryImageUrl` | **SAME** | `serialize.js:37` maps `image: primaryImageUrl` |
| `product.badge` | N/A | ⚠️ **MISSING IN BACKEND** | UI reads `product.badge` (`ProductCard.jsx:35`). Can be computed on client: `oldPrice > price ? '% OFF' : ''` |
| `category.name` | `category.name` | **SAME** | `CategoryCard.jsx:20` vs `Category.name` |
| `category.slug` | `category.slug` | **SAME** | `CategoryCard.jsx:21` vs `Category.slug` |
| `category.imageUrl` | `category.imageUrl` | **SAME** | `Category.imageUrl` in schema |
| `category.colorToken` | `category.colorToken` | **SAME** | `Category.colorToken` in schema |

* **Backend Endpoint:** `GET /api/v1/home` (composite) or parallel `GET /stores`, `GET /categories`, `GET /products?tag=popular`.
* **Server-side Logic Needed:** Filtering stores by active delivery radius/city (currently defaults to Indore).
* **State & Auth:** Guest mode (No auth required). Skeleton placeholders already coded (`AppKartHome.jsx:106-123`).

---

### 2.2 Stores Listing (`/stores`) & Store Detail (`/store/:slug`)
* **Frontend Components:** `src/features/stores/StoresListingPage.jsx:1-250` and `src/features/stores/StoreDetailPage.jsx:1-1570`
* **Data Sources Currently Used:** `getStore(slug)` from `src/lib/data/storesData.js:122-132`, `categoryProducts` from `categoryPageData.js`.

#### Field Mapping Table
| UI Field | Backend Field | Match Type | Notes & File:Line Reference |
|---|---|:---:|---|
| `store.name` | `store.name` | **SAME** | `StoreDetailPage.jsx:357` vs `Store.name` |
| `store.slug` | `store.slug` | **SAME** | `StoreDetailPage.jsx:344` vs `Store.slug` |
| `store.cover` | `store.coverImageUrl` | **SAME** | Handled by `formatStore` in `serialize.js:50` |
| `store.logo` | `store.logoImageUrl` | **SAME** | Handled by `formatStore` in `serialize.js:51` |
| `store.rating` | `store.rating` | **SAME** | `StoreDetailPage.jsx:505` (Serialized decimal) |
| `store.ratingCount` | `store.reviewCount` | **RENAME** | UI expects `ratingCount: "1.2K"` (`StoreDetailPage.jsx:505`), backend has `reviewCount: Int` (`schema.prisma:16`) |
| `store.verified` | N/A | ⚠️ **MISSING IN BACKEND** | UI checks `store.verified` (`StoreDetailPage.jsx:472`) to show blue verified pill. Backend has `isActive` |
| `store.tags` | N/A | ⚠️ **MISSING IN BACKEND** | UI displays subtitle string e.g. `"Organic • Fresh Produce • Daily Grocery"` (`StoreDetailPage.jsx:522`). Backend has `category: String?` |
| `store.freeDeliveryAbove` | `store.freeDeliveryThreshold` | **RENAME** | UI reads `freeDeliveryAbove` (`StoreDetailPage.jsx:354`), backend has `freeDeliveryThreshold` (`schema.prisma:23`) |
| `store.isOpen` | `store.openHours` | **TRANSFORM** | UI expects boolean `isOpen` (`StoreDetailPage.jsx:490`). Backend stores string `openHours: "07:00 - 22:00"` |
| `store.products[]` | `store.products[]` | **SAME** | `GET /api/v1/stores/:slug/products` returns product array |

* **Backend Endpoints:**
  - `GET /api/v1/stores` (Lists all active stores)
  - `GET /api/v1/stores/:slug` (Store hero & metadata)
  - `GET /api/v1/stores/:slug/products?page=1&limit=24` (Store catalog items)
* **Server-side Logic Needed:** Subcategory tabs and brand checkbox filters in `StoreDetailPage.jsx:70-150` currently run on client memory; backend endpoint should support `?category=...&brand=...`.
* **State & Auth:** Guest mode (No auth required). Empty store state at `StoreDetailPage.jsx:135`.

---

### 2.3 Category Listing (`/category/:slug`)
* **Frontend Component:** `src/features/catalog/CategoryListingPage.jsx:1-1307`
* **Data Sources Currently Used:** `categoryPages[slug]` and `categoryProducts` from `src/lib/data/categoryPageData.js:12-1400`.

#### Field Mapping Table
| UI Field | Backend Field | Match Type | Notes & File:Line Reference |
|---|---|:---:|---|
| `category.title` / `name` | `category.name` | **SAME** | `CategoryListingPage.jsx:945` vs `Category.name` |
| `category.slug` | `category.slug` | **SAME** | `CategoryListingPage.jsx:348` vs `Category.slug` |
| `category.heroImage` | `category.imageUrl` | **RENAME** | UI reads `heroImage` (`CategoryListingPage.jsx:23`), backend has `imageUrl` (`schema.prisma:48`) |
| `category.subcategories[]` | N/A | ⚠️ **MISSING IN BACKEND** | UI renders horizontal subcategory pills (`CategoryListingPage.jsx:343`). Backend has no subcategory table (only `Product.category` string) |
| `category.brands[]` | N/A | ⚠️ **MISSING IN BACKEND** | UI extracts filterable brand checklist (`CategoryListingPage.jsx:366`). Backend has `brand` on product, but no category-brands aggregation endpoint |
| `product.price` | `product.price` | **SAME** | `ListingProductCard.jsx:29` vs `Product.price` |
| `product.oldPrice` | `product.oldPrice` / `mrp` | **SAME** | Handled by `formatProduct` in `serialize.js:38` |
| `product.discountPercent` | N/A | **TRANSFORM** | UI filters by `discountPercent >= 15` (`CategoryListingPage.jsx:374`). Can be computed via `(mrp - price)/mrp * 100` |
| `product.inStock` | `product.inStock` | **SAME** | `CategoryListingPage.jsx:384` vs `Product.inStock: Boolean` |

* **Backend Endpoints:**
  - `GET /api/v1/categories/:slug` (Category metadata)
  - `GET /api/v1/products?category=:slug&sort=price_asc&page=1&limit=20` (Products)
* **Client Behaviours to Migrate to Server:**
  - Price slider filter (`Number(p.price) <= maxPrice` at line 362)
  - Sorting (`Price: Low to High`, `Price: High to Low`, `Popularity` mapped to backend `price_asc`, `price_desc`, `popular`)
  - Note: Frontend has sort option `"Discount"` (`CategoryListingPage.jsx:397`), which backend schema currently rejects (`product.validator.js:9`).
* **State & Auth:** Guest mode (No auth required). Skeleton grid at `CategoryListingPage.jsx:106-123`.

---

### 2.4 Search Results Page (`/search`)
* **Frontend Component:** `src/features/catalog/SearchResultsPage.jsx:1-233`
* **Data Sources Currently Used:** `productService.getProducts({ search, category, store })` and `searchCatalog(query)` from `src/lib/utils/searchUtils.js:120-250`.

#### Field Mapping Table
| UI Field | Backend Field | Match Type | Notes & File:Line Reference |
|---|---|:---:|---|
| `searchResult.products[]` | `response.products[]` | **SAME** | `search.service.js:13` returns formatted products array |
| `searchResult.categories[]` | `response.categories[]` | **SAME** | `search.service.js:15` returns matching categories |
| `searchResult.stores[]` | `response.stores[]` | **SAME** | `search.service.js:14` returns matching stores |
| `product.score` | N/A | ⚠️ **MISSING IN BACKEND** | Client assigns relevance score (`searchUtils.js:294`). Backend uses SQL `ILIKE` ranking |
| `similarProducts[]` | N/A | ⚠️ **MISSING IN BACKEND** | UI computes recommendations when 0 items match (`SearchResultsPage.jsx:77`). Backend returns empty array |

* **Backend Endpoints:**
  - `GET /api/v1/search?q=:query&limit=20` (Full search)
  - `GET /api/v1/search/suggestions?q=:query` (Quick dropdown suggestions)
* **Contract Gaps:**
  1. `SearchResultsPage.jsx:35` requests `limit: 100`. Backend `search.validator.js:15` enforces `max(20)`. Requesting 100 will trigger HTTP 400!
  2. UI passes `categoryFilter` and `storeFilter` (`SearchResultsPage.jsx:33-34`), but backend `searchQuerySchema` only accepts `q` and `limit`.
* **State & Auth:** Guest mode (No auth required). Empty search state with suggestions at `SearchResultsPage.jsx:180-220`.

---

### 2.5 Product Detail Page (`/product/:slug`)
* **Frontend Component:** `src/features/product/ProductDetailPage.jsx:1-1984`
* **Data Sources Currently Used:** `getProductDetail(slugOrId)` from `src/lib/data/productDetailData.js:14-220`.

#### Field Mapping Table
| UI Field | Backend Field | Match Type | Notes & File:Line Reference |
|---|---|:---:|---|
| `product.name` | `product.name` | **SAME** | `ProductDetailPage.jsx:179` vs `Product.name` |
| `product.slug` | `product.slug` | **SAME** | `ProductDetailPage.jsx:180` vs `Product.slug` |
| `product.price` | `product.price` | **SAME** | `Product.price` |
| `product.oldPrice` | `product.mrp` | **SAME** | Handled by `formatProduct` in `serialize.js:38` |
| `product.description` | `product.description` | **SAME** | `Product.description` |
| `product.gallery[]` | `product.imageUrls[]` | **RENAME** | UI reads `gallery` (`ProductDetailPage.jsx:193`). Backend has `imageUrls: String[]` (`schema.prisma:81`) |
| `product.tagline` | N/A | ⚠️ **MISSING IN BACKEND** | UI reads `tagline: "Fresh & Farm Sourced"` (`productDetailData.js:182`). Missing in DB |
| `product.boughtThisWeek` | N/A | ⚠️ **MISSING IN BACKEND** | UI shows `"5K+ bought this week"` pill (`productDetailData.js:186`). Missing in DB |
| `product.packSizes[]` | N/A | ⚠️ **MISSING IN BACKEND** | UI lets user select pack sizes (`ProductDetailPage.jsx:190-192`). Backend has no variant SKU table; each product is a single unit |
| `product.highlights[]` | N/A | ⚠️ **MISSING IN BACKEND** | UI renders 3 badge cards (`productDetailData.js:160-164`). Missing in DB |
| `product.info` (Key-Value) | N/A | ⚠️ **MISSING IN BACKEND** | UI renders spec table (Net Quantity, Storage, Shelf Life, Origin) (`productDetailData.js:165-171`). Missing in DB |
| `deliverySlots[]` | `slots[]` | **SAME** | Sourced from `GET /api/v1/delivery-slots?days=2` (`deliverySlot.service.js:46`) |
| `reviews.average` | `product.rating` | **SAME** | Sourced from `GET /api/v1/products/:slug/reviews` |
| `reviews.recentReviews` | `reviews[]` | **SAME** | Sourced from `GET /api/v1/products/:slug/reviews` |

* **Backend Endpoints:**
  - `GET /api/v1/products/:slug` (Product detail)
  - `GET /api/v1/delivery-slots?days=2` (Dynamic delivery slots)
  - `GET /api/v1/products/:slug/reviews` (Product reviews)
  - `POST /api/v1/products/:slug/reviews` (Submit new review - Auth required)
  - `POST /api/v1/products/:slugOrId/notify-me` (Restock alert when `inStock: false`)
* **State & Auth:**
  - Browsing, slots & review reading: Guest mode (No auth required).
  - Submitting review (`POST /reviews`) & Notify Me: Requires Auth or guest email/phone.

---

### 2.6 Wishlist Page (`/wishlist`)
* **Frontend Component:** `src/features/wishlist/WishlistPage.jsx:1-250` and `src/lib/context/WishlistContext.jsx:1-159`
* **Data Sources Currently Used:** `localStorage.getItem("fillcarts_wishlist_...")` (`WishlistContext.jsx:19`).

#### Field Mapping Table
| UI Field | Backend Field | Match Type | Notes & File:Line Reference |
|---|---|:---:|---|
| `wishlist.items[].id` | `item.id` | **SAME** | `WishlistItem.id` in `schema.prisma:188` |
| `wishlist.items[].productId` | `item.productId` | **SAME** | `WishlistItem.productId` in `schema.prisma:189` |
| `wishlist.items[].product.name` | `item.product.name` | **SAME** | `wishlist.repository.js:20` includes product |
| `wishlist.items[].product.price` | `item.product.price` | **SAME** | `wishlist.repository.js:20` |
| `wishlist.items[].product.image` | `item.product.primaryImageUrl` | **SAME** | Handled by `formatProduct` in `serialize.js:37` |

* **Backend Endpoints:**
  - `GET /api/v1/wishlist` (Fetch user's saved wishlist)
  - `POST /api/v1/wishlist` (`{ productId }` - Add item)
  - `DELETE /api/v1/wishlist/:productId` (Remove item)
* **Integration Behavior (Guest vs Auth):**
  - Backend endpoints strictly require authentication (`requireAuth` at `wishlist.routes.js:9`).
  - Currently frontend allows guest wishlisting in `localStorage`.
  - **Required Architecture:** On user login, frontend must read `fillcarts_guest_wishlist` from `localStorage`, iterate items, call `POST /api/v1/wishlist` for each, then clear guest storage.

---

### 2.7 Payment Offers Page (`/offers/payment`)
* **Frontend Component:** `src/features/offers/PaymentOffersPage.jsx:1-858`
* **Data Sources Currently Used:** `bankOffers` and `walletOffers` from `src/lib/data/paymentOffersData.js:8-66`.

#### Field Mapping Table
| UI Field | Backend Field | Match Type | Notes & File:Line Reference |
|---|---|:---:|---|
| `offer.code` | `offer.code` | **SAME** | `paymentOffersData.js:13` vs `Offer.code` in `schema.prisma:129` |
| `offer.name` | `offer.partnerName` | **RENAME** | UI expects `name: "[Bank 1] Credit Card"` (`paymentOffersData.js:11`). Backend has `partnerName` (`schema.prisma:128`) |
| `offer.headline` | `offer.title` / `discountText` | **RENAME** | UI reads `headline: "Up to 10% off"` (`paymentOffersData.js:12`). Backend has `title` and `discountText` |
| `offer.details[]` | `offer.description` | **TRANSFORM** | UI expects array of bullet strings (`paymentOffersData.js:14`). Backend stores single string `description` |
| `offer.validTill` | `offer.validUntil` | **RENAME** | UI reads `validTill` (`paymentOffersData.js:15`). Backend has ISO DateTime `validUntil` |
| `offer.termsUrl` | N/A | ⚠️ **MISSING IN BACKEND** | UI renders terms link (`paymentOffersData.js:16`). Can default to `/terms` on client |

* **Backend Endpoint:** `GET /api/v1/offers` (returns all active offers; accepts optional `?type=BANK` or `?type=WALLET`).
* **State & Auth:** Guest mode (No auth required). Copy-to-clipboard functionality stays client-side.

---

### 2.8 Profile Orders (`/profile/orders`) & Tracking
* **Frontend Component:** `src/features/profile/ProfileOrders.jsx:1-737`
* **Data Sources Currently Used:** `api.get("/orders")` at line 76; falls back to `MOCK_ORDERS` at line 123.

#### Field Mapping Table
| UI Field | Backend Field | Match Type | Notes & File:Line Reference |
|---|---|:---:|---|
| `order.orderId` / `id` | `order.orderNumber` / `id` | **SAME** | Backend `serialize.js` returns both `orderNumber` and `orderId` |
| `order.status` | `order.status` | ⚠️ **CONTRACT MISMATCH (CASING)** | UI expects Title Case (`"Placed"`, `"Confirmed"`, `"Packed"`, `"Out for delivery"`, `"Delivered"`, `"Cancelled"` at line 127). Backend returns UPPERCASE_SNAKE_CASE (`"PLACED"`, `"CONFIRMED"`, `"PACKED"`, `"OUT_FOR_DELIVERY"`, `"DELIVERED"`, `"CANCELLED"`) |
| `order.createdAt` / `date` | `order.createdAt` | **SAME** | ISO Date string |
| `order.vendorName` | `order.store.name` | **TRANSFORM** | UI reads `order.vendorName` (`ProfileOrders.jsx:345`). Backend has `store: { name, slug }` |
| `order.total` | `order.total` | **SAME** | Serialized decimal number |
| `item.name` | `item.product.name` | **TRANSFORM** | UI reads `item.name` (`ProfileOrders.jsx:99`). Backend item has `nameSnapshot` or `product.name` |
| `item.price` | `item.unitPrice` | **RENAME** | UI reads `item.price` (`ProfileOrders.jsx:100`). Backend has `item.unitPrice` |
| `item.image` | `item.product.primaryImageUrl` | **RENAME** | UI reads `item.image` (`ProfileOrders.jsx:101`). Backend has `primaryImageUrl` |

* **Backend Endpoints:**
  - `GET /api/v1/orders?page=1&limit=10&status=...` (Order history)
  - `GET /api/v1/orders/:orderNumberOrId` (Order details snapshot)
  - `GET /api/v1/orders/:orderId/track` (Real-time tracking timeline events)
  - `POST /api/v1/orders/:orderId/cancel` (Cancel unfulfilled order)
* **State & Auth:** Strictly requires authentication (`requireAuth`). Redirects to `/login` if token expired.

---

### 2.9 Profile Addresses (`/profile/addresses`)
* **Frontend Component:** `src/features/profile/ProfileAddresses.jsx:1-649`
* **Data Sources Currently Used:** `api.get("/addresses")` at line 70.

#### Field Mapping Table & Contract Gaps
| UI Field / Form Key | Backend Field | Match Type | Critical Mismatch Details |
|---|---|:---:|---|
| `addr.name` | `addr.fullName` | ⚠️ **RENAME MISMATCH** | UI form sends `{ name }` (`ProfileAddresses.jsx:56`). Backend validator strictly requires `{ fullName }` (`address.validator.js:6`)! |
| `addr.phone` | `addr.phone` | **SAME** | Regex validated 7-15 digits |
| `addr.addressLine1` | `addr.line1` | ⚠️ **RENAME MISMATCH** | UI form sends `{ addressLine1 }` (`ProfileAddresses.jsx:58`). Backend validator strictly requires `{ line1 }` (`address.validator.js:15`)! |
| `addr.addressLine2` | `addr.line2` | ⚠️ **RENAME MISMATCH** | UI sends `{ addressLine2 }`, backend expects `{ line2 }` |
| `addr.city` | `addr.city` | **SAME** | String |
| `addr.state` | `addr.state` | **SAME** | String |
| `addr.pincode` | `addr.pincode` | **SAME** | 6-digit postal code |
| `addr.isDefault` | `addr.isDefault` | **SAME** | Boolean |
| **HTTP Method (Update)** | `PATCH /addresses/:id` | ⚠️ **METHOD MISMATCH** | UI calls `api.put("/addresses/:id")` (`ProfileAddresses.jsx:149`). Backend only defines `PATCH`! |

* **Backend Endpoints:**
  - `GET /api/v1/addresses` (List user addresses)
  - `POST /api/v1/addresses` (Add address)
  - `PATCH /api/v1/addresses/:id` (Update address)
  - `DELETE /api/v1/addresses/:id` (Delete address)
  - `PATCH /api/v1/addresses/:id/default` (Mark default)
* **State & Auth:** Strictly requires authentication (`requireAuth`).

---

### 2.10 Profile Prescriptions (`/profile/prescriptions`)
* **Frontend Component:** `src/features/profile/ProfilePrescriptions.jsx:1-367`
* **Data Sources Currently Used:** `api.get("/prescriptions")` at line 44.

#### Field Mapping & File Storage Architecture Gap
| UI Field | Backend Field | Match Type | Critical Integration Blocker |
|---|---|:---:|---|
| `rx.doctorName` | `rx.doctorName` | **SAME** | String |
| `rx.uploadDate` | `rx.createdAt` | **RENAME** | UI expects `uploadDate: "14 Nov 2026"`, backend has ISO `createdAt` |
| `rx.status` | `rx.status` | **SAME** | Backend enum: `PENDING_REVIEW`, `VERIFIED`, `REJECTED`, `EXPIRED` |
| `rx.fileUrl` | `rx.fileUrl` | **SAME** | Valid HTTPS URL string |
| **Upload Payload** | **JSON Body** | 🚨 **STORAGE BLOCKED** | **Frontend sends raw binary via `FormData` (`ProfilePrescriptions.jsx:73-77`). Backend validator strictly rejects multipart with HTTP 400 because it expects a JSON body: `{ fileName, fileUrl: "https://...", fileType }` (`prescription.validator.js:3-23`). Backend has NO file upload middleware (Multer/S3/Cloudinary) mounted!** |

* **Backend Endpoints:**
  - `GET /api/v1/prescriptions` (List user prescriptions)
  - `POST /api/v1/prescriptions` (Record prescription metadata)
  - `DELETE /api/v1/prescriptions/:id` (Delete prescription)
* **Required Resolution:** Either mount Multer on `POST /api/v1/prescriptions` to upload directly, or introduce a signed upload endpoint (`POST /api/v1/prescriptions/upload-url`) before calling `POST /prescriptions`.

---

### 2.11 Profile Account Settings (`/profile/account`)
* **Frontend Component:** `src/features/profile/ProfileAccount.jsx:1-431`
* **Data Sources Currently Used:** `useCart().user` and `api.put("/customer/profile")` at line 47.

#### Field Mapping & Contract Gaps
| UI Field | Backend Field | Match Type | Notes & File:Line Reference |
|---|---|:---:|---|
| `profile.name` | `profile.fullName` | ⚠️ **RENAME MISMATCH** | UI sends `{ name }` (`ProfileAccount.jsx:43`), backend expects `{ fullName }` (`profile.validator.js:5`) |
| `profile.phone` | `profile.phone` | **SAME** | Phone digits |
| `profile.email` | N/A | **IMMUTABLE** | Central Auth email cannot be updated via website backend |
| `profile.dateOfBirth` | N/A | ⚠️ **MISSING IN BACKEND** | UI has DOB input (`ProfileAccount.jsx:14`). Missing in database model |
| `profile.notifications` | N/A | ⚠️ **MISSING IN BACKEND** | UI has notification toggles (`ProfileAccount.jsx:15`). Missing in database |
| **API Route & Method** | `PATCH /api/v1/me/profile` | ⚠️ **PATH & METHOD MISMATCH** | UI executes `api.put("/customer/profile")` (`ProfileAccount.jsx:47`). Backend route is `PATCH /api/v1/me/profile` (`profile.routes.js:13`) |

---

### 2.12 Support & FAQs (`/support`)
* **Frontend Component:** `src/features/support/SupportPage.jsx:1-1187`
* **Data Sources Currently Used:** `faqCategories` from `src/lib/data/faqData.js:7-140`. Ticket submission simulated via `setTicketSubmitted(true)` at line 255. Chat simulated via `setTimeout` bot at line 267.

#### Field Mapping Table
| UI Field / Form Key | Backend Field | Match Type | Notes & File:Line Reference |
|---|---|:---:|---|
| `faq.id` | `faq.id` | **SAME** | `schema.prisma:339` |
| `faq.category` | `faq.category` | **SAME** | String (Orders, Payments, Delivery, etc.) |
| `faq.question` | `faq.question` | **SAME** | String |
| `faq.answer` | `faq.answer` | **SAME** | String |
| `ticketForm.subject` | `supportMessage.subject` | **SAME** | `support.validator.js:18` |
| `ticketForm.category` | `supportMessage.category` | **SAME** | `support.validator.js:17` |
| `ticketForm.orderId` | `supportMessage.orderNumber` | **RENAME** | UI sends `orderId` (`SupportPage.jsx:106`), backend accepts `orderNumber: String?` |
| `ticketForm.description` | `supportMessage.message` | **RENAME** | UI sends `description` (`SupportPage.jsx:107`), backend expects `message` (`support.validator.js:19`) |

* **Backend Endpoints:**
  - `GET /api/v1/faqs` (Returns categorized FAQs)
  - `POST /api/v1/support/messages` (Creates customer support ticket)
* **Live Chat Status:** Currently runs entirely client-side via a mock timer. Real-time chat requires WebSocket or third-party CRM integration (out of current scope).

---

### 2.13 Careers Page (`/careers`)
* **Frontend Component:** `src/features/careers/CareersPage.jsx:1-577`
* **Data Sources Currently Used:** `careersOpenings` from `src/lib/data/careersData.js:1-120`. Submit simulated via `setFormSubmitted(true)` at line 463.

#### Field Mapping Table
| UI Field / Form Key | Backend Field | Match Type | Notes & File:Line Reference |
|---|---|:---:|---|
| `job.title` | `opening.title` | **SAME** | `CareerOpening.title` |
| `job.department` | `opening.department` | **SAME** | `CareerOpening.department` |
| `job.location` | `opening.location` | **SAME** | `CareerOpening.location` |
| `job.type` | `opening.employmentType` | **RENAME** | UI reads `type: "Full-Time"`, backend has `employmentType` |
| `appForm.name` | `application.fullName` | **RENAME** | UI sends `name` (`CareersPage.jsx:487`), backend requires `fullName` (`career.validator.js:19`) |
| `appForm.email` | `application.email` | **SAME** | String email |
| `appForm.phone` | `application.phone` | **SAME** | 10-digit phone |
| `appForm.experience` | `application.yearsOfExperience` | **RENAME** | UI sends `experience`, backend has integer `yearsOfExperience` |
| `appForm.resume` | `application.resumeUrl` | ⚠️ **FILE vs URL** | UI has file input (`CareersPage.jsx:540`), backend expects HTTPS URL string (`career.validator.js:27`) |

* **Backend Endpoints:**
  - `GET /api/v1/careers/openings` (List open job postings)
  - `POST /api/v1/careers/applications` (Submit job candidate application)

---

### 2.14 Blog Page (`/blog`)
* **Frontend Component:** `src/features/misc/BlogPage.jsx:1-452`
* **Data Sources Currently Used:** `hyperlocalBlogPosts` from `BlogPage.jsx:22-120`. Newsletter subscribe simulated at line 140.

#### Field Mapping Table
| UI Field | Backend Field | Match Type | Notes & File:Line Reference |
|---|---|:---:|---|
| `post.id` | `post.id` / `slug` | **TRANSFORM** | UI uses numeric mock IDs (1, 2, 3), backend uses UUID and `slug` |
| `post.title` | `post.title` | **SAME** | String |
| `post.slug` | `post.slug` | **SAME** | URL slug |
| `post.category` | `post.category` | **SAME** | String |
| `post.readTime` | `post.readTimeMinutes` | **TRANSFORM** | UI expects string `"5 min read"` (`BlogPage.jsx:27`), backend stores integer `readTimeMinutes: 5` (`schema.prisma:482`) |
| `post.date` | `post.publishedAt` | **TRANSFORM** | UI expects `"Aug 5, 2026"`, backend has ISO DateTime `publishedAt` |
| `post.author` | `post.authorName` | **RENAME** | UI reads `author` (`BlogPage.jsx:29`), backend has `authorName` |
| `post.authorRole` | N/A | ⚠️ **MISSING IN BACKEND** | UI reads `authorRole: "Head of Merchant Growth"`. Missing in DB |
| `post.img` | `post.coverImageUrl` | **RENAME** | UI reads `img`, backend has `coverImageUrl` |
| `post.excerpt` | `post.excerpt` | **SAME** | String |
| `post.content` | `post.content` | **SAME** | Markdown content string |
| `newsletterEmail` | `email` | **SAME** | Payload for `POST /api/v1/newsletter/subscribe` (`newsletter.validator.js:5`) |

* **Backend Endpoints:**
  - `GET /api/v1/blogs` (Paginated blog listing with category and search query filters)
  - `GET /api/v1/blogs/:slug` (Individual blog article)
  - `GET /api/v1/blogs/categories` (Distinct categories list)
  - `POST /api/v1/newsletter/subscribe` (Newsletter email subscription)

---

### 2.15 Contact Page (`/contact`)
* **Frontend Component:** `src/features/contact/ContactPage.jsx:1-627`
* **Data Sources Currently Used:** Form submitted via local timer at line 113.

#### Field Mapping Table
| UI Form Key | Backend Body Field | Match Type | Notes & File:Line Reference |
|---|---|:---:|---|
| `formData.fullName` | `fullName` | **SAME** | `ContactPage.jsx:19` vs `contact.validator.js:5` |
| `formData.email` | `email` | **SAME** | `ContactPage.jsx:20` vs `contact.validator.js:10` |
| `formData.phone` | `phone` | **SAME** | `ContactPage.jsx:21` vs `contact.validator.js:14` |
| `formData.subject` | `subject` | **SAME** | `ContactPage.jsx:22` vs `contact.validator.js:20` |
| `formData.message` | `message` | **SAME** | `ContactPage.jsx:23` vs `contact.validator.js:26` |

* **Backend Endpoint:** `POST /api/v1/contact` (100% field match!).
* **State & Auth:** Guest mode (No auth required). Form validation matches backend Zod schema.

---

### 2.16 Partner Applications (`/become-vendor` & `/become-rider`)
* **Frontend Components:** `src/features/vendors/BecomeVendorPage.jsx:1-228` and `src/features/services/BecomeRiderPage.jsx:1-228`
* **Data Sources Currently Used:** Form submissions simulated via local timers (`BecomeVendorPage.jsx:26`, `BecomeRiderPage.jsx:28`).

#### Field Mapping Table (Vendor Partner)
| UI Form Key | Backend Body Field | Match Type | Notes & File:Line Reference |
|---|---|:---:|---|
| `formData.storeName` | `storeName` | **SAME** | `BecomeVendorPage.jsx:141` vs `partner.validator.js:5` |
| `formData.ownerName` | `ownerName` | **SAME** | `BecomeVendorPage.jsx:148` vs `partner.validator.js:11` |
| `formData.phone` | `phone` | **SAME** | `BecomeVendorPage.jsx:159` vs `partner.validator.js:16` |
| `formData.email` | `email` | **SAME** | `BecomeVendorPage.jsx:167` vs `partner.validator.js:20` |
| `formData.category` | `category` | **SAME** | `BecomeVendorPage.jsx:176` vs `partner.validator.js:23` |
| `formData.city` | `city` | **SAME** | `BecomeVendorPage.jsx:192` vs `partner.validator.js:25` |
| `formData.address` | `address` | **SAME** | `BecomeVendorPage.jsx:200` vs `partner.validator.js:30` |

#### Field Mapping Table (Rider Partner)
| UI Form Key | Backend Body Field | Match Type | Notes & File:Line Reference |
|---|---|:---:|---|
| `formData.fullName` | `fullName` | **SAME** | `BecomeRiderPage.jsx:138` vs `partner.validator.js:41` |
| `formData.phone` | `phone` | **SAME** | `BecomeRiderPage.jsx:146` vs `partner.validator.js:46` |
| `formData.email` | `email` | **SAME** | `BecomeRiderPage.jsx:157` vs `partner.validator.js:50` |
| `formData.city` | `city` | **SAME** | `BecomeRiderPage.jsx:164` vs `partner.validator.js:54` |
| `formData.vehicleType` | `vehicleType` | **SAME** | `BecomeRiderPage.jsx:173` vs `partner.validator.js:59` |
| `formData.hasLicense` | `hasLicense` | **SAME** | `BecomeRiderPage.jsx:185` vs `partner.validator.js:64` |

* **Backend Endpoints:**
  - `POST /api/v1/partners/vendor-applications` (100% field match!)
  - `POST /api/v1/partners/rider-applications` (100% field match!)
* **State & Auth:** Guest mode (No auth required).

---

## 3. Comprehensive Contract Mismatches Table

| Mismatch Category | Affected Feature / Page | Frontend Current Implementation | Backend Actual Specification | Impact / Required Fix |
|---|---|---|---|---|
| **HTTP Method** | Profile Addresses (`ProfileAddresses.jsx:149`, `UserProfilePage.jsx:358`) | Calls `api.put("/addresses/:id", form)` | Backend only exposes `PATCH /api/v1/addresses/:id` (`addresses.routes.js:24`) | **HTTP 404 / 405 Method Not Allowed**. Change frontend call to `api.patch` or alias `router.put`. |
| **HTTP Method** | Profile Account (`ProfileAccount.jsx:47`, `UserProfilePage.jsx:508`) | Calls `api.put("/customer/profile", form)` | Backend only exposes `PATCH /api/v1/me/profile` (`profile.routes.js:13`) | **HTTP 404 Not Found**. Update URL to `/me/profile` and method to `PATCH`. |
| **URL Path Prefix** | Central Auth vs Website Backend | Frontend uses `api.js` pointing to port 4000 (`/api`) | Website Backend runs on port 4100 with prefix `/api/v1` | Profile & Order endpoints fail if `api.js` points to Central Auth. Must migrate to `apiClient.js` (`http://127.0.0.1:4100/api/v1`). |
| **Request Body Keys** | Address Form (`ProfileAddresses.jsx:56-62`) | Sends `{ name, addressLine1, addressLine2 }` | Validator strictly requires `{ fullName, line1, line2 }` (`address.validator.js:6-20`) | **HTTP 400 Validation Error**. Align frontend state keys to match backend schema. |
| **Request Body Keys** | Profile Account Form (`ProfileAccount.jsx:43`) | Sends `{ name }` | Validator requires `{ fullName }` (`profile.validator.js:5`) | **HTTP 400 Validation Error**. Send `fullName: profileForm.name`. |
| **Request Body Keys** | Careers Form (`CareersPage.jsx:487-519`) | Sends `{ name, experience }` | Validator requires `{ fullName, yearsOfExperience }` (`career.validator.js:19-25`) | **HTTP 400 Validation Error**. Map keys on form submission. |
| **Enum / Status Casing** | Order Status in UI (`ProfileOrders.jsx:127, 298-300`) | Checks Title Case: `["Placed", "Confirmed", "Packed", "Out for delivery", "Delivered", "Cancelled"]` | Backend stores and returns UPPERCASE_SNAKE_CASE: `["PLACED", "CONFIRMED", "PACKED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"]` | **Status pills & progress lines break** (all orders fall back to default styling). Add normalizer in frontend. |
| **Enum / Status Casing** | Prescription Status (`ProfilePrescriptions.jsx:30, 88`) | Checks Title Case: `"Pending review"`, `"Verified"`, `"Expired"` | Backend returns: `"PENDING_REVIEW"`, `"VERIFIED"`, `"REJECTED"`, `"EXPIRED"` | Normalizer required in `ProfilePrescriptions.jsx`. |
| **Binary File Upload** | Prescription Upload (`ProfilePrescriptions.jsx:76`) | Appends binary file to `FormData` and sends `multipart/form-data` | Backend validator strictly expects JSON `{ fileName, fileUrl, fileType }` (`prescription.validator.js:3`) | **HTTP 400 Validation Error**. Backend requires file upload handler or Cloudinary direct upload integration. |
| **Binary File Upload** | Careers Resume Upload (`CareersPage.jsx:540`) | File input element in UI | Backend expects string `{ resumeUrl: "https://..." }` (`career.validator.js:27`) | Upload handler or URL input required. |
| **Query Parameters** | Search Limit (`SearchResultsPage.jsx:35`) | Requests `limit: 100` | Backend `search.validator.js:15` sets `max(20)` | **HTTP 400 Validation Error**. Cap frontend search request limit to 20 or adjust validator. |
| **Query Parameters** | Category Sort (`CategoryListingPage.jsx:397`) | Supports sort by `"Discount"` | Backend `product.validator.js:9` only permits `["popular", "price_asc", "price_desc"]` | **HTTP 400 Validation Error**. Handle discount sort client-side or add discount index to backend. |

---

## 4. Backend Endpoints Inventory & Gaps

### 4.1 Unused Backend Endpoints (Implemented in Backend, Not Yet Called by Frontend)
The following 18 endpoints are implemented, validated, and tested in `apps/website/backend`, but the frontend currently uses static mock data or in-memory arrays instead of calling them:

1. `GET /api/v1/home` (`home.routes.js:6`) — Fully hydrated home page feed.
2. `GET /api/v1/categories` & `GET /api/v1/categories/:slug` (`categories.routes.js:7-8`) — Category metadata.
3. `GET /api/v1/stores` & `GET /api/v1/stores/:slug` & `GET /api/v1/stores/:slug/products` (`stores.routes.js:8-10`) — Store catalog.
4. `GET /api/v1/products/:slug/reviews` & `POST/PATCH/DELETE reviews` (`products.routes.js:25-32`) — Live customer reviews.
5. `GET /api/v1/delivery-slots` (`deliverySlots.routes.js:7`) — Config-based dynamic delivery slots.
6. `POST /api/v1/products/:slugOrId/notify-me` (`products.routes.js:22`) — Out-of-stock restock notification.
7. `GET /api/v1/offers` (`offers.routes.js:8`) — Bank and wallet promotional discounts.
8. `GET /api/v1/faqs` (`faqs.routes.js:7`) — Categorized FAQs.
9. `POST /api/v1/support/messages` (`support.routes.js:8`) — Support ticketing.
10. `GET /api/v1/careers/openings` (`careers.routes.js:8`) — Job vacancies list.
11. `POST /api/v1/careers/applications` (`careers.routes.js:10`) — Job candidate applications.
12. `GET /api/v1/blogs` & `GET /api/v1/blogs/:slug` & `GET /blogs/categories` (`blogs.routes.js:7-9`) — CMS blog posts.
13. `POST /api/v1/newsletter/subscribe` (`newsletter.routes.js:8`) — Newsletter subscription.
14. `POST /api/v1/contact` (`contact.routes.js:8`) — Contact us inquiries.
15. `POST /api/v1/partners/vendor-applications` (`partners.routes.js:8`) — Store onboarding leads.
16. `POST /api/v1/partners/rider-applications` (`partners.routes.js:10`) — Fleet onboarding leads.
17. `GET /api/v1/orders/:orderId/track` (`orders.routes.js:18`) — Real-time tracking timeline events.
18. `GET/POST/DELETE /api/v1/wishlist` (`wishlist.routes.js:11-13`) — Cloud-synced customer wishlist.

---

### 4.2 Missing Backend Endpoints (Frontend Features Lacking Backend Support)
1. **Live Customer Support Chat:** `SupportPage.jsx:1163-1180` has a floating live chat widget with automated simulated bot replies. Backend has ticketing (`/support/messages`), but no WebSocket or live chat engine.
2. **Subscriptions Management:** `SubscriptionPage.jsx:60-350` contains a full daily/weekly recurring milk & bread scheduling wizard. Backend has zero tables, schemas, or endpoints for subscriptions.
3. **Prescription Binary Upload Handler:** `ProfilePrescriptions.jsx:76` attempts to send raw multipart file data. Backend lacks a file storage pipeline (S3/Cloudinary/Multer).
4. **Product Pack Size Variants / Dynamic SKU Engine:** `ProductDetailPage.jsx:190-192` renders selectable pack sizes with varying prices and discount percentages. Backend database stores each product as a single flat row without child variant SKUs.

---

## 5. Recommended Integration Order & Definitions of Done (DoD)

To minimize integration risk and ensure continuous working software, connect frontend pages in the following **5 Staged Phases**:

```
Phase 1: Public Read Feeds (Home, Stores, Search, Category)
   ↓
Phase 2: Product Detail & Micro-Interactions (Product Detail, Delivery Slots, Notify Me)
   ↓
Phase 3: Customer Authenticated State (Cart Sync, Wishlist, Addresses, Account)
   ↓
Phase 4: Customer Order History & Prescriptions (Orders, Tracking, Rx)
   ↓
Phase 5: Public Forms & Content (Contact, Support, Careers, Partners, Blog)
```

### Phase 1: Public Read Feeds (Low Risk, High Visibility)
#### 1. Home Page (`/`)
* **Effort:** Medium | **Risk:** Low | **Dependencies:** None
* **Definition of Done (DoD):** Open `http://localhost:5173/`. Banners carousel, StoreCards, CategoryCards, and ProductSections render live seeded data from PostgreSQL with 0 console errors. Network tab confirms `GET /api/v1/home` or parallel calls succeed with HTTP 200.

#### 2. Stores Listing (`/stores`) & Store Detail (`/store/:slug`)
* **Effort:** Medium | **Risk:** Low | **Dependencies:** Store slug links from Home
* **Definition of Done (DoD):** Clicking any store card opens `/store/:slug`. Store hero renders store logo, cover, rating, and product catalog grid. Category sub-pills filter products dynamically.

#### 3. Search Results (`/search`) & Dropdown
* **Effort:** Medium | **Risk:** Low | **Dependencies:** Catalog data
* **Definition of Done (DoD):** Typing "milk" in Navbar search input triggers `GET /api/v1/search/suggestions`. Pressing Enter navigates to `/search?q=milk` displaying matched products, categories, and stores.

#### 4. Category Listing (`/category/:slug`)
* **Effort:** Large | **Risk:** Medium | **Dependencies:** Product catalog
* **Definition of Done (DoD):** Navigating to `/category/grocery` loads products. Price slider and sort dropdown (Low to High, High to Low, Popular) re-query or filter correctly without crashes.

---

### Phase 2: Product Detail & Micro-Interactions
#### 5. Product Detail Page (`/product/:slug`)
* **Effort:** Large | **Risk:** Medium | **Dependencies:** Phase 1 catalog
* **Definition of Done (DoD):** Product page loads title, images, price, and description. Delivery slot selector renders real dynamic slots from `GET /api/v1/delivery-slots`. Reviews tab renders list from `GET /api/v1/products/:slug/reviews`.

---

### Phase 3: Customer Authenticated State
#### 6. Wishlist Cloud Synchronization (`/wishlist`)
* **Effort:** Small | **Risk:** Medium | **Dependencies:** Central Auth login token
* **Definition of Done (DoD):** Tapping heart icon adds product to cloud wishlist via `POST /api/v1/wishlist`. Navigating to `/wishlist` shows saved products across browser refreshes and devices.

#### 7. Profile Addresses (`/profile/addresses`)
* **Effort:** Medium | **Risk:** Medium | **Dependencies:** Central Auth token
* **Definition of Done (DoD):** Add/Edit/Delete address works against `POST/PATCH/DELETE /api/v1/addresses`. Default address star badge updates via `PATCH /addresses/:id/default`.

#### 8. Profile Account Settings (`/profile/account`)
* **Effort:** Small | **Risk:** Low | **Dependencies:** Central Auth token
* **Definition of Done (DoD):** Updating name and phone calls `PATCH /api/v1/me/profile` and updates user state globally.

---

### Phase 4: Order History & Prescriptions
#### 9. Profile Orders (`/profile/orders`) & Live Tracking
* **Effort:** Medium | **Risk:** Medium | **Dependencies:** Orders in DB
* **Definition of Done (DoD):** Past orders load with correct status pills (`PLACED`, `DELIVERED`, etc.). Clicking "Track Order" opens modal with tracking timeline events fetched from `GET /api/v1/orders/:orderId/track`.

#### 10. Profile Prescriptions (`/profile/prescriptions`)
* **Effort:** Large | **Risk:** High | **Dependencies:** File storage pipeline
* **Definition of Done (DoD):** Prescription upload converts file to accessible URL, creates prescription record in database, and lists uploaded item with "Pending Review" status badge.

---

### Phase 5: Public Lead Forms & Informational Content
#### 11. Contact, Careers, Partners & Support Forms
* **Effort:** Small | **Risk:** Low | **Dependencies:** None
* **Definition of Done (DoD):** Submitting Contact (`POST /contact`), Support Ticket (`POST /support/messages`), Vendor Application (`POST /partners/vendor-applications`), and Rider Application (`POST /partners/rider-applications`) saves lead records to database and displays immediate success state.

---

## 6. Top 10 Integration Risks & Mitigation Strategies

1. **Dual Port / API Base URL Collision (Port 4000 vs 4100):**
   - *Risk:* Frontend has two axios clients (`api.js` targeting port 4000 Central Auth vs `apiClient.js` targeting port 4100 Website Backend). Calling website endpoints on port 4000 triggers HTTP 404.
   - *Mitigation:* Unify all website backend calls strictly through `src/services/apiClient.js` (`VITE_WEBSITE_API_URL`). Keep `authClient.js` isolated for Central Auth.

2. **Prescription File Upload Architectural Gap (Binary vs JSON):**
   - *Risk:* Frontend sends `multipart/form-data`, backend accepts only JSON `{ fileUrl }`. Immediate HTTP 400 failure.
   - *Mitigation:* Implement a Cloudinary/S3 direct upload utility or mount `multer` middleware on `POST /api/v1/prescriptions`.

3. **Address Form Payload & Method Discrepancies:**
   - *Risk:* Frontend sends `name` and `addressLine1` with HTTP `PUT`. Backend validator demands `fullName` and `line1` with HTTP `PATCH`.
   - *Mitigation:* Normalize address form keys in `ProfileAddresses.jsx` and switch HTTP call to `apiClient.patch`.

4. **Order Status Enum Casing Mismatch:**
   - *Risk:* Backend returns uppercase snake_case (`OUT_FOR_DELIVERY`, `PLACED`), while `ProfileOrders.jsx` strictly checks Title Case strings (`"Out for delivery"`, `"Placed"`). Status badges and progress bars will render as blank/unrecognized.
   - *Mitigation:* Add a status formatting dictionary in frontend: `const STATUS_MAP = { PLACED: 'Placed', OUT_FOR_DELIVERY: 'Out for delivery', ... }`.

5. **Search Query Parameter Validation Failure:**
   - *Risk:* Frontend requests `limit: 100`, while backend schema enforces `max(20)`. Search requests will fail with HTTP 400 Zod error.
   - *Mitigation:* Update `SearchResultsPage.jsx` to request `limit: 20` and support pagination.

6. **Product Pack Size / Variant Data Model Deficiency:**
   - *Risk:* Frontend product page allows switching pack sizes (e.g. 500g vs 1kg with different pricing). Backend only has a single price/unit per product record.
   - *Mitigation:* For V1, map pack sizes as distinct product rows in database or compute pack multiplier on frontend until multi-SKU table migration.

7. **Guest Wishlist Data Loss on Login:**
   - *Risk:* Users browsing in guest mode save favorites in `localStorage`. Logging in switches to cloud wishlist, wiping out or ignoring guest items.
   - *Mitigation:* Implement `mergeWishlist` hook on login (similar to the cart merge architecture).

8. **Missing Geolocation / Distance Calculation in Backend Stores:**
   - *Risk:* StoreCards display `distanceKm` (e.g. `"1.8 km"`). Backend stores `latitude` and `longitude` but does not calculate distance relative to user's GPS coordinates.
   - *Mitigation:* Calculate haversine distance on client using `userLocation` coordinates or add SQL spatial query in `store.repository.js`.

9. **Client-Side Sorting vs Server-Side Pagination Inconsistency:**
   - *Risk:* Sorting by discount or brand currently operates on an in-memory array of 12 items. When paginated (page 1 of 20), client sorting only sorts the current page, not the entire catalog.
   - *Mitigation:* Migrate sort and brand filters into backend `GET /api/v1/products` SQL query parameters.

10. **Central Auth Token Expiration During Multi-Step Actions:**
    - *Risk:* If customer's 15-minute access token expires while filling out address or submitting prescription, raw requests fail with 401.
    - *Mitigation:* Standardize all profile and authenticated requests on `apiClient.js` which includes automated Web Lock rolling token refresh and retry.
