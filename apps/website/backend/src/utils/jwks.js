import crypto from "node:crypto";
import { env } from "../config/env.js";

let jwksCache = null;
let jwksCacheExpiresAt = 0;
let lastForceRefreshAt = 0;
let usingMockJwks = false;
const MIN_FORCE_REFRESH_INTERVAL_MS = 10000;

/**
 * Resets the in-memory JWKS cache (useful in automated tests).
 */
export function clearJwksCache() {
  jwksCache = null;
  jwksCacheExpiresAt = 0;
  lastForceRefreshAt = 0;
  usingMockJwks = false;
}

/**
 * Overrides the cached keys directly (useful in unit/integration tests).
 */
export function setMockJwks(keys) {
  jwksCache = new Map();
  for (const k of keys) {
    try {
      const keyObj = crypto.createPublicKey({ key: k, format: "jwk" });
      jwksCache.set(k.kid, keyObj);
    } catch {
      // Ignore invalid test keys
    }
  }
  jwksCacheExpiresAt = Date.now() + 24 * 60 * 60 * 1000;
  lastForceRefreshAt = 0;
  usingMockJwks = true;
}

/**
 * Fetches JSON Web Key Set from Central Auth and parses into a Map of CryptoKey objects.
 */
export async function fetchJwks(forceRefresh = false) {
  const now = Date.now();
  if (usingMockJwks && jwksCache) {
    return jwksCache;
  }
  if (!forceRefresh && jwksCache && now < jwksCacheExpiresAt) {
    return jwksCache;
  }
  if (forceRefresh && jwksCache && now - lastForceRefreshAt < MIN_FORCE_REFRESH_INTERVAL_MS) {
    return jwksCache;
  }

  const url = `${env.CENTRAL_AUTH_URL}/.well-known/jwks.json`;
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch JWKS from Central Auth: HTTP ${response.status}`);
  }

  const data = await response.json();
  const keys = Array.isArray(data?.keys) ? data.keys : [];

  const map = new Map();
  for (const k of keys) {
    if (k.kty === "OKP" && k.crv === "Ed25519" && k.kid) {
      try {
        const keyObj = crypto.createPublicKey({ key: k, format: "jwk" });
        map.set(k.kid, keyObj);
      } catch (err) {
        // Skip malformed key
      }
    }
  }

  jwksCache = map;
  jwksCacheExpiresAt = now + env.JWKS_CACHE_TTL_MS;
  if (forceRefresh) {
    lastForceRefreshAt = now;
  }
  return jwksCache;
}

/**
 * Resolves an active public key by kid. Refetches once on key miss or when forceRefresh is requested.
 */
export async function getPublicKeyByKid(kid, forceRefresh = false) {
  let cache = await fetchJwks(forceRefresh);
  if (cache.has(kid)) {
    return cache.get(kid);
  }

  if (forceRefresh) {
    return null;
  }

  // Key miss: could be newly rotated key. Refetch once.
  cache = await fetchJwks(true);
  return cache.get(kid) || null;
}
