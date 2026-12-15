import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { parseApplicationContext, type ApplicationContext } from "../applicationContext";

export const RECOVERY_COOKIE = "singpass_recovery";
// Read only: the existing OAuth binding remains owned by browserBinding.ts.
export const RECOVERY_BROWSER_COOKIE = "singpass_auth_state";
export const RECOVERY_SECONDS = 600;
export function recoveryCookieOptions() {
  return { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const,
    path: "/api/auth/singpass", maxAge: RECOVERY_SECONDS };
}

function signingKey(): Buffer {
  // Reuse the draft secret with a domain-separated derived key, never the AES key directly.
  const raw = process.env.MYINFO_DRAFT_KEY;
  if (!raw || !/^[a-f0-9]{64}$/i.test(raw)) throw new Error("Singpass recovery is not configured");
  return createHmac("sha256", Buffer.from(raw, "hex")).update("singpass-prefill-recovery:v1").digest();
}
const bindingHash = (binding: string) => createHash("sha256").update(binding).digest("hex");
const validBinding = (binding: string | undefined): binding is string => !!binding && /^[A-Za-z0-9_-]{43}$/.test(binding);

export function createRecoveryToken(context: ApplicationContext, browserBinding: string, now = Date.now()): string {
  if (!validBinding(browserBinding)) throw new Error("Missing Singpass browser binding");
  const payload = Buffer.from(JSON.stringify({ v: 1, iat: now, exp: now + RECOVERY_SECONDS * 1000,
    binding: bindingHash(browserBinding), context: parseApplicationContext(context) })).toString("base64url");
  return `${payload}.${createHmac("sha256", signingKey()).update(payload).digest("base64url")}`;
}

/** Never consult a session or query-string state to recover application context. */
export function readRecoveryToken(token: string | undefined, browserBinding: string | undefined, now = Date.now()): ApplicationContext {
  try {
    if (!token || token.length > 2048 || !validBinding(browserBinding)) return {};
    const match = /^([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]{43})$/.exec(token);
    if (!match) return {};
    const expected = createHmac("sha256", signingKey()).update(match[1]).digest("base64url");
    if (!timingSafeEqual(Buffer.from(expected), Buffer.from(match[2]))) return {};
    const data = JSON.parse(Buffer.from(match[1], "base64url").toString("utf8"));
    if (data?.v !== 1 || !Number.isSafeInteger(data.iat) || !Number.isSafeInteger(data.exp)
      || data.iat > now || data.exp <= now || data.exp - data.iat !== RECOVERY_SECONDS * 1000
      || data.binding !== bindingHash(browserBinding) || !data.context || typeof data.context !== "object"
      || Array.isArray(data.context)) return {};
    return parseApplicationContext(data.context);
  } catch {
    return {};
  }
}
