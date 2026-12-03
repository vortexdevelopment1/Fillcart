import { z } from "zod";

export const verifySettingsAccessSchema = z.object({
  password: z.string().min(1, "Password is required"),
});

export const getStaffQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
  status: z.enum(["ACTIVE", "SUSPENDED", "DEACTIVATED"]).optional(),
  profile: z.string().optional(),
  search: z.string().optional(),
});

export const inviteStaffSchema = z.object({
  email: z.string().email("Invalid email address"),
  fullName: z.string().min(1, "Full name is required").max(100),
  roleId: z.string().min(1, "Role ID is required"),
  profileId: z.string().optional(),
  password: z.string().min(6, "Password must be at least 6 characters").optional(),
});

export const updateStaffStatusSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED", "DEACTIVATED"]),
  reason: z.string().max(255).optional(),
});

export const globalSearchQuerySchema = z.object({
  q: z.string().min(1, "Search query is required").max(100),
  limit: z.coerce.number().int().positive().max(50).default(5),
});

export const KNOWN_OPS_POLICY_KEYS = [
  "surge_pricing",
  "rain_mode",
  "dispatch_radius",
  "auto_cancel_timeout",
  "payout_schedule",
  "emergency_killswitch",
] as const;

export type KnownOpsPolicyKey = (typeof KNOWN_OPS_POLICY_KEYS)[number];

export const opsPolicyValueSchemas = {
  surge_pricing: z.object({
    baseMultiplier: z.number().min(1).max(5),
    maxMultiplier: z.number().min(1).max(10),
    triggerThresholdOrders: z.number().int().positive().optional(),
  }),
  rain_mode: z.object({
    enabled: z.boolean(),
    surgeFeePaisa: z.number().int().nonnegative().optional(),
    extraDeliveryMins: z.number().int().nonnegative().optional(),
  }),
  dispatch_radius: z.object({
    defaultRadiusKm: z.number().positive().max(50),
    maxRadiusKm: z.number().positive().max(100),
    extendedRadiusEnabled: z.boolean().optional(),
  }),
  auto_cancel_timeout: z.object({
    timeoutMinutes: z.number().int().min(1).max(120),
    notifyCustomerBeforeMins: z.number().int().nonnegative().optional(),
  }),
  payout_schedule: z.object({
    frequency: z.enum(["DAILY", "WEEKLY", "BIWEEKLY"]),
    cutoffHour: z.number().int().min(0).max(23),
  }),
  emergency_killswitch: z.object({
    suspendAllOrdering: z.boolean(),
    reason: z.string().max(255).optional(),
  }),
} as const;

export function validateOpsPolicyConfig(key: string, config: unknown): Record<string, unknown> {
  const schema = (opsPolicyValueSchemas as Record<string, z.ZodTypeAny>)[key];
  if (!schema) {
    throw new Error(
      `Unknown policy key '${key}'. Allowed policy keys are: ${KNOWN_OPS_POLICY_KEYS.join(", ")}`
    );
  }
  return schema.parse(config) as Record<string, unknown>;
}

export const updateOpsPolicySchema = z.object({
  config: z.record(z.string(), z.unknown()),
  policyName: z.string().min(1).optional(),
  effectiveTo: z.string().datetime().optional().nullable(),
});

export const getSupportTicketsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED", "ALL"]).optional().default("ALL"),
  category: z.string().optional(),
});

export const createSupportTicketSchema = z.object({
  subject: z.string().min(3, "Subject must be at least 3 characters").max(150),
  category: z.enum([
    "BUG_REPORT",
    "PAYMENT_GATEWAY",
    "DISPATCH_SYSTEM",
    "DATABASE_SYNC",
    "ACCESS_PERMISSION",
    "FEATURE_REQUEST",
    "OTHER",
  ]),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("MEDIUM"),
  description: z.string().min(10, "Description must be at least 10 characters").max(2000),
});

// ==========================================
// B.1 DASHBOARD SCHEMAS
// ==========================================
export const dashboardSummaryQuerySchema = z.object({
  period: z.enum(["today", "7d", "30d", "all"]).optional().default("30d"),
});

// ==========================================
// B.2 VERIFICATION / KYC SCHEMAS
// ==========================================
export const getApplicantsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  type: z.enum(["VENDOR", "RIDER", "ALL"]).optional().default("ALL"),
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "REUPLOAD_REQUESTED", "ALL"]).optional().default("ALL"),
  search: z.string().optional(),
});

export const reviewDocumentSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED", "REUPLOAD_REQUESTED"]),
  reason: z.string().optional(),
  remarks: z.string().optional(),
});

export const requestReuploadSchema = z.object({
  reason: z.string().min(3, "Reason must be at least 3 characters"),
  remarks: z.string().optional(),
});

export const approveAllDocumentsSchema = z.object({
  notes: z.string().optional(),
});

export const applicantDecisionSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  notes: z.string().optional(),
  reason: z.string().optional(),
  remarks: z.string().optional(),
});

// ==========================================
// B.3 VENDOR MANAGEMENT SCHEMAS
// ==========================================
export const getVendorsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().optional(),
  status: z.enum(["ACTIVE", "SUSPENDED", "INACTIVE", "PENDING_ONBOARDING", "ALL"]).optional().default("ALL"),
  category: z.string().optional(),
});

export const updateVendorStatusSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED", "INACTIVE", "PENDING_ONBOARDING"]),
  reason: z.string().max(255).optional(),
  remarks: z.string().max(500).optional(),
});

export const updateVendorCommissionSchema = z.object({
  commissionPct: z.number().min(0).max(100),
  reason: z.string().max(255).optional(),
});

export const createVendorSchema = z.object({
  userId: z.string().uuid("Invalid user ID format").optional(),
  businessName: z.string().min(1, "Business name is required").max(100),
  ownerName: z.string().min(1, "Owner name is required").max(100),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Mobile must be 10 digits starting with 6-9"),
  email: z.string().trim().email("Invalid email format").optional().or(z.literal("")),
  businessCategory: z.string().min(1, "Business category is required").max(50),
  city: z.string().min(1, "City is required").max(50),
  shopAddress: z.string().min(1, "Shop address is required").max(255),
  gstin: z
    .string()
    .trim()
    .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, "Invalid GSTIN format")
    .optional()
    .or(z.literal("")),
  licenceNumber: z.string().max(50).optional(),
  commissionPct: z.number().min(0, "Commission must be 0-100").max(100, "Commission must be 0-100").optional().default(8),
});

export const updateVendorSchema = z.object({
  businessName: z.string().min(1).max(100).optional(),
  ownerName: z.string().min(1).max(100).optional(),
  businessCategory: z.string().min(1).max(50).optional(),
  city: z.string().min(1).max(50).optional(),
  shopAddress: z.string().min(1).max(255).optional(),
  gstin: z.string().max(20).optional().nullable(),
  licenceNumber: z.string().max(50).optional().nullable(),
  commissionPct: z.number().min(0).max(100).optional(),
});

export const updateVendorProductListingStatusSchema = z.object({
  isActive: z.boolean(),
  reason: z.string().max(255).optional(),
});

export const getVendorProductsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "ALL"]).optional().default("ALL"),
});

export const getVendorOrdersQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.string().optional(),
});

export const getVendorPayoutsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.string().optional(),
});

export const getEntityActivityQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

// ==========================================
// B.4 RIDER MANAGEMENT SCHEMAS
// ==========================================
export const getRidersQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().optional(),
  status: z.enum(["ACTIVE", "SUSPENDED", "INACTIVE", "PENDING_ONBOARDING", "ALL"]).optional().default("ALL"),
  availability: z.enum(["ONLINE", "OFFLINE", "ON_DELIVERY", "ALL"]).optional().default("ALL"),
});

export const updateRiderStatusSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED", "INACTIVE", "PENDING_ONBOARDING"]),
  reason: z.string().max(255).optional(),
  remarks: z.string().max(500).optional(),
});

export const updateRiderAvailabilitySchema = z.object({
  availability: z.enum(["ONLINE", "OFFLINE", "ON_DELIVERY"]),
  reason: z.string().max(255).optional(),
});

export const createRiderSchema = z.object({
  userId: z.string().uuid("Invalid user ID format").optional(),
  fullName: z.string().min(1, "Full name is required").max(100),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Mobile must be 10 digits starting with 6-9"),
  email: z.string().trim().email("Invalid email format").optional().or(z.literal("")),
  city: z.string().min(1, "City is required").max(50),
  address: z.string().min(1, "Address is required").max(255),
  emergencyContactName: z.string().min(1, "Emergency contact name is required").max(100),
  emergencyContactRelation: z.string().min(1, "Emergency contact relation is required").max(50),
  emergencyContactPhone: z.string().trim().regex(/^[6-9]\d{9}$/, "Emergency contact phone must be 10 digits starting with 6-9"),
  vehicleType: z.enum(["MOTORCYCLE", "SCOOTER", "ELECTRIC_VEHICLE", "BICYCLE", "ON_FOOT"]),
  vehicleModel: z.string().max(50).optional(),
  registrationNumber: z.string().max(30).optional(),
});

export const updateRiderSchema = z.object({
  fullName: z.string().min(1).max(100).optional(),
  city: z.string().min(1).max(50).optional(),
  address: z.string().min(1).max(255).optional(),
  emergencyContactName: z.string().min(1).max(100).optional(),
  emergencyContactRelation: z.string().min(1).max(50).optional(),
  emergencyContactPhone: z.string().min(10).max(15).optional(),
  vehicleType: z.enum(["MOTORCYCLE", "SCOOTER", "ELECTRIC_VEHICLE", "BICYCLE", "ON_FOOT"]).optional(),
  vehicleModel: z.string().max(50).optional().nullable(),
  registrationNumber: z.string().max(30).optional().nullable(),
});

export const getRiderDeliveriesQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.string().optional(),
});

export const getRiderPayoutsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.string().optional(),
});

// ==========================================
// B.5 ORDER & DISPATCH SCHEMAS
// ==========================================
export const getOrdersQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().optional(),
  status: z.enum(["PLACED", "ACCEPTED", "PREPARING", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED", "ALL"]).optional(),
  paymentMethod: z.string().optional(),
});

export const cancelOrderSchema = z.object({
  reason: z.string().min(1, "Cancellation reason is required").max(255),
  remarks: z.string().max(500).optional(),
  triggerRefund: z.boolean().default(true),
});

export const assignRiderSchema = z.object({
  riderId: z.string().min(1, "Rider ID is required"),
  notes: z.string().max(255).optional(),
});

// ==========================================
// B.7 FINANCE HUB SCHEMAS
// ==========================================
export const createCommissionRuleSchema = z.object({
  category: z.string().min(1, "Category is required"),
  percentage: z.number().min(0).max(100),
  flatFee: z.number().min(0).default(0),
});

export const createCouponSchema = z.object({
  code: z.string().min(3).max(30).toUpperCase(),
  discountType: z.enum(["PERCENTAGE", "FLAT"]),
  discountValue: z.number().positive(),
  minOrderAmount: z.number().min(0).optional().default(0),
  maxDiscount: z.number().positive().optional(),
  expiresAt: z.string().optional(),
});

// ==========================================
// B.8 REPORTS SCHEMAS
// ==========================================
export const getReportsQuerySchema = z.object({
  period: z.enum(["today", "7d", "30d", "90d", "1y"]).optional().default("30d"),
});

export type VerifySettingsAccessRequest = z.infer<typeof verifySettingsAccessSchema>;
export type GetStaffQuery = z.infer<typeof getStaffQuerySchema>;
export type InviteStaffRequest = z.infer<typeof inviteStaffSchema>;
export type UpdateStaffStatusRequest = z.infer<typeof updateStaffStatusSchema>;
export type GlobalSearchQuery = z.infer<typeof globalSearchQuerySchema>;
export type UpdateOpsPolicyRequest = z.infer<typeof updateOpsPolicySchema>;
export type GetSupportTicketsQuery = z.infer<typeof getSupportTicketsQuerySchema>;
export type CreateSupportTicketRequest = z.infer<typeof createSupportTicketSchema>;
export type DashboardSummaryQuery = z.infer<typeof dashboardSummaryQuerySchema>;
export type GetApplicantsQuery = z.infer<typeof getApplicantsQuerySchema>;
export type ReviewDocumentRequest = z.infer<typeof reviewDocumentSchema>;
export type RequestReuploadRequest = z.infer<typeof requestReuploadSchema>;
export type ApproveAllDocumentsRequest = z.infer<typeof approveAllDocumentsSchema>;
export type ApplicantDecisionRequest = z.infer<typeof applicantDecisionSchema>;
export type GetVendorsQuery = z.infer<typeof getVendorsQuerySchema>;
export type UpdateVendorStatusRequest = z.infer<typeof updateVendorStatusSchema>;
export type UpdateVendorCommissionRequest = z.infer<typeof updateVendorCommissionSchema>;
export type GetRidersQuery = z.infer<typeof getRidersQuerySchema>;
export type UpdateRiderStatusRequest = z.infer<typeof updateRiderStatusSchema>;
export type UpdateRiderAvailabilityRequest = z.infer<typeof updateRiderAvailabilitySchema>;
export type GetOrdersQuery = z.infer<typeof getOrdersQuerySchema>;
export type CancelOrderRequest = z.infer<typeof cancelOrderSchema>;
export type AssignRiderRequest = z.infer<typeof assignRiderSchema>;
export type CreateCommissionRuleRequest = z.infer<typeof createCommissionRuleSchema>;
export type CreateCouponRequest = z.infer<typeof createCouponSchema>;
export type GetReportsQuery = z.infer<typeof getReportsQuerySchema>;
export type CreateVendorRequest = z.infer<typeof createVendorSchema>;
export type UpdateVendorRequest = z.infer<typeof updateVendorSchema>;
export type UpdateVendorProductListingStatusRequest = z.infer<typeof updateVendorProductListingStatusSchema>;
export type GetVendorProductsQuery = z.infer<typeof getVendorProductsQuerySchema>;
export type GetVendorOrdersQuery = z.infer<typeof getVendorOrdersQuerySchema>;
export type GetVendorPayoutsQuery = z.infer<typeof getVendorPayoutsQuerySchema>;
export type CreateRiderRequest = z.infer<typeof createRiderSchema>;
export type UpdateRiderRequest = z.infer<typeof updateRiderSchema>;
export type GetRiderDeliveriesQuery = z.infer<typeof getRiderDeliveriesQuerySchema>;
export type GetRiderPayoutsQuery = z.infer<typeof getRiderPayoutsQuerySchema>;
export type GetEntityActivityQuery = z.infer<typeof getEntityActivityQuerySchema>;
