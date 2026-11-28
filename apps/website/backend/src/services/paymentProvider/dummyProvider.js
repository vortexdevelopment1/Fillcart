import crypto from "node:crypto";
import { PaymentProvider } from "./paymentProvider.interface.js";
import { PAYMENT_CONFIG } from "../../config/paymentConfig.js";
import { detectCardBrand } from "../../utils/luhn.js";
import { env } from "../../config/env.js";
import { ApiError } from "../../utils/ApiError.js";

/**
 * Hash utility for secure OTP storage
 * SECURITY: OTP is NEVER stored in plain text.
 */
function hashOtp(otp) {
  return crypto.createHash("sha256").update(String(otp)).digest("hex");
}

export class DummyPaymentProvider extends PaymentProvider {
  constructor(config = PAYMENT_CONFIG.DUMMY_PROVIDER) {
    super();
    this.config = config;
    this.checkProductionGuard();
  }

  /**
   * Production Guard
   * Prevents dummy provider and static OTP "123456" from functioning in production
   * unless explicitly enabled via ALLOW_DUMMY_PAYMENTS="true".
   */
  checkProductionGuard() {
    const isProd = process.env.NODE_ENV === "production" || env.NODE_ENV === "production";
    const isAllowed = process.env.ALLOW_DUMMY_PAYMENTS === "true" || env.ALLOW_DUMMY_PAYMENTS === true;

    if (isProd && !isAllowed) {
      throw new ApiError(
        503,
        "Dummy payment provider is disabled in production",
        "PAYMENT_PROVIDER_UNAVAILABLE"
      );
    }
  }

  get isNonProd() {
    return process.env.NODE_ENV !== "production" && env.NODE_ENV !== "production";
  }

  /**
   * Generates a random or standard dummy OTP and returns its SHA-256 hash
   */
  generateOtpDetails() {
    this.checkProductionGuard();
    const rawOtp = this.config.OTP || "123456";
    const otpHash = hashOtp(rawOtp);
    const otpExpiresAt = new Date(Date.now() + this.config.OTP_VALIDITY_MINUTES * 60 * 1000);

    return {
      rawOtp,
      otpHash,
      otpExpiresAt,
      devHint: this.isNonProd ? `Demo OTP: ${rawOtp}` : undefined,
    };
  }

  async initiatePayment({ order, method, details }) {
    this.checkProductionGuard();
    const randomSuffix = Math.floor(100000 + Math.random() * 900000);
    const providerRef = `DUMMY-${randomSuffix}`;

    let maskedTarget = "";
    const methodDetails = { method };
    let shouldDeclineOnVerify = false;

    if (method === "UPI") {
      const upiId = details.upiId.trim();
      const [handle, domain] = upiId.split("@");
      const maskedHandle = handle.length <= 2 ? `${handle}*` : `${handle.slice(0, 2)}***${handle.slice(-1)}`;
      maskedTarget = `${maskedHandle}@${domain}`;
      methodDetails.upiId = maskedTarget;

      // Non-prod test decline hook: UPI ending in @fail
      if (upiId.toLowerCase().endsWith(this.config.TEST_DECLINE_UPI_SUFFIX)) {
        shouldDeclineOnVerify = true;
      }
    } else if (method === "CARD") {
      const cleanedCard = String(details.cardNumber).replace(/\D/g, "");
      const brand = detectCardBrand(cleanedCard);
      const last4 = cleanedCard.slice(-4);
      maskedTarget = `${brand} card ending in ${last4}`;
      methodDetails.brand = brand;
      methodDetails.last4 = last4;
      methodDetails.expiry = details.expiry;
      if (details.cardholderName) {
        methodDetails.cardholderName = details.cardholderName.trim();
      }

      // Non-prod test decline hook: Card number 4000000000000002
      if (cleanedCard === this.config.TEST_DECLINE_CARD_NUMBER) {
        shouldDeclineOnVerify = true;
      }
    } else if (method === "NETBANKING") {
      const bank = PAYMENT_CONFIG.METHODS.find((m) => m.id === "NETBANKING")
        ?.options?.find((b) => b.code === details.bankCode);
      const bankName = bank?.name || details.bankCode;
      maskedTarget = `Net Banking (${bankName})`;
      methodDetails.bankCode = details.bankCode;
      methodDetails.bankName = bankName;
    } else if (method === "WALLET") {
      const wallet = PAYMENT_CONFIG.METHODS.find((m) => m.id === "WALLET")
        ?.options?.find((w) => w.code === details.walletCode);
      const walletName = wallet?.name || details.walletCode;
      maskedTarget = `Digital Wallet (${walletName})`;
      methodDetails.walletCode = details.walletCode;
      methodDetails.walletName = walletName;
    }

    const { otpHash, otpExpiresAt, devHint } = this.generateOtpDetails();

    return {
      providerRef,
      status: "OTP_PENDING",
      maskedTarget,
      methodDetails,
      otpHash,
      otpExpiresAt,
      metadata: {
        shouldDeclineOnVerify,
        amount: Number(order.total),
      },
      devHint,
    };
  }

  async verifyOtp({ payment, otp }) {
    this.checkProductionGuard();

    if (!payment.otpHash) {
      return { success: false, reason: "OTP_NOT_FOUND" };
    }

    const submittedHash = hashOtp(otp);
    if (submittedHash !== payment.otpHash) {
      return { success: false, reason: "INVALID_OTP" };
    }

    // Check test decline hook
    const metadata = payment.methodDetails?.metadata || {};
    const isTestDeclineCard = payment.methodDetails?.last4 === "0002" && payment.methodDetails?.brand === "Visa";
    const isTestDeclineUpi = String(payment.methodDetails?.upiId || "").endsWith(this.config.TEST_DECLINE_UPI_SUFFIX);

    if (metadata.shouldDeclineOnVerify || isTestDeclineCard || isTestDeclineUpi) {
      return { success: false, reason: "PAYMENT_DECLINED" };
    }

    return {
      success: true,
      providerRef: payment.providerRef || `DUMMY-TXN-${Date.now()}`,
    };
  }

  async resendOtp({ payment: _payment }) {
    this.checkProductionGuard();
    const { otpHash, otpExpiresAt, devHint } = this.generateOtpDetails();
    return {
      otpHash,
      otpExpiresAt,
      devHint,
    };
  }
}
