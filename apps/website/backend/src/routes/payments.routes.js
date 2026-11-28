import { Router } from "express";
import {
  getPaymentMethods,
  initiatePayment,
  verifyOtp,
  resendOtp,
  getPayment,
  cancelPayment,
} from "../controllers/payment.controller.js";
import { requireAuth } from "../middlewares/requireAuth.js";
import { validate } from "../middlewares/validate.js";
import { rateLimit } from "../middlewares/rateLimit.js";
import {
  initiatePaymentSchema,
  verifyOtpSchema,
  paymentIdParamSchema,
} from "../validators/payment.validator.js";

export const paymentRouter = Router();

// Apply requireAuth to all payment operations (strictly user-isolated)
paymentRouter.use(requireAuth);

// 1. Available Payment Methods
paymentRouter.get("/methods", getPaymentMethods);

// 2. Initiate Payment Session (Rate limited)
paymentRouter.post(
  "/initiate",
  rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 15,
    message: "Too many payment initiation attempts. Please wait a few minutes before trying again.",
  }),
  validate(initiatePaymentSchema),
  initiatePayment
);

// 3. Verify OTP & Finalize Order (Rate limited to deter brute force)
paymentRouter.post(
  "/:paymentId/verify-otp",
  rateLimit({
    windowMs: 5 * 60 * 1000,
    max: 10,
    message: "Too many OTP verification attempts. Please wait.",
  }),
  validate(verifyOtpSchema),
  verifyOtp
);

// 4. Resend OTP
paymentRouter.post("/:paymentId/resend-otp", validate(paymentIdParamSchema), resendOtp);

// 5. Query Payment Status & Summary
paymentRouter.get("/:paymentId", validate(paymentIdParamSchema), getPayment);

// 6. Cancel Pending Payment Session
paymentRouter.post("/:paymentId/cancel", validate(paymentIdParamSchema), cancelPayment);
