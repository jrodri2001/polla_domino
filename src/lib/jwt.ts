import { SignJWT, jwtVerify } from "jose";
import { requireEnv } from "@/lib/env";

// Read lazily so `next build` does not need the secret, but every sign/verify
// fails clearly when AUTH_SECRET is unset instead of using a guessable default.
function getSecret(): Uint8Array {
  return new TextEncoder().encode(requireEnv("AUTH_SECRET"));
}

export const SESSION_COOKIE_NAME = "polla_session";

export interface SessionPayload {
  userId: string;
  email: string;
  role: "admin" | "player";
  playerId: string;
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getSecret());
}

export async function verifySession(token: string): Promise<SessionPayload | null> {
  const secret = getSecret(); // outside try: a missing secret must not look like a bad token
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}
