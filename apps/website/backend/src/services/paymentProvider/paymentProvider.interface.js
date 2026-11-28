/**
 * Payment Provider Interface Specification
 *
 * All payment providers (Dummy, Razorpay, Cashfree, Stripe) must adhere to this interface contract.
 * The application's PaymentService interacts strictly with this interface, ensuring that transitioning
 * from DUMMY to a live production gateway requires only swapping the provider instance.
 *
 * @interface PaymentProvider
 *
 * @method initiatePayment
 * @param {Object} params
 * @param {Object} params.order - Order object { id, orderNumber, total, currency, userId, ... }
 * @param {string} params.method - "UPI" | "CARD" | "NETBANKING" | "WALLET"
 * @param {Object} params.details - Method-specific payload (sanitized, CVV already discarded)
 * @param {string} params.userId - Authenticated user identifier
 * @returns {Promise<{
 *   providerRef: string,
 *   status: string,
 *   maskedTarget: string,
 *   methodDetails: Object,
 *   otpHash?: string,
 *   otpExpiresAt?: Date,
 *   metadata?: Object,
 *   devHint?: string
 * }>}
 *
 * @method verifyOtp
 * @param {Object} params
 * @param {Object} params.payment - The Payment database record
 * @param {string} params.otp - User submitted OTP string
 * @returns {Promise<{
 *   success: boolean,
 *   reason?: string,
 *   providerRef?: string
 * }>}
 *
 * @method resendOtp
 * @param {Object} params
 * @param {Object} params.payment - The Payment database record
 * @returns {Promise<{
 *   otpHash: string,
 *   otpExpiresAt: Date,
 *   devHint?: string
 * }>}
 */

export class PaymentProvider {
  async initiatePayment(_params) {
    throw new Error("Method initiatePayment must be implemented by concrete PaymentProvider");
  }

  async verifyOtp(_params) {
    throw new Error("Method verifyOtp must be implemented by concrete PaymentProvider");
  }

  async resendOtp(_params) {
    throw new Error("Method resendOtp must be implemented by concrete PaymentProvider");
  }
}
