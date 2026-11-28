import { PaymentService } from "../services/payment.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const paymentService = new PaymentService();

export const getPaymentMethods = asyncHandler(async (_req, res) => {
  const methods = paymentService.getPaymentMethods();

  res.json({
    success: true,
    data: methods,
  });
});

export const initiatePayment = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { orderId, method, details } = req.validated.body;

  const result = await paymentService.initiatePayment(userId, {
    orderId,
    method,
    details,
  });

  res.status(201).json({
    success: true,
    message: "Payment initiated. Please verify with OTP to complete the transaction.",
    data: result,
  });
});

export const verifyOtp = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { paymentId } = req.validated.params;
  const { otp } = req.validated.body;

  const result = await paymentService.verifyOtp(userId, paymentId, { otp });

  res.json({
    success: true,
    message: "Payment verified successfully. Order confirmed!",
    data: result,
  });
});

export const resendOtp = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { paymentId } = req.validated.params;

  const result = await paymentService.resendOtp(userId, paymentId);

  res.json({
    success: true,
    message: "A new OTP has been sent.",
    data: result,
  });
});

export const getPayment = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { paymentId } = req.validated.params;

  const payment = await paymentService.getPayment(userId, paymentId);

  res.json({
    success: true,
    data: payment,
  });
});

export const cancelPayment = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { paymentId } = req.validated.params;

  const result = await paymentService.cancelPayment(userId, paymentId);

  res.json({
    success: true,
    data: result,
  });
});
