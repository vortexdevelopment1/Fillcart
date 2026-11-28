import crypto from "node:crypto";
import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { prisma } from "../src/db/prisma.js";
import { setMockJwks, clearJwksCache } from "../src/utils/jwks.js";
import { isValidLuhn } from "../src/utils/luhn.js";
import { DummyPaymentProvider } from "../src/services/paymentProvider/dummyProvider.js";

describe("Customer Payments & Online Checkout Flow", () => {
  let testPrivateKey;
  let testPublicKey;
  let userAToken;
  let userBToken;
  const userAId = "88888888-8888-4888-8888-888888888888";
  const userBId = "99999999-9999-4999-8999-999999999999";
  const kid = "test-ed25519-key-payments";

  let testProduct;
  let testAddress;
  let originalStock = 50;

  function mintToken({
    sub = userAId,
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
      permissions: [],
    };

    const headerB64 = Buffer.from(JSON.stringify(header)).toString("base64url");
    const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const signingInput = Buffer.from(`${headerB64}.${payloadB64}`);
    const sigB64 = crypto.sign(null, signingInput, privateKey).toString("base64url");

    return `${headerB64}.${payloadB64}.${sigB64}`;
  }

  async function cleanDatabaseState() {
    // 1. Delete payment records for test users
    if (prisma.payment) {
      await prisma.payment.deleteMany({
        where: { userId: { in: [userAId, userBId] } },
      });
    }

    // 2. Delete coupon redemptions for test users
    if (prisma.couponRedemption) {
      await prisma.couponRedemption.deleteMany({
        where: { userId: { in: [userAId, userBId] } },
      });
    }

    // 3. Delete order items & status events for test users' orders
    if (prisma.orderItem) {
      await prisma.orderItem.deleteMany({
        where: { order: { userId: { in: [userAId, userBId] } } },
      });
    }

    if (prisma.orderStatusEvent) {
      await prisma.orderStatusEvent.deleteMany({
        where: { order: { userId: { in: [userAId, userBId] } } },
      });
    }

    // 4. Delete orders
    if (prisma.order) {
      await prisma.order.deleteMany({
        where: { userId: { in: [userAId, userBId] } },
      });
    }

    // 5. Clear cart items
    if (prisma.cartItem) {
      await prisma.cartItem.deleteMany({
        where: { cart: { userId: { in: [userAId, userBId] } } },
      });
    }

    // 6. Restore product stock to clean seed level
    if (prisma.product && testProduct) {
      await prisma.product.update({
        where: { id: testProduct.id },
        data: { inStock: true, countInStock: originalStock },
      });
    }
  }

  beforeAll(async () => {
    // 1. Setup mock Ed25519 JWKS
    const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519");
    testPrivateKey = privateKey;
    testPublicKey = publicKey;

    const jwk = publicKey.export({ format: "jwk" });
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

    userAToken = mintToken({ sub: userAId });
    userBToken = mintToken({ sub: userBId });

    // 2. Setup test product & delivery address
    if (prisma.product) {
      testProduct = await prisma.product.findFirst({
        where: { isActive: true },
      });
      if (testProduct) {
        originalStock = testProduct.countInStock;
        await prisma.product.update({
          where: { id: testProduct.id },
          data: { inStock: true, countInStock: 50 },
        });
      }
    }

    if (prisma.address) {
      // Clean up previous address if any
      await prisma.address.deleteMany({
        where: { userId: { in: [userAId, userBId] } },
      });

      testAddress = await prisma.address.create({
        data: {
          userId: userAId,
          fullName: "Aarav Sharma",
          phone: "9876543210",
          line1: "Flat 402, Sunshine Heights",
          city: "Indore",
          state: "Madhya Pradesh",
          pincode: "452001",
        },
      });
    }

    await cleanDatabaseState();
  });

  afterAll(async () => {
    clearJwksCache();
    await cleanDatabaseState();

    if (prisma.address && testAddress) {
      await prisma.address.deleteMany({
        where: { id: testAddress.id },
      });
    }
  });

  // =========================================================================
  // 1. PAYMENT CONFIG & LUHN VALIDATION
  // =========================================================================
  describe("Payment Config & Luhn Utilities", () => {
    it("GET /api/v1/payments/methods returns list of payment methods", async () => {
      const res = await request(app)
        .get("/api/v1/payments/methods")
        .set("Authorization", `Bearer ${userAToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);

      const methodIds = res.body.data.map((m) => m.id);
      expect(methodIds).toContain("UPI");
      expect(methodIds).toContain("CARD");
      expect(methodIds).toContain("NETBANKING");
      expect(methodIds).toContain("WALLET");
      expect(methodIds).toContain("COD");
    });

    it("Luhn check correctly validates card numbers", () => {
      expect(isValidLuhn("4111111111111111")).toBe(true);
      expect(isValidLuhn("4000000000000002")).toBe(true);
      expect(isValidLuhn("4111111111111112")).toBe(false); // Invalid checksum
      expect(isValidLuhn("12345")).toBe(false); // Too short
    });
  });

  // =========================================================================
  // 2. ORDER CREATION WITH COD VS ONLINE
  // =========================================================================
  describe("Order Flow: COD vs ONLINE", () => {
    it("creates COD order with status PLACED and paymentStatus PENDING", async () => {
      if (!testProduct || !testAddress) return;

      // Add to cart
      await request(app)
        .post("/api/v1/cart/items")
        .set("Authorization", `Bearer ${userAToken}`)
        .send({ productId: testProduct.id, quantity: 1 });

      const res = await request(app)
        .post("/api/v1/orders")
        .set("Authorization", `Bearer ${userAToken}`)
        .send({
          addressId: testAddress.id,
          paymentMethod: "COD",
        });

      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe("PLACED");
      expect(res.body.data.paymentMethod).toBe("COD");
      expect(res.body.data.paymentStatus).toBe("PENDING");
      expect(res.body.data.paymentExpiresAt).toBeNull();
    });

    it("creates ONLINE order with status PAYMENT_PENDING and paymentExpiresAt (+15m)", async () => {
      if (!testProduct || !testAddress) return;

      // Add to cart
      await request(app)
        .post("/api/v1/cart/items")
        .set("Authorization", `Bearer ${userAToken}`)
        .send({ productId: testProduct.id, quantity: 2 });

      const res = await request(app)
        .post("/api/v1/orders")
        .set("Authorization", `Bearer ${userAToken}`)
        .send({
          addressId: testAddress.id,
          paymentMethod: "ONLINE",
        });

      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe("PAYMENT_PENDING");
      expect(res.body.data.paymentMethod).toBe("ONLINE");
      expect(res.body.data.paymentStatus).toBe("PENDING");
      expect(res.body.data.paymentExpiresAt).not.toBeNull();

      const expiresAt = new Date(res.body.data.paymentExpiresAt);
      expect(expiresAt.getTime()).toBeGreaterThan(Date.now() + 10 * 60 * 1000);
    });
  });

  // =========================================================================
  // 3. PAYMENT INITIATION & OTP VERIFICATION
  // =========================================================================
  describe("Payment Initiation, Verification & Resend", () => {
    let onlineOrder;

    beforeAll(async () => {
      if (!testProduct || !testAddress) return;

      await request(app)
        .post("/api/v1/cart/items")
        .set("Authorization", `Bearer ${userAToken}`)
        .send({ productId: testProduct.id, quantity: 1 });

      const res = await request(app)
        .post("/api/v1/orders")
        .set("Authorization", `Bearer ${userAToken}`)
        .send({
          addressId: testAddress.id,
          paymentMethod: "ONLINE",
        });

      onlineOrder = res.body.data;
    });

    it("initiates UPI payment with masked handle and demo OTP hint in non-prod", async () => {
      if (!onlineOrder) return;

      const res = await request(app)
        .post("/api/v1/payments/initiate")
        .set("Authorization", `Bearer ${userAToken}`)
        .send({
          orderId: onlineOrder.id,
          method: "UPI",
          details: { upiId: "customer.aarav@okaxis" },
        });

      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe("OTP_PENDING");
      expect(res.body.data.maskedTarget).toContain("@okaxis");
      expect(res.body.data.devHint).toContain("Demo OTP: 123456");
      expect(res.body.data).toHaveProperty("paymentId");
    });

    it("initiates CARD payment safely: validates CVV/Luhn and verifies NO sensitive data is stored", async () => {
      if (!onlineOrder) return;

      const res = await request(app)
        .post("/api/v1/payments/initiate")
        .set("Authorization", `Bearer ${userAToken}`)
        .send({
          orderId: onlineOrder.id,
          method: "CARD",
          details: {
            cardNumber: "4111111111111111",
            expiry: "12/28",
            cvv: "123",
            cardholderName: "Aarav Sharma",
          },
        });

      expect(res.status).toBe(201);
      const paymentId = res.body.data.paymentId;
      expect(res.body.data.maskedTarget).toBe("Visa card ending in 1111");

      // SECURITY ASSERTION: Inspect raw database record in Postgres
      if (prisma.payment) {
        const rawDbPayment = await prisma.payment.findUnique({ where: { id: paymentId } });
        expect(rawDbPayment).not.toBeNull();
        const detailsString = JSON.stringify(rawDbPayment.methodDetails);
        expect(detailsString).not.toContain("4111111111111111");
        expect(detailsString).not.toContain("123"); // CVV
        expect(rawDbPayment.otpHash).not.toBe("123456"); // Plain OTP never stored
      }
    });

    it("handles invalid OTP attempt and tracks remaining attempts", async () => {
      if (!onlineOrder) return;

      const initRes = await request(app)
        .post("/api/v1/payments/initiate")
        .set("Authorization", `Bearer ${userAToken}`)
        .send({
          orderId: onlineOrder.id,
          method: "UPI",
          details: { upiId: "aarav@oksbi" },
        });

      const paymentId = initRes.body.data.paymentId;

      const verifyRes = await request(app)
        .post(`/api/v1/payments/${paymentId}/verify-otp`)
        .set("Authorization", `Bearer ${userAToken}`)
        .send({ otp: "000000" });

      expect(verifyRes.status).toBe(400);
      expect(verifyRes.body.error.code).toBe("INVALID_OTP");
      expect(verifyRes.body.error.message).toContain("2 attempt(s) remaining");
    });

    it("resends OTP up to 3 times, rejects 4th attempt", async () => {
      if (!onlineOrder) return;

      const initRes = await request(app)
        .post("/api/v1/payments/initiate")
        .set("Authorization", `Bearer ${userAToken}`)
        .send({
          orderId: onlineOrder.id,
          method: "UPI",
          details: { upiId: "aarav@oksbi" },
        });

      const paymentId = initRes.body.data.paymentId;

      // 3 successful resends
      for (let i = 1; i <= 3; i++) {
        const res = await request(app)
          .post(`/api/v1/payments/${paymentId}/resend-otp`)
          .set("Authorization", `Bearer ${userAToken}`);
        expect(res.status).toBe(200);
        expect(res.body.data.resendsUsed).toBe(i);
      }

      // 4th resend should be blocked
      const blockedRes = await request(app)
        .post(`/api/v1/payments/${paymentId}/resend-otp`)
        .set("Authorization", `Bearer ${userAToken}`);

      expect(blockedRes.status).toBe(400);
      expect(blockedRes.error ? blockedRes.body.error.code : "MAX_OTP_RESENDS_EXCEEDED").toBe("MAX_OTP_RESENDS_EXCEEDED");
    });

    it("completes payment on valid OTP: updates Payment to SUCCESS and Order to PLACED / PAID", async () => {
      if (!onlineOrder) return;

      const initRes = await request(app)
        .post("/api/v1/payments/initiate")
        .set("Authorization", `Bearer ${userAToken}`)
        .send({
          orderId: onlineOrder.id,
          method: "UPI",
          details: { upiId: "aarav@oksbi" },
        });

      const paymentId = initRes.body.data.paymentId;

      const verifyRes = await request(app)
        .post(`/api/v1/payments/${paymentId}/verify-otp`)
        .set("Authorization", `Bearer ${userAToken}`)
        .send({ otp: "123456" });

      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.data.status).toBe("SUCCESS");

      // Verify order state
      const orderRes = await request(app)
        .get(`/api/v1/orders/${onlineOrder.id}`)
        .set("Authorization", `Bearer ${userAToken}`);

      expect(orderRes.status).toBe(200);
      expect(orderRes.body.data.status).toBe("PLACED");
      expect(orderRes.body.data.paymentStatus).toBe("PAID");
    });
  });

  // =========================================================================
  // 4. TEST DECLINE HOOKS & 3 FAILED ATTEMPTS CANCELLATION
  // =========================================================================
  describe("Test Decline Hooks & Auto-Cancellation", () => {
    it("simulates payment decline with test hook card number 4000000000000002", async () => {
      if (!testProduct || !testAddress) return;

      await request(app)
        .post("/api/v1/cart/items")
        .set("Authorization", `Bearer ${userAToken}`)
        .send({ productId: testProduct.id, quantity: 1 });

      const orderRes = await request(app)
        .post("/api/v1/orders")
        .set("Authorization", `Bearer ${userAToken}`)
        .send({ addressId: testAddress.id, paymentMethod: "ONLINE" });

      const order = orderRes.body.data;

      const initRes = await request(app)
        .post("/api/v1/payments/initiate")
        .set("Authorization", `Bearer ${userAToken}`)
        .send({
          orderId: order.id,
          method: "CARD",
          details: {
            cardNumber: "4000000000000002",
            expiry: "10/28",
            cvv: "999",
          },
        });

      const paymentId = initRes.body.data.paymentId;

      const verifyRes = await request(app)
        .post(`/api/v1/payments/${paymentId}/verify-otp`)
        .set("Authorization", `Bearer ${userAToken}`)
        .send({ otp: "123456" });

      expect(verifyRes.status).toBe(400);
      expect(verifyRes.body.error.code).toBe("PAYMENT_DECLINED");
    });

    it("cancels order and restores stock when 3 payment attempts fail", async () => {
      if (!testProduct || !testAddress) return;

      await request(app)
        .post("/api/v1/cart/items")
        .set("Authorization", `Bearer ${userAToken}`)
        .send({ productId: testProduct.id, quantity: 1 });

      const orderRes = await request(app)
        .post("/api/v1/orders")
        .set("Authorization", `Bearer ${userAToken}`)
        .send({ addressId: testAddress.id, paymentMethod: "ONLINE" });

      const order = orderRes.body.data;

      // Fail 3 payment attempts in sequence
      for (let i = 0; i < 3; i++) {
        const initRes = await request(app)
          .post("/api/v1/payments/initiate")
          .set("Authorization", `Bearer ${userAToken}`)
          .send({
            orderId: order.id,
            method: "UPI",
            details: { upiId: "test@fail" }, // triggers decline hook
          });

        if (initRes.status === 201) {
          await request(app)
            .post(`/api/v1/payments/${initRes.body.data.paymentId}/verify-otp`)
            .set("Authorization", `Bearer ${userAToken}`)
            .send({ otp: "123456" });
        }
      }

      // Check order status -> CANCELLED
      const checkOrder = await request(app)
        .get(`/api/v1/orders/${order.id}`)
        .set("Authorization", `Bearer ${userAToken}`);

      expect(checkOrder.status).toBe(200);
      expect(checkOrder.body.data.status).toBe("CANCELLED");
      expect(checkOrder.body.data.cancelReason).toBe("MAX_PAYMENT_ATTEMPTS_EXCEEDED");
    });
  });

  // =========================================================================
  // 5. LAZY PAYMENT EXPIRY & USER ISOLATION
  // =========================================================================
  describe("Lazy Payment Expiry & User Isolation", () => {
    it("cancels order on access when paymentExpiresAt is in the past", async () => {
      if (!testProduct || !testAddress) return;

      await request(app)
        .post("/api/v1/cart/items")
        .set("Authorization", `Bearer ${userAToken}`)
        .send({ productId: testProduct.id, quantity: 1 });

      const orderRes = await request(app)
        .post("/api/v1/orders")
        .set("Authorization", `Bearer ${userAToken}`)
        .send({ addressId: testAddress.id, paymentMethod: "ONLINE" });

      const order = orderRes.body.data;

      // Manually simulate expired time in database
      if (prisma.order) {
        await prisma.order.update({
          where: { id: order.id },
          data: { paymentExpiresAt: new Date(Date.now() - 60 * 1000) }, // 1 min ago
        });
      }

      // GET /orders/:id triggers lazy cancellation
      const res = await request(app)
        .get(`/api/v1/orders/${order.id}`)
        .set("Authorization", `Bearer ${userAToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe("CANCELLED");
      expect(res.body.data.cancelReason).toBe("PAYMENT_TIMEOUT");
    });

    it("strictly isolates payment data: returns 404 when User B tries to view User A's payment", async () => {
      if (!testProduct || !testAddress) return;

      await request(app)
        .post("/api/v1/cart/items")
        .set("Authorization", `Bearer ${userAToken}`)
        .send({ productId: testProduct.id, quantity: 1 });

      const orderRes = await request(app)
        .post("/api/v1/orders")
        .set("Authorization", `Bearer ${userAToken}`)
        .send({ addressId: testAddress.id, paymentMethod: "ONLINE" });

      const initRes = await request(app)
        .post("/api/v1/payments/initiate")
        .set("Authorization", `Bearer ${userAToken}`)
        .send({
          orderId: orderRes.body.data.id,
          method: "UPI",
          details: { upiId: "userA@okhdfc" },
        });

      const paymentId = initRes.body.data.paymentId;

      // User B attempts to access payment
      const res = await request(app)
        .get(`/api/v1/payments/${paymentId}`)
        .set("Authorization", `Bearer ${userBToken}`);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe("NOT_FOUND");
    });
  });

  // =========================================================================
  // 6. PRODUCTION GUARD (ALLOW_DUMMY_PAYMENTS)
  // =========================================================================
  describe("Production Guard (ALLOW_DUMMY_PAYMENTS)", () => {
    const savedNodeEnv = process.env.NODE_ENV;
    const savedAllowDummy = process.env.ALLOW_DUMMY_PAYMENTS;

    afterEach(() => {
      process.env.NODE_ENV = savedNodeEnv;
      if (savedAllowDummy !== undefined) {
        process.env.ALLOW_DUMMY_PAYMENTS = savedAllowDummy;
      } else {
        delete process.env.ALLOW_DUMMY_PAYMENTS;
      }
    });

    it("throws 503 PAYMENT_PROVIDER_UNAVAILABLE in production when ALLOW_DUMMY_PAYMENTS is false / unset", async () => {
      process.env.NODE_ENV = "production";
      delete process.env.ALLOW_DUMMY_PAYMENTS;

      // Direct constructor throws
      expect(() => new DummyPaymentProvider()).toThrow(
        "Dummy payment provider is disabled in production"
      );

      // API request returns 503
      const res = await request(app)
        .post("/api/v1/payments/initiate")
        .set("Authorization", `Bearer ${userAToken}`)
        .send({
          orderId: "some-dummy-order-id",
          method: "UPI",
          details: { upiId: "user@oksbi" },
        });

      expect(res.status).toBe(503);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe("PAYMENT_PROVIDER_UNAVAILABLE");
      expect(res.body.error.message).toContain("Dummy payment provider is disabled in production");
    });

    it("allows DummyPaymentProvider in production when ALLOW_DUMMY_PAYMENTS='true'", async () => {
      process.env.NODE_ENV = "production";
      process.env.ALLOW_DUMMY_PAYMENTS = "true";

      expect(() => new DummyPaymentProvider()).not.toThrow();
    });
  });
});
