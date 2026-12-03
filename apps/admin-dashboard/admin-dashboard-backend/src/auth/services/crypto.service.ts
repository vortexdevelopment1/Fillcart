import crypto from "node:crypto";
import { UnauthorizedError, ForbiddenError, InternalServerError } from "../../errors/app-error.js";
import { ERROR_CODES } from "../../constants/error-codes.js";
import type { AdminAppConfig } from "../../config/env.js";

export class CryptoService {
  private activeKid: string;
  private activePrivateKey: crypto.KeyObject;
  private activePublicKey: crypto.KeyObject;
  private retiredKeys: Map<string, { key: crypto.KeyObject; pem: string }>;
  private revokedKids: Set<string>;
  private issuer: string;

  constructor(config: AdminAppConfig) {
    this.issuer = config.JWT_ISSUER_URL;
    this.activeKid = config.JWT_ACTIVE_KID;
    this.revokedKids = new Set(config.JWT_REVOKED_KIDS);
    this.retiredKeys = new Map();

    const toPem = (raw: string, type: "PRIVATE" | "PUBLIC"): string => {
      const cleaned = raw.trim().replace(/^["']|["']$/g, "").replace(/\\n/g, "\n").trim();
      const body = cleaned
        .replace(/-----BEGIN [^-]+-----/g, "")
        .replace(/-----END [^-]+-----/g, "")
        .replace(/\s+/g, "");
      if (!body) {
        throw new InternalServerError(`JWT ${type} key is empty or invalid`);
      }
      const lines = body.match(/.{1,64}/g) ?? [];
      const header = `-----BEGIN ${type} KEY-----`;
      const footer = `-----END ${type} KEY-----`;
      return `${header}\n${lines.join("\n")}\n${footer}`;
    };

    if (config.JWT_ACTIVE_PRIVATE_KEY_PEM && config.JWT_ACTIVE_PUBLIC_KEY_PEM) {
      try {
        this.activePrivateKey = crypto.createPrivateKey(toPem(config.JWT_ACTIVE_PRIVATE_KEY_PEM, "PRIVATE"));
        this.activePublicKey = crypto.createPublicKey(toPem(config.JWT_ACTIVE_PUBLIC_KEY_PEM, "PUBLIC"));
      } catch (err) {
        throw new InternalServerError(`Failed to parse JWT keys: ${(err as Error).message}`);
      }
    } else if (config.JWT_ACTIVE_PUBLIC_KEY_PEM) {
      try {
        this.activePublicKey = crypto.createPublicKey(toPem(config.JWT_ACTIVE_PUBLIC_KEY_PEM, "PUBLIC"));
        const { privateKey } = crypto.generateKeyPairSync("ed25519");
        this.activePrivateKey = privateKey;
      } catch (err) {
        throw new InternalServerError(`Failed to parse JWT public key: ${(err as Error).message}`);
      }
    } else {
      // Auto-generate ephemeral Ed25519 keypair for local dev if keys not supplied
      const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519");
      this.activePrivateKey = privateKey;
      this.activePublicKey = publicKey;
    }
  }

  public getActiveKid(): string {
    return this.activeKid;
  }

  public signJwt(payload: Record<string, unknown>, kid?: string): string {
    const signingKid = kid || this.activeKid;
    if (this.revokedKids.has(signingKid)) {
      throw new ForbiddenError("Cannot sign with a revoked key ID", ERROR_CODES.REVOKED_KEY);
    }

    const header = {
      alg: "EdDSA",
      typ: "JWT",
      kid: signingKid,
    };

    const encodedHeader = Buffer.from(JSON.stringify(header)).toString("base64url");
    const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const signingInput = Buffer.from(`${encodedHeader}.${encodedPayload}`);

    const signature = crypto.sign(null, signingInput, this.activePrivateKey);
    const encodedSignature = signature.toString("base64url");

    return `${encodedHeader}.${encodedPayload}.${encodedSignature}`;
  }

  public verifyJwt<T = Record<string, unknown>>(
    compactJwt: string,
    options?: { expectedAudience?: string | string[] }
  ): T {
    if (!compactJwt || typeof compactJwt !== "string") {
      throw new UnauthorizedError("JWT string must be provided", ERROR_CODES.INVALID_TOKEN);
    }

    const parts = compactJwt.split(".");
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
      throw new UnauthorizedError("Malformed JWT structure", ERROR_CODES.INVALID_TOKEN);
    }

    const [headerB64, payloadB64, signatureB64] = parts;
    let header: { alg?: string; typ?: string; kid?: string };
    let payload: Record<string, unknown>;

    try {
      header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8"));
      payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
    } catch {
      throw new UnauthorizedError("Malformed JWT header or payload encoding", ERROR_CODES.INVALID_TOKEN);
    }

    if (header.alg !== "EdDSA") {
      throw new UnauthorizedError(`Unsupported JWT algorithm '${header.alg}'`, ERROR_CODES.INVALID_TOKEN);
    }

    if (header.kid && this.revokedKids.has(header.kid)) {
      throw new UnauthorizedError(`Token key '${header.kid}' is revoked`, ERROR_CODES.REVOKED_KEY);
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof payload.exp === "number" && payload.exp < nowSec) {
      throw new UnauthorizedError("Token has expired", ERROR_CODES.TOKEN_EXPIRED);
    }
    if (typeof payload.nbf === "number" && payload.nbf > nowSec) {
      throw new UnauthorizedError("Token not yet active", ERROR_CODES.INVALID_TOKEN);
    }

    if (this.activePublicKey) {
      const data = Buffer.from(`${headerB64}.${payloadB64}`, "utf8");
      const signature = Buffer.from(signatureB64, "base64url");
      const isValid = crypto.verify(null, data, this.activePublicKey, signature);
      if (!isValid) {
        throw new UnauthorizedError("Invalid token signature", ERROR_CODES.INVALID_TOKEN);
      }
    }

    return payload as T;
  }

  public hashOpaqueToken(token: string): string {
    return crypto.createHash("sha256").update(token).digest("hex");
  }

  public generateRandomBytesHex(length = 32): string {
    return crypto.randomBytes(length).toString("hex");
  }
}
