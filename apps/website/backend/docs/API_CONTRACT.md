# Fillcart Customer Website — Ground Truth API Contract

> **Document Type:** Ground Truth API Specification & Contract Baseline  
> **Target Scope:** Customer Website Backend (`apps/website/backend`)  
> **Base URL:** `http://127.0.0.1:4100/api/v1`  
> **Date:** November 30, 2026  
> **Status:** Active Ground Truth Specification  

---

## 1. INTEGRATION_PLAN.md Ki Galtiyan (Audit & Corrections)

`docs/INTEGRATION_PLAN.md` document ek preliminary gap analysis tha, jisme actual code (routes, validators, serializers aur schema) se kai differences the. Neeche di gayi table me sabhi galat daawe aur unka ground truth code baseline diya gaya hai:

| # | Erroneous Claim in `INTEGRATION_PLAN.md` | Ground Truth Actual Code | File Reference | Sahi Value & Explanation |
|---|---|---|---|---|
| **1** | `POST /wishlist` with `{ productId }` | `POST /api/v1/wishlist/items` | `src/routes/wishlist.routes.js:20` | Wishlist items add karne ka route `/items` subpath par mounted hai, root `/wishlist` par nahi. Body me `{ productId, slug }` dono accepted hain. |
| **2** | `DELETE /wishlist/:productId` | `DELETE /api/v1/wishlist/items/:productId` | `src/routes/wishlist.routes.js:21` | Item deletion bhi `/items/:productId` subpath par hai. Path param UUID ya slug dono support karta hai. |
| **3** | Claimed `GET /categories/:slug` already existed | Route did not exist in backend | `src/routes/categories.routes.js` | Backend me pehle sirf `GET /api/v1/categories` tha. Category slug detail endpoint `GET /api/v1/categories/:slug` ab create kiya gaya hai. |
| **4** | `GET /stores/:slug/products` | `GET /api/v1/products?store=<slug>` | `src/routes/products.routes.js:38`, `src/repositories/product.repository.js` | Alag `/stores/:slug/products` endpoint exist nahi karta; store ke products `GET /api/v1/products?store=<slug>` se query hote hain jahan filters (`subcategory`, `brand`, `sort`) chalte hain. |
| **5** | `GET /blogs/categories` | `GET /api/v1/blogs` | `src/routes/blogs.routes.js:12`, `src/controllers/blog.controller.js` | Alag `/blogs/categories` endpoint exist nahi karta; `GET /api/v1/blogs` query param `category` accept karta hai aur response me distinct `categories: string[]` list return karta hai. |
| **6** | `GET /products/:slug/reviews` | `GET /api/v1/products/:slugOrId/reviews` | `src/routes/products.routes.js:41` | Route parameter name `:slugOrId` hai, jo both product slug aur product UUID dono accept karke review aggregate karta hai. |
| **7** | Assumed unversioned paths: `/cart`, `/orders`, `/addresses` | All routes prefixed with `/api/v1` | `src/routes/index.js` | Sare backend endpoints Express router me `/api/v1` prefix ke saath mounted hain (`/api/v1/cart`, `/api/v1/orders`, etc.). |
| **8** | Assumed Offer `details` was a single flat description | `details: string[]` bullet array | `src/utils/serialize.js`, `prisma/schema.prisma` | Frontend `paymentOffersData.js` ko `details` array of bullet strings chahiye (`name`, `headline`, `validTill`, `details`, `termsUrl`), jise schema aur serializer me normalize kiya gaya. |
| **9** | Assumed OrderItems table used `name`, `price`, `image` | Schema uses snapshot columns | `prisma/schema.prisma`, `src/services/order.service.js` | Database me immutable snapshots `nameSnapshot`, `unitPriceSnapshot`, `imageSnapshot` hain. Order serializer (`formatOrderResponse`) inhe `{ name, price, image, lineTotal, vendorName }` aliases ke roop me provide karta hai. |
| **10** | Missing Wishlist Merge Endpoint | Added `POST /api/v1/wishlist/merge` | `src/routes/wishlist.routes.js:22` | Guest wishlist to authenticated user migration ke liye `POST /api/v1/wishlist/merge` endpoint add kiya gaya hai (idempotent, skips invalid ids). |

---

## 2. Global Conventions & Architecture

### 2.1 Unified Response Envelopes
* **Success Response:**
  ```json
  {
    "success": true,
    "data": { ... }
  }
  ```
* **Error Response:**
  ```json
  {
    "success": false,
    "error": {
      "code": "ERROR_CODE_STRING",
      "message": "Human readable error description"
    }
  }
  ```

### 2.2 Authentication & Security
* Endpoints requiring customer authentication validate bearer token in `Authorization: Bearer <jwt>`.
* Token verification is performed locally using Central Auth EdDSA JWKS public keys.
* User context is injected as `req.user = { id: string, accountType: "CUSTOMER", ... }`.

### 2.3 Statuses & Enums
* Order Statuses are strictly **UPPERCASE** in the backend: `PAYMENT_PENDING`, `PLACED`, `CONFIRMED`, `PACKED`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED`.
* Frontend normalizes statuses for customer-facing display.

### 2.4 Product Pack Size V1 Limitation
* **Important Constraint:** Products support `packSizes` JSON (`[{ label, unit, price, mrp }]`) for UI display on the Product Detail Page. However, the current Cart and Order checkout system functions on flat Product SKU records (`productId` / `slug`). Pack-size-specific dynamic pricing in checkout is scheduled for V2 SKU hierarchy.

---

## 3. Detailed Endpoint Contracts

### 3.1 Products Catalog (`/api/v1/products`)

#### `GET /api/v1/products`
* **Auth:** Public
* **Query Parameters (`getProductsSchema`):**
  * `category` (string, optional): Filter by Category slug.
  * `store` (string, optional): Filter by Store slug.
  * `brand` (string, optional): Comma-separated list of brands (e.g. `Amul,Fortune`).
  * `subcategory` (string, optional): Filter by product subcategory (case-insensitive).
  * `inStock` (boolean, optional): `true` or `false`.
  * `minPrice` (number, min: 0, optional): Minimum unit price filter.
  * `maxPrice` (number, min: 0, optional): Maximum unit price filter.
  * `q` (string, optional): Search keyword against product name and brand.
  * `sort` (enum, default: `"popular"`): `"popular"`, `"price_asc"`, `"price_desc"`, `"discount"`, `"rating"`.
  * `page` (integer, min: 1, default: 1): Pagination page number.
  * `limit` (integer, min: 1, max: 50, default: 20): Items per page.
* **Success Response (200):**
  ```json
  {
    "success": true,
    "data": {
      "items": [
        {
          "id": "e3b0c442-98fc-1c14-9afbf4c8996fb924",
          "slug": "tomato",
          "name": "Tomato - Local",
          "brand": "Local",
          "price": 34,
          "mrp": 40,
          "oldPrice": 40,
          "unit": "500 g",
          "description": "Locally grown, hand-picked firm red tomatoes.",
          "rating": 4.8,
          "reviewCount": 2348,
          "inStock": true,
          "countInStock": 50,
          "image": "https://res.cloudinary.com/l44x18ko/image/upload/v1795688057/fillcart/products/fresh-tomato.svg",
          "primaryImageUrl": "https://res.cloudinary.com/l44x18ko/image/upload/v1795688057/fillcart/products/fresh-tomato.svg",
          "galleryImageUrls": ["https://res.cloudinary.com/l44x18ko/image/upload/v1795688057/fillcart/products/fresh-tomato.svg"],
          "tagline": "Farm Fresh · Direct Sourced",
          "boughtThisWeekText": "10K+ bought this week",
          "subcategory": "Fruits & Vegetables",
          "highlights": [
            { "title": "Farm Fresh", "sub": "Harvested within 24 hours" }
          ],
          "info": [["Type", "Vegetable"], ["Net Quantity", "500 g"]],
          "packSizes": [
            { "label": "500 g", "price": 34, "oldPrice": 40 },
            { "label": "1 kg", "price": 65, "oldPrice": 78 }
          ]
        }
      ],
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1
    }
  }
  ```
* **Error Codes:** `VALIDATION_ERROR` (400).

#### `GET /api/v1/products/:slug`
* **Auth:** Public
* **Path Parameters:** `slug` (string, required).
* **Success Response (200):**
  Returns product detail with all extended fields (`tagline`, `boughtThisWeekText`, `highlights`, `info`, `packSizes`, `subcategory`) plus `related: Product[]` (up to 8 products from the same category).
* **Error Codes:** `NOT_FOUND` (404).

#### `GET /api/v1/products/:slugOrId/reviews`
* **Auth:** Public
* **Query Parameters:** `page` (default: 1), `limit` (max: 20, default: 5).
* **Success Response (200):**
  Returns `{ reviews: Review[], summary: { averageRating, totalReviews, ratingDistribution: { 1: n, 2: n, 3: n, 4: n, 5: n } } }`.

#### `POST /api/v1/products/:slugOrId/reviews`
* **Auth:** Required (Customer)
* **Body:** `{ rating: number (1-5), title?: string, comment?: string }`.
* **Success Response (201):** Returns created review.
* **Error Codes:** `DUPLICATE_REVIEW` (409), `NOT_FOUND` (404).

#### `POST /api/v1/products/:slugOrId/notify-me`
* **Auth:** Optional (if unauthenticated, `email` or `phone` is required in body).
* **Rate Limit:** 15 requests per 15 minutes.
* **Success Response (201):** `{ message: "Subscribed to restock notification" }`.

---

### 3.2 Categories (`/api/v1/categories`)

#### `GET /api/v1/categories`
* **Auth:** Public
* **Query Parameters:** `featured` (boolean string: `"true"` / `"false"`).
* **Success Response (200):** Returns array of categories with `heroImage` and `banner`.

#### `GET /api/v1/categories/:slug`
* **Auth:** Public
* **Path Parameters:** `slug` (string, required).
* **Success Response (200):**
  ```json
  {
    "success": true,
    "data": {
      "id": "c1a2b3c4-0000-4000-8000-000000000001",
      "slug": "grocery",
      "name": "All Groceries",
      "subtitle": "Daily staples and fresh food",
      "position": 1,
      "imageUrl": "https://example.com/cat.svg",
      "heroImage": "https://res.cloudinary.com/l44x18ko/image/upload/v1795688029/fillcart/banners/category-hero.svg",
      "banner": "https://res.cloudinary.com/l44x18ko/image/upload/v1795688029/fillcart/banners/category-hero.svg",
      "hero": {
        "title": "Groceries for Your Daily Needs",
        "subtitle": "Fresh fruits & vegetables, dairy, snacks, staples and more — all at great prices.",
        "image": "https://res.cloudinary.com/l44x18ko/image/upload/v1795688029/fillcart/banners/category-hero.svg"
      },
      "subcategories": [
        { "slug": "fruits-vegetables", "name": "Fruits & Vegetables", "count": 28 },
        { "slug": "atta-grains", "name": "Atta & Grains", "count": 14 }
      ],
      "brands": [
        { "name": "Aashirvaad", "count": 24 },
        { "name": "Fortune", "count": 18 },
        { "name": "Amul", "count": 32 }
      ],
      "priceRange": {
        "min": 10,
        "max": 850
      }
    }
  }
  ```
* **Error Codes:** `NOT_FOUND` (404).

---

### 3.3 Stores (`/api/v1/stores`)

#### `GET /api/v1/stores`
* **Auth:** Public
* **Query Parameters (`getStoresSchema`):**
  * `q` (string, optional): Store name search.
  * `lat` (number, -90 to 90, optional): Customer latitude.
  * `lng` (number, -180 to 180, optional): Customer longitude.
  * `sort` (enum: `"distance"`, `"rating"`, `"popular"`, `"name"`, optional).
* **Success Response (200):**
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "s1a2b3c4-0000-4000-8000-000000000001",
        "slug": "fresh-mart-supermarket",
        "name": "FreshMart",
        "rating": 4.8,
        "reviewCount": 1200,
        "ratingCount": 1200,
        "freeDeliveryThreshold": 199,
        "freeDeliveryAbove": 199,
        "deliveryTimeMin": 12,
        "deliveryTimeMax": 22,
        "deliveryTimeEstimate": "12-22 min",
        "isOpen": true,
        "distanceKm": 1.2,
        "isVerified": true,
        "tags": "Grocery · Vegetables · Daily Needs",
        "cover": "https://res.cloudinary.com/l44x18ko/image/upload/v1795688075/fillcart/stores/fresh-mart-supermarket-cover.png",
        "logo": "/images/stores/fresh-mart-logo.svg"
      }
    ]
  }
  ```

#### `GET /api/v1/stores/:slug`
* **Auth:** Public
* **Path Parameters:** `slug` (string, required).
* **Query Parameters:** `lat`, `lng` (optional, for distance computation).
* **Success Response (200):** Returns store detail + `products: Product[]` preview list.
* **Error Codes:** `NOT_FOUND` (404).

---

### 3.4 Offers (`/api/v1/offers`)

#### `GET /api/v1/offers`
* **Auth:** Public
* **Query Parameters:** `type` (optional: `"BANK"`, `"WALLET"`, `"UPI"`).
* **Success Response (200):**
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "off-1",
        "type": "BANK",
        "name": "HDFC Bank Credit Card",
        "partnerName": "HDFC Bank Credit Card",
        "code": "BANK10",
        "headline": "Up to 10% off",
        "title": "Up to 10% off",
        "details": ["Min. order ₹500", "Max. discount ₹100"],
        "validTill": "2026-12-31T23:59:59.000Z",
        "termsUrl": "/terms"
      }
    ]
  }
  ```

---

### 3.5 Search (`/api/v1/search`)

#### `GET /api/v1/search`
* **Auth:** Public
* **Query Parameters (`searchQuerySchema`):**
  * `q` (string, 2 to 100 chars, required).
  * `limit` (integer, 1 to 50, default: 8).
  * `category` (string, optional Category slug).
  * `store` (string, optional Store slug).
* **Success Response (200):**
  ```json
  {
    "success": true,
    "data": {
      "products": [ ... ],
      "stores": [ ... ],
      "categories": [ ... ]
    }
  }
  ```

#### `GET /api/v1/search/suggestions`
* **Auth:** Public
* **Query Parameters:** `q` (string, min: 1).
* **Success Response (200):** Returns matching entity suggestions.

---

### 3.6 Wishlist (`/api/v1/wishlist`)

All wishlist routes require customer authentication (`Authorization: Bearer <jwt>`).

#### `GET /api/v1/wishlist`
* **Success Response (200):** Returns array of wishlist items with nested formatted products.

#### `POST /api/v1/wishlist/items`
* **Body:** `{ productId?: string, slug?: string }` (at least one required).
* **Success Response (201):** Returns created wishlist item.

#### `DELETE /api/v1/wishlist/items/:productId`
* **Path Parameters:** `productId` (UUID or slug).
* **Success Response (200):** `{ success: true, data: { message: "Product removed from wishlist" } }`.

#### `POST /api/v1/wishlist/merge`
* **Body (`mergeWishlistSchema`):**
  ```json
  {
    "productIds": ["tomato", "onion", "e3b0c442-98fc-1c14-9afbf4c8996fb924"]
  }
  ```
  *(Max 100 items per request. Idempotent: duplicates and already wishlisted products do not create redundant database rows. Inactive or invalid IDs are skipped safely).*
* **Success Response (200):**
  ```json
  {
    "success": true,
    "data": {
      "wishlist": [ ... ],
      "skippedIds": ["invalid-slug-or-id"]
    }
  }
  ```

---

### 3.7 Cart (`/api/v1/cart`)

All cart routes require customer authentication (`Authorization: Bearer <jwt>`).

#### `GET /api/v1/cart`
* **Success Response (200):** Returns active cart with items, pricing calculation, delivery fee, taxes, discount, and grand total.

#### `POST /api/v1/cart/items`
* **Body:** `{ productId?: string, slug?: string, quantity: number (1-20) }`.
* **Success Response (200):** Returns updated cart state.

#### `PATCH /api/v1/cart/items/:id`
* **Body:** `{ quantity: number (0-20) }` (quantity 0 removes item).
* **Success Response (200):** Returns updated cart state (`items`, `subtotal`, `totalItems`, `deliveryFee`, `tax`, `discount`, `total`, `appliedCouponCode`, `appliedCoupon`).

#### `DELETE /api/v1/cart/items/:id`
* **Success Response (200):** Removes item from cart and returns the full updated cart state (`items`, `subtotal`, `totalItems`, `deliveryFee`, `tax`, `discount`, `total`, `appliedCouponCode`, `appliedCoupon`) matching `GET /api/v1/cart`.

#### `POST /api/v1/cart/merge`
* **Body (`mergeCartSchema`):**
  ```json
  {
    "items": [
      { "slug": "tomato", "quantity": 2 },
      { "productId": "e3b0c442-98fc-1c14-9afbf4c8996fb924", "quantity": 1 }
    ]
  }
  ```
* **Success Response (200):** Idempotently merges items into server cart (race-safe on concurrent requests without duplicating quantities) and returns the merged server cart.

#### `DELETE /api/v1/cart`
* **Success Response (200):** Clears all items in customer's cart and returns empty cart state (`items: []`, totals `0`, and `message`).

---

### 3.8 Checkout, Orders & Payments

#### `POST /api/v1/orders`
* **Auth:** Required (Customer)
* **Body (`createOrderSchema`):**
  ```json
  {
    "addressId": "373c8dd1-c193-4154-aa0d-dfaca6efb520",
    "paymentMethod": "COD" | "ONLINE",
    "notes": "Ring bell twice, leave with guard"
  }
  ```
* **Success Response (201):**
  ```json
  {
    "success": true,
    "data": {
      "id": "786362d1-c193-4154-aa0d-dfaca6efb520",
      "orderNumber": "FC-786362",
      "orderId": "FC-786362",
      "status": "PLACED",
      "paymentMethod": "COD",
      "paymentStatus": "PENDING",
      "subtotal": 728,
      "deliveryFee": 0,
      "tax": 15,
      "discount": 0,
      "total": 743,
      "vendorName": "FreshMart",
      "items": [
        {
          "id": "item-1",
          "productId": "prod-1",
          "name": "Margherita Pizza",
          "image": "https://example.com/pizza.jpg",
          "price": 229,
          "quantity": 2,
          "lineTotal": 458
        }
      ]
    }
  }
  ```
* **Error Codes:** `CART_EMPTY` (400), `OUT_OF_STOCK` (400), `ADDRESS_NOT_FOUND` (404).

#### `POST /api/v1/payments/initiate`
* **Auth:** Required (Customer)
* **Body:**
  ```json
  {
    "orderId": "order-uuid",
    "method": "UPI" | "CARD" | "NETBANKING" | "WALLET",
    "details": {
      "upiId": "name@vpa",
      "cardNumber": "4000000000000002",
      "expiry": "12/28",
      "cvv": "123",
      "cardholderName": "Name",
      "bankCode": "HDFC",
      "walletCode": "PAYTM"
    }
  }
  ```
* **Success Response (201):** Returns `{ paymentId, orderId, method, status: "REQUIRES_OTP", devHint }`.

#### `POST /api/v1/payments/verify-otp`
* **Auth:** Required (Customer)
* **Body:** `{ paymentId: string, otp: string (6 digits) }`.
* **OTP Rules:**
  * Default test OTP: `123456` -> Confirms payment and updates order to `PLACED`.
  * Incorrect OTP -> Decrements attempt counter (3 total attempts).
  * 3rd failure or test decline card (`4000 0000 0000 0002`) -> Transitions payment to `PAYMENT_DECLINED` without confirming order.
* **Success Response (200):** `{ status: "PAID", orderNumber: "FC-xxxxxx" }`.
* **Error Codes:** `INVALID_OTP` (400), `OTP_ATTEMPTS_EXCEEDED` (400), `PAYMENT_DECLINED` (400).

---

### 3.9 Blogs (`/api/v1/blogs`)

#### `GET /api/v1/blogs`
* **Auth:** Public
* **Query Parameters (`getBlogsQuerySchema`):**
  * `category` (string, optional): Filter by blog category.
  * `page` (integer, default: 1).
  * `limit` (integer, max: 50, default: 10).
* **Success Response (200):**
  ```json
  {
    "success": true,
    "data": [
      {
        "id": "blog-1",
        "slug": "how-quick-commerce-is-transforming-grocery",
        "title": "How Quick-Commerce is Transforming Grocery Delivery",
        "category": "Quick Commerce",
        "readTimeMinutes": 5,
        "isFeatured": true
      }
    ],
    "categories": [
      "Customer Stories",
      "Food & Recipes",
      "Health & Wellness",
      "Quick Commerce",
      "Sustainability"
    ],
    "pagination": {
      "total": 12,
      "page": 1,
      "limit": 10,
      "totalPages": 2
    }
  }
  ```

#### `GET /api/v1/blogs/:slug`
* **Auth:** Public
* **Success Response (200):** Returns full blog post article body, tags, author, and metadata.
* **Error Codes:** `BLOG_NOT_FOUND` (404).

---

### 3.10 Customer Delivery Addresses (`/api/v1/addresses`)

All address routes require customer authentication (`Authorization: Bearer <jwt>`).

* `GET /api/v1/addresses` -> List customer saved addresses.
* `POST /api/v1/addresses` -> Create new delivery address.
  * Body: `{ fullName, phone, addressLine1, addressLine2?, landmark?, city, state, postalCode, addressType: "HOME" | "WORK" | "OTHER", isDefault?: boolean }`.
* `PUT /api/v1/addresses/:id` -> Update address.
* `DELETE /api/v1/addresses/:id` -> Delete address.
* `PATCH /api/v1/addresses/:id/default` -> Set as default delivery address.

---

### 3.11 Other Support & Informational Endpoints
* `GET /api/v1/delivery-slots` -> Live 15-minute delivery slot windows.
* `POST /api/v1/contact` -> Customer inquiry contact form (rate-limited: 5 requests / 10 min per IP). Saves the submission in `customer.contact_messages` and triggers an async email notification via the notifier layer without blocking the HTTP response.
  * **New `contact_messages` persistence fields:**
    * `status`: `ContactMessageStatus` enum (`NEW`, `IN_PROGRESS`, `RESOLVED`), default `NEW` (indexed).
    * `email_status`: `ContactEmailStatus` enum (`PENDING`, `SENT`, `FAILED`, `SKIPPED`), default `PENDING`.
    * `email_error`: nullable text storing short non-secret error code/reason.
    * `email_sent_at`: nullable timestamp recorded when SMTP delivery succeeds.
    * `handled_by`: nullable string identifier of the support agent handling the ticket.
    * `handled_at`: nullable timestamp when support handling occurred.
    * `internal_note`: nullable text for internal support team notes.
    * Indexes on `status` and `created_at`.
* `POST /api/v1/newsletter/subscribe` -> Newsletter subscription.
* `GET /api/v1/careers` & `POST /api/v1/careers/apply` -> Job listings and job applications.
* `POST /api/v1/partners/lead` -> Vendor/partner onboarding lead submissions.
* `GET /api/v1/faqs` -> Categorized customer FAQ lists.

---

### 3.12 Support Admin Dashboard Integration Notes
* **What the admin dashboard will read:** Query `customer.contact_messages` ordered by `created_at` (indexed) filtering by `status` (`NEW` | `IN_PROGRESS` | `RESOLVED`, indexed) and `email_status` (`PENDING` | `SENT` | `FAILED` | `SKIPPED`) along with `email_error`, `email_sent_at`, `handled_by`, `handled_at`, and `internal_note`.
* **What needs to be built next for admin support:** Authenticated admin list/detail endpoints, status transition + `internal_note`/`handled_by`/`handled_at` update endpoint, optional admin reply endpoint, and admin/support RBAC middleware checking Central Auth roles before exposing PII.
