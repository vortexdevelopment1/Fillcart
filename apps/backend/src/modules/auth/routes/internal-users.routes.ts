import { Router, type Request, type Response, type NextFunction } from "express";
import crypto from "crypto";
import { z } from "zod";

const createInternalUserSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, "Mobile must be 10 digits starting with 6-9"),
  email: z.string().trim().email("Invalid email format").optional().or(z.literal("")),
  accountType: z.enum(["VENDOR", "RIDER"], {
    message: "Only VENDOR or RIDER roles can be created",
  }),
});

export function createInternalUsersRouter(prisma: any): Router {
  const router = Router();

  router.post("/", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const expectedSecret = process.env.INTERNAL_SERVICE_SECRET?.trim();
      const providedSecret = (req.headers["x-internal-secret"] as string | undefined)?.trim();

      if (!expectedSecret || !providedSecret || providedSecret !== expectedSecret) {
        return res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "Invalid or missing internal service secret" },
        });
      }

      const parsed = createInternalUserSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message || "Invalid request payload",
            details: parsed.error.flatten().fieldErrors,
          },
        });
      }

      const { name, phone, accountType } = parsed.data;
      const email = parsed.data.email?.trim() || null;

      // Check duplicate phone or email
      const existing = await prisma.user.findFirst({
        where: {
          OR: [
            { phone },
            ...(email ? [{ email }] : []),
          ],
        },
        select: { id: true, phone: true, email: true },
      });

      if (existing) {
        const conflictField = existing.phone === phone ? "phone" : "email";
        return res.status(409).json({
          success: false,
          error: {
            code: "DUPLICATE_USER",
            message:
              conflictField === "phone"
                ? "A user with this mobile number already exists."
                : "A user with this email already exists.",
            field: conflictField,
          },
        });
      }

      const user = await prisma.user.create({
        data: {
          id: crypto.randomUUID(),
          name,
          phone,
          email,
          accountType,
          status: "INACTIVE",
          isVerified: false,
        },
        select: {
          id: true,
          name: true,
          phone: true,
          email: true,
          accountType: true,
          status: true,
        },
      });

      return res.status(201).json({
        success: true,
        data: { user },
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
