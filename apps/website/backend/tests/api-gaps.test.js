import crypto from "node:crypto";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { setMockJwks, clearJwksCache } from "../src/utils/jwks.js";
import { calculateDistanceKm, checkIsOpen } from "../src/utils/serialize.js";

describe("Customer API Gaps & Frontend Integration Enhancements", () => {
  let testPrivateKey;
  let testPublicKey;
  let customerToken;
  const customerId = "99999999-9999-4999-8999-999999999999";
  const kid = "test-key-api-gaps";

  // Test entities created for clean verification
  const testStoreSlug = "gaps-test-store";
  let testStoreId;
  const testCategorySlug = "gaps-test-category";
  let testCategoryId;
  const testProduct1Slug = "gaps-test-product-1";
  let testProduct1Id;
  const testProduct2Slug = "gaps-test-product-2";
  let testProduct2Id;
  const testOfferCode = "GAPSTEST10";
  let testOfferId;

  function mintToken({
    sub = customerId,
    iss = "https://auth.fillcart.internal",
    aud = "customer-backend",
    account_type = "CUSTOMER",
    account_status = "ACTIVE",
    exp = Math.floor(Date.now() / 1000) + 900,
    nbf = Math.floor(Date.now() / 1000) - 10,
    alg = "EdDSA",
    privateKey = testPrivateKey,
  } = {}) {
    const header = { alg, typ: "JWT", kid };
    const payload = {
      sub,
      iss,
      aud,
      iat: Math.floor(Date.now() / 1000) - 10,
      nbf,
      exp,
      jti: crypto.randomUUID(),
      token_use: "access",
      session_id: crypto.randomUUID(),
      account_type,
      account_status,
      role: "CUSTOMER",
    };

    const encHeader = Buffer.from(JSON.stringify(header)).toString("base64url");
    const encPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const dataToSign = Buffer.from(`${encHeader}.${encPayload}`);
    const signature = crypto.sign(null, dataToSign, privateKey).toString("base64url");

    return `${encHeader}.${encPayload}.${signature}`;
  }

  beforeAll(async () => {
    // 1. Setup mock JWKS for customer auth
    const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519");
    testPrivateKey = privateKey;
    testPublicKey = publicKey;

    const jwk = testPublicKey.export({ format: "jwk" });
    setMockJwks([
      {
        ...jwk,
        kid,
        kty: "OKP",
        crv: "Ed25519",
        use: "sig",
        alg: "EdDSA",
      },
    ]);

    customerToken = mintToken();

    // 2. Clean previous test artifacts if any
    await cleanupTestData();

    // 3. Seed test category
    const cat = await prisma.category.create({
      data: {
        slug: testCategorySlug,
        name: "Gaps Test Category",
        subtitle: "Fresh test essentials",
        position: 999,
        imageUrl: "https://example.com/cat.png",
        heroImage: "https://example.com/cat-hero.png",
        heroTitle: "Super Hero Title",
        heroSubtitle: "Super Hero Subtitle",
        isActive: true,
      },
    });
    testCategoryId = cat.id;

    // 4. Seed test store (Indore coordinates: 22.7196, 75.8577)
    const store = await prisma.store.create({
      data: {
        slug: testStoreSlug,
        name: "Gaps Super Store",
        category: "Grocery & Essentials",
        rating: 4.9,
        reviewCount: 350,
        address: "C21 Mall, AB Road, Indore",
        latitude: 22.7533,
        longitude: 75.8937,
        deliveryTimeMin: 12,
        deliveryTimeMax: 22,
        minOrderAmount: 99,
        freeDeliveryThreshold: 299,
        openHours: "07:00 - 23:00",
        coverImageUrl: "https://example.com/store-cover.jpg",
        logoImageUrl: "https://example.com/store-logo.png",
        isVerified: true,
        tags: ["Supermarket", "Organic", "Snacks"],
        isActive: true,
      },
    });
    testStoreId = store.id;

    // 5. Seed test products
    const p1 = await prisma.product.create({
      data: {
        slug: testProduct1Slug,
        name: "Gaps Organic Apples",
        brand: "FarmFresh",
        price: 180.0,
        mrp: 240.0, // 25% discount
        unit: "1 kg",
        description: "Juicy organic fresh apples",
        rating: 4.9,
        reviewCount: 120,
        inStock: true,
        countInStock: 40,
        primaryImageUrl: "https://example.com/apples.jpg",
        categoryId: testCategoryId,
        storeId: testStoreId,
        subcategory: "Fresh Fruits",
        tagline: "Crisp & Sweet",
        boughtThisWeekText: "2K+ bought this week",
        highlights: [{ title: "Farm Picked", sub: "100% natural" }],
        info: [["Origin", "Kashmir"], ["Grade", "A"]],
        packSizes: [
          { label: "500 g", unit: "500g", price: 95, mrp: 125 },
          { label: "1 kg", unit: "1kg", price: 180, mrp: 240 },
        ],
        isActive: true,
      },
    });
    testProduct1Id = p1.id;

    const p2 = await prisma.product.create({
      data: {
        slug: testProduct2Slug,
        name: "Gaps Himalayan Salt",
        brand: "PureHimalaya",
        price: 90.0,
        mrp: 100.0, // 10% discount
        unit: "500 g",
        description: "Pure rock mineral salt",
        rating: 4.2,
        reviewCount: 45,
        inStock: false,
        countInStock: 0,
        primaryImageUrl: "https://example.com/salt.jpg",
        categoryId: testCategoryId,
        storeId: testStoreId,
        subcategory: "Spices & Seasoning",
        tagline: "Natural Rock Salt",
        boughtThisWeekText: "500+ bought this week",
        highlights: [{ title: "Mineral Rich", sub: "84 minerals" }],
        info: [["Type", "Rock Salt"]],
        packSizes: [{ label: "500 g", unit: "500g", price: 90, mrp: 100 }],
        isActive: true,
      },
    });
    testProduct2Id = p2.id;

    // Link products to store
    await prisma.storeProduct.createMany({
      data: [
        { storeId: testStoreId, productId: testProduct1Id },
        { storeId: testStoreId, productId: testProduct2Id },
      ],
      skipDuplicates: true,
    });

    // 6. Seed test offer
    const off = await prisma.offer.create({
      data: {
        type: "BANK",
        partnerName: "HDFC Bank",
        code: testOfferCode,
        title: "10% Instant Discount",
        discountText: "Flat 10% off",
        minOrder: 500,
        description: "Valid on all HDFC credit cards",
        details: ["Min order ₹500", "Max discount ₹100", "Valid on selected stores"],
        isActive: true,
      },
    });
    testOfferId = off.id;
  });

  afterAll(async () => {
    await cleanupTestData();
    clearJwksCache();
  });

  async function cleanupTestData() {
    try {
      if (testProduct1Id || testProduct2Id) {
        await prisma.wishlistItem.deleteMany({
          where: {
            productId: { in: [testProduct1Id, testProduct2Id].filter(Boolean) },
          },
        });
        await prisma.storeProduct.deleteMany({
          where: {
            productId: { in: [testProduct1Id, testProduct2Id].filter(Boolean) },
          },
        });
      }
      await prisma.product.deleteMany({
        where: {
          slug: { in: [testProduct1Slug, testProduct2Slug] },
        },
      });
      await prisma.store.deleteMany({
        where: { slug: testStoreSlug },
      });
      await prisma.category.deleteMany({
        where: { slug: testCategorySlug },
      });
      await prisma.offer.deleteMany({
        where: { code: testOfferCode },
      });
    } catch {
      // ignore in cleanup
    }
  }

  // =========================================================================
  // 1. PRODUCTS API ENHANCEMENT TESTS
  // =========================================================================
  describe("GET /api/v1/products (Filters & Sort)", () => {
    it("filters products by subcategory query param", async () => {
      const res = await request(app)
        .get("/api/v1/products")
        .query({ category: testCategorySlug, subcategory: "Fresh Fruits" });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items).toHaveLength(1);
      expect(res.body.data.items[0].slug).toBe(testProduct1Slug);
      expect(res.body.data.items[0].subcategory).toBe("Fresh Fruits");
    });

    it("filters products by comma-separated brand query param", async () => {
      const res = await request(app)
        .get("/api/v1/products")
        .query({ category: testCategorySlug, brand: "FarmFresh, OtherBrand" });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items).toHaveLength(1);
      expect(res.body.data.items[0].brand).toBe("FarmFresh");
    });

    it("filters products by inStock boolean flag", async () => {
      const inStockRes = await request(app)
        .get("/api/v1/products")
        .query({ category: testCategorySlug, inStock: "true" });

      expect(inStockRes.status).toBe(200);
      expect(inStockRes.body.data.items).toHaveLength(1);
      expect(inStockRes.body.data.items[0].slug).toBe(testProduct1Slug);

      const outOfStockRes = await request(app)
        .get("/api/v1/products")
        .query({ category: testCategorySlug, inStock: "false" });

      expect(outOfStockRes.status).toBe(200);
      expect(outOfStockRes.body.data.items).toHaveLength(1);
      expect(outOfStockRes.body.data.items[0].slug).toBe(testProduct2Slug);
    });

    it("filters products by minPrice and maxPrice", async () => {
      const priceRes = await request(app)
        .get("/api/v1/products")
        .query({ category: testCategorySlug, minPrice: 100, maxPrice: 200 });

      expect(priceRes.status).toBe(200);
      expect(priceRes.body.data.items).toHaveLength(1);
      expect(priceRes.body.data.items[0].slug).toBe(testProduct1Slug);
    });

    it("supports sort=discount (descending percentage discount)", async () => {
      const res = await request(app)
        .get("/api/v1/products")
        .query({ category: testCategorySlug, sort: "discount" });

      expect(res.status).toBe(200);
      expect(res.body.data.items.length).toBeGreaterThanOrEqual(2);
      // Product 1 (25% off) should rank ahead of Product 2 (10% off)
      const slugs = res.body.data.items.map((it) => it.slug);
      const idx1 = slugs.indexOf(testProduct1Slug);
      const idx2 = slugs.indexOf(testProduct2Slug);
      expect(idx1).toBeLessThan(idx2);
    });

    it("supports sort=rating (descending product rating)", async () => {
      const res = await request(app)
        .get("/api/v1/products")
        .query({ category: testCategorySlug, sort: "rating" });

      expect(res.status).toBe(200);
      const slugs = res.body.data.items.map((it) => it.slug);
      const idx1 = slugs.indexOf(testProduct1Slug);
      const idx2 = slugs.indexOf(testProduct2Slug);
      expect(idx1).toBeLessThan(idx2);
    });

    it("supports store products query with filters: GET /products?store=<slug>", async () => {
      const res = await request(app)
        .get("/api/v1/products")
        .query({ store: testStoreSlug, subcategory: "Fresh Fruits" });

      expect(res.status).toBe(200);
      expect(res.body.data.items).toHaveLength(1);
      expect(res.body.data.items[0].slug).toBe(testProduct1Slug);
    });

    it("enforces max limit of 50 on products endpoint", async () => {
      const res = await request(app)
        .get("/api/v1/products")
        .query({ limit: 51 });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe("GET /api/v1/products/:slug (Extended Product Detail)", () => {
    it("returns newly added fields: tagline, boughtThisWeekText, highlights, info, packSizes, subcategory", async () => {
      const res = await request(app).get(`/api/v1/products/${testProduct1Slug}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const p = res.body.data;
      expect(p.slug).toBe(testProduct1Slug);
      expect(p.tagline).toBe("Crisp & Sweet");
      expect(p.boughtThisWeekText).toBe("2K+ bought this week");
      expect(p.subcategory).toBe("Fresh Fruits");
      expect(Array.isArray(p.highlights)).toBe(true);
      expect(p.highlights[0].title).toBe("Farm Picked");
      expect(Array.isArray(p.info)).toBe(true);
      expect(Array.isArray(p.packSizes)).toBe(true);
      expect(p.packSizes).toHaveLength(2);
      expect(p.packSizes[0]).toMatchObject({ label: "500 g", price: 95, mrp: 125 });
    });
  });

  // =========================================================================
  // 2. CATEGORIES DETAIL API TESTS
  // =========================================================================
  describe("GET /api/v1/categories/:slug", () => {
    it("returns category detail with aggregated subcategories, brands, priceRange and hero", async () => {
      const res = await request(app).get(`/api/v1/categories/${testCategorySlug}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const c = res.body.data;

      expect(c.slug).toBe(testCategorySlug);
      expect(c.name).toBe("Gaps Test Category");
      expect(c.heroImage).toBe("https://example.com/cat-hero.png");
      expect(c.hero).toMatchObject({
        title: "Super Hero Title",
        subtitle: "Super Hero Subtitle",
        image: "https://example.com/cat-hero.png",
      });

      // Subcategories
      expect(Array.isArray(c.subcategories)).toBe(true);
      const freshFruits = c.subcategories.find((s) => s.name === "Fresh Fruits");
      expect(freshFruits).toBeDefined();
      expect(freshFruits.count).toBe(1);

      // Brands
      expect(Array.isArray(c.brands)).toBe(true);
      const farmFresh = c.brands.find((b) => b.name === "FarmFresh");
      expect(farmFresh).toBeDefined();
      expect(farmFresh.count).toBe(1);

      // Price Range
      expect(c.priceRange).toMatchObject({ min: 90, max: 180 });
    });

    it("returns 404 for nonexistent category slug", async () => {
      const res = await request(app).get("/api/v1/categories/nonexistent-cat-slug");
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  // =========================================================================
  // 3. STORES API ENHANCEMENT & HAVERSINE TESTS
  // =========================================================================
  describe("GET /api/v1/stores (Haversine Distance & Aliases)", () => {
    it("returns distanceKm: null when lat/lng are omitted", async () => {
      const res = await request(app).get("/api/v1/stores");

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const st = res.body.data.find((s) => s.slug === testStoreSlug);
      expect(st).toBeDefined();
      expect(st.distanceKm).toBeNull();
      // Computed aliases
      expect(st.ratingCount).toBe(350);
      expect(st.freeDeliveryAbove).toBe(299);
      expect(st.deliveryTimeEstimate).toBe("12-22 min");
      expect(typeof st.isOpen).toBe("boolean");
      expect(st.isVerified).toBe(true);
      expect(st.tags).toEqual(["Supermarket", "Organic", "Snacks"]);
    });

    it("computes Haversine distanceKm when lat and lng are provided", async () => {
      // User location: Rajwada, Indore (22.7196, 75.8577)
      // Store location: C21 Mall, Indore (22.7533, 75.8937)
      // Expected distance: ~5.3 km
      const res = await request(app)
        .get("/api/v1/stores")
        .query({ lat: 22.7196, lng: 75.8577 });

      expect(res.status).toBe(200);
      const st = res.body.data.find((s) => s.slug === testStoreSlug);
      expect(st).toBeDefined();
      expect(typeof st.distanceKm).toBe("number");
      expect(st.distanceKm).toBeGreaterThan(4);
      expect(st.distanceKm).toBeLessThan(7);
    });

    it("sorts stores by distance when sort=distance and lat/lng are provided", async () => {
      const res = await request(app)
        .get("/api/v1/stores")
        .query({ lat: 22.7533, lng: 75.8937, sort: "distance" });

      expect(res.status).toBe(200);
      const storesWithDist = res.body.data.filter((s) => s.distanceKm !== null);
      if (storesWithDist.length >= 2) {
        expect(storesWithDist[0].distanceKm).toBeLessThanOrEqual(storesWithDist[1].distanceKm);
      }
    });

    it("utility functions calculateDistanceKm and checkIsOpen compute correctly", () => {
      const dist = calculateDistanceKm(22.7196, 75.8577, 22.7533, 75.8937);
      expect(dist).toBeCloseTo(5.3, 0);

      expect(calculateDistanceKm(null, null, 22.7533, 75.8937)).toBeNull();
      expect(checkIsOpen("00:00 - 23:59")).toBe(true);
    });
  });

  // =========================================================================
  // 4. SEARCH API ENHANCEMENT TESTS
  // =========================================================================
  describe("GET /api/v1/search (Limit up to 50 & Category/Store filters)", () => {
    it("accepts limit up to 50 without validation error", async () => {
      const res = await request(app)
        .get("/api/v1/search")
        .query({ q: "Organic", limit: 50 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it("rejects search limit exceeding 50", async () => {
      const res = await request(app)
        .get("/api/v1/search")
        .query({ q: "Organic", limit: 51 });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it("filters search products by category query param", async () => {
      const res = await request(app)
        .get("/api/v1/search")
        .query({ q: "Apples", category: testCategorySlug });

      expect(res.status).toBe(200);
      const prods = res.body.data.products;
      expect(prods.some((p) => p.slug === testProduct1Slug)).toBe(true);
    });

    it("filters search products by store query param", async () => {
      const res = await request(app)
        .get("/api/v1/search")
        .query({ q: "Salt", store: testStoreSlug });

      expect(res.status).toBe(200);
      const prods = res.body.data.products;
      expect(prods.some((p) => p.slug === testProduct2Slug)).toBe(true);
    });
  });

  // =========================================================================
  // 5. OFFERS API ALIASES TESTS
  // =========================================================================
  describe("GET /api/v1/offers", () => {
    it("returns formatted offer with name, headline, validTill, details and termsUrl", async () => {
      const res = await request(app).get("/api/v1/offers");

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const off = res.body.data.find((o) => o.code === testOfferCode);
      expect(off).toBeDefined();
      expect(off.name).toBe("HDFC Bank");
      expect(off.headline).toBe("10% Instant Discount");
      expect(Array.isArray(off.details)).toBe(true);
      expect(off.details).toContain("Min order ₹500");
      expect(off.termsUrl).toBe("/terms");
    });
  });

  // =========================================================================
  // 6. WISHLIST MERGE API TESTS
  // =========================================================================
  describe("POST /api/v1/wishlist/merge", () => {
    it("requires authentication (returns 401 without auth header)", async () => {
      const res = await request(app)
        .post("/api/v1/wishlist/merge")
        .send({ productIds: [testProduct1Slug] });

      expect(res.status).toBe(401);
    });

    it("merges valid products into wishlist and reports skipped invalid IDs", async () => {
      const res = await request(app)
        .post("/api/v1/wishlist/merge")
        .set("Authorization", `Bearer ${customerToken}`)
        .send({ productIds: [testProduct1Slug, "completely-invalid-slug-999"] });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.skippedIds).toContain("completely-invalid-slug-999");
      const wishlistProducts = res.body.data.wishlist.map((it) => it.product.slug);
      expect(wishlistProducts).toContain(testProduct1Slug);
    });

    it("is strictly idempotent: merging same products again does not duplicate items", async () => {
      const res = await request(app)
        .post("/api/v1/wishlist/merge")
        .set("Authorization", `Bearer ${customerToken}`)
        .send({ productIds: [testProduct1Slug, testProduct1Slug] });

      expect(res.status).toBe(200);
      const itemsMatchingP1 = res.body.data.wishlist.filter(
        (it) => it.product.slug === testProduct1Slug
      );
      expect(itemsMatchingP1).toHaveLength(1);
    });
  });

  // =========================================================================
  // 7. BLOGS API CATEGORIES & FILTER TESTS
  // =========================================================================
  describe("GET /api/v1/blogs (Categories list & filter)", () => {
    it("returns distinct categories list in the blogs response", async () => {
      const res = await request(app).get("/api/v1/blogs");

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(Array.isArray(res.body.categories)).toBe(true);
      expect(res.body.categories.length).toBeGreaterThan(0);
    });

    it("filters blogs by category query param", async () => {
      const initial = await request(app).get("/api/v1/blogs");
      const availableCat = initial.body.categories[0];

      if (availableCat) {
        const filtered = await request(app)
          .get("/api/v1/blogs")
          .query({ category: availableCat });

        expect(filtered.status).toBe(200);
        expect(filtered.body.success).toBe(true);
        expect(filtered.body.data.every((b) => b.category === availableCat)).toBe(true);
      }
    });
  });
});
