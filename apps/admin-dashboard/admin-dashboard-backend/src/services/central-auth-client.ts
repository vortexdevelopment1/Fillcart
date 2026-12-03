import { AppError, ConflictError } from "../errors/app-error.js";
import { ERROR_CODES } from "../constants/error-codes.js";

export interface ProvisionCentralUserParams {
  name: string;
  phone: string;
  email?: string | null;
  accountType: "VENDOR" | "RIDER";
}

export async function provisionCentralAuthUser(
  params: ProvisionCentralUserParams
): Promise<{ userId: string }> {
  const baseUrl = (process.env.CENTRAL_AUTH_URL || process.env.CENTRAL_BACKEND_URL)?.trim().replace(/\/+$/, "");
  const secret = process.env.INTERNAL_SERVICE_SECRET?.trim();

  if (!baseUrl || !secret) {
    throw new AppError(
      "Central Auth provisioning is not configured. Please set CENTRAL_AUTH_URL and INTERNAL_SERVICE_SECRET.",
      503,
      ERROR_CODES.INTERNAL_SERVER_ERROR
    );
  }

  const res = await fetch(`${baseUrl}/api/v1/internal/users`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-internal-secret": secret,
    },
    body: JSON.stringify({
      name: params.name,
      phone: params.phone,
      email: params.email || "",
      accountType: params.accountType,
    }),
  });

  const data = (await res.json().catch(() => null)) as {
    success?: boolean;
    data?: { user?: { id: string } };
    error?: { code?: string; message?: string };
  } | null;

  if (!res.ok || !data?.success || !data.data?.user?.id) {
    const msg = data?.error?.message || `Central Auth user creation failed (${res.status})`;
    if (res.status === 409) {
      throw new ConflictError(msg);
    }
    if (res.status === 400) {
      throw new AppError(msg, 400, ERROR_CODES.VALIDATION_ERROR);
    }
    throw new AppError(msg, res.status >= 500 ? 502 : res.status, ERROR_CODES.INTERNAL_SERVER_ERROR);
  }

  return { userId: data.data.user.id };
}
