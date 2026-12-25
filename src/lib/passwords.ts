import crypto from "node:crypto";
import type Database from "better-sqlite3";

const RESET_LINK_HOURS = 24;

const sha256 = (value: string) =>
  crypto.createHash("sha256").update(value).digest("hex");

/**
 * SHA-256 of passwords that must never work again. The first one is the old
 * shared default password, which was published in this repository.
 */
const RETIRED_PASSWORD_HASHES = new Set([
  "aeb8c35ba4212f66bbde90374cebe2180abb1c323c9cae22953f22052e053de4",
]);

export function isRetiredPassword(password: string): boolean {
  return RETIRED_PASSWORD_HASHES.has(sha256(password));
}

/** Returns the problem with a new password, or null when it is acceptable. */
export function newPasswordError(password: string | null): string | null {
  if (!password) return "La contraseña es obligatoria";
  if (password.length < 8) return "La contraseña debe tener al menos 8 caracteres";
  if (!/[a-zA-Z]/.test(password)) return "La contraseña debe contener al menos una letra";
  if (!/[0-9]/.test(password)) return "La contraseña debe contener al menos un número";
  if (!/[^a-zA-Z0-9]/.test(password)) {
    return "La contraseña debe contener al menos un carácter especial";
  }
  if (isRetiredPassword(password)) return "Esa contraseña ya no se puede usar. Elige otra.";
  return null;
}

/**
 * Creates a one-time token for `/reset-password?token=...`, replacing any
 * earlier one for that player. Only its hash is stored. Returns null when
 * there is no active player with that email.
 */
export function createResetToken(db: Database.Database, email: string): string | null {
  const player = db
    .prepare("SELECT email FROM players WHERE LOWER(email) = LOWER(?) AND active = 1")
    .get(email) as { email: string } | undefined;
  if (!player) return null;

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + RESET_LINK_HOURS * 3600_000).toISOString();
  db.transaction(() => {
    db.prepare("DELETE FROM password_resets WHERE LOWER(email) = LOWER(?)").run(player.email);
    db.prepare(
      "INSERT INTO password_resets (id, email, token, expires_at) VALUES (?, ?, ?, ?)"
    ).run(crypto.randomUUID(), player.email, sha256(token), expiresAt);
  })();
  return token;
}

/** Uses up a token and saves the new password. Returns false if it is not valid. */
export function redeemResetToken(
  db: Database.Database,
  token: string,
  passwordHash: string
): boolean {
  return db.transaction(() => {
    const row = db
      .prepare("SELECT email FROM password_resets WHERE token = ? AND expires_at > ?")
      .get(sha256(token), new Date().toISOString()) as { email: string } | undefined;
    if (!row) return false;
    const updated = db
      .prepare("UPDATE players SET password_hash = ? WHERE LOWER(email) = LOWER(?) AND active = 1")
      .run(passwordHash, row.email);
    db.prepare("DELETE FROM password_resets WHERE LOWER(email) = LOWER(?)").run(row.email);
    return updated.changes === 1;
  })();
}
