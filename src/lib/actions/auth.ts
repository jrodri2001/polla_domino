"use server";

import { redirect } from "next/navigation";
import { headers, cookies } from "next/headers";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { db } from "@/lib/db";
import { signSession, SESSION_COOKIE_NAME } from "@/lib/jwt";
import { getSession, requireAdmin } from "@/lib/auth";
import {
  createResetToken,
  isRetiredPassword,
  newPasswordError,
  redeemResetToken,
} from "@/lib/passwords";

export type AuthActionState = {
  error?: string;
  message?: string;
  success?: boolean;
  email?: string;
} | null;

export async function signUp(
  _prev: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const name = (formData.get("name") as string)?.trim();
  const email = (formData.get("email") as string)?.trim().toLowerCase();
  const password = formData.get("password") as string;
  const confirmPassword = formData.get("confirm_password") as string;

  if (!name || !email || !password || !confirmPassword) {
    return { error: "Todos los campos son obligatorios" };
  }

  if (password !== confirmPassword) {
    return { error: "Las contraseñas no coinciden" };
  }

  const passwordError = newPasswordError(password);
  if (passwordError) return { error: passwordError };

  // An existing player proves who they are with their password, Google, or a
  // link from an admin. Knowing the email is not enough to claim the account.
  const existing = db
    .prepare("SELECT id FROM players WHERE LOWER(email) = LOWER(?)")
    .get(email);
  if (existing) {
    return {
      error:
        "Ya existe una cuenta con ese email. Inicia sesión o pide a un administrador un enlace para crear tu contraseña.",
    };
  }

  const playerId = crypto.randomUUID();
  db.prepare(`
    INSERT INTO players (id, name, email, active, role, password_hash, created_at)
    VALUES (?, ?, ?, 1, 'player', ?, datetime('now'))
  `).run(playerId, name, email, bcrypt.hashSync(password, 10));

  const token = await signSession({
    userId: playerId,
    email,
    role: "player",
    playerId,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  redirect("/");
}

export async function signIn(
  _prev: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const email = (formData.get("email") as string)?.trim().toLowerCase();
  const password = formData.get("password") as string;

  if (!email || !password) {
    return { error: "Email y contraseña son obligatorios" };
  }

  if (isRetiredPassword(password)) {
    return {
      error:
        "Esa contraseña ya no es válida. Pide a un administrador un enlace para crear la tuya.",
    };
  }

  const player = db
    .prepare("SELECT id, name, email, role, active, password_hash FROM players WHERE LOWER(email) = LOWER(?)")
    .get(email) as
    | {
        id: string;
        name: string;
        email: string;
        role: "admin" | "player";
        active: number;
        password_hash: string | null;
      }
    | undefined;

  if (!player || !player.active) {
    return { error: "Email o contraseña incorrectos" };
  }

  // Players without a password (created through Google) cannot use this form.
  const valid =
    !!player.password_hash && bcrypt.compareSync(password, player.password_hash);

  if (!valid) {
    return { error: "Email o contraseña incorrectos" };
  }

  const token = await signSession({
    userId: player.id,
    email: player.email,
    role: player.role,
    playerId: player.id,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  redirect("/");
}

export async function signInWithGoogle() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    redirect("/login?error=google_not_configured");
  }

  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "localhost:3000";
  const proto = h.get("x-forwarded-proto") || (host.includes("localhost") ? "http" : "https");
  const origin = `${proto}://${host}`;
  const redirectUri = `${origin}/auth/callback`;

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("access_type", "online");
  url.searchParams.set("prompt", "select_account");

  redirect(url.toString());
}

/** Admin only: a one-time link the admin sends to the player themselves. */
export async function createPasswordLink(
  playerId: string
): Promise<{ path?: string; error?: string }> {
  await requireAdmin();
  const player = db.prepare("SELECT email FROM players WHERE id = ?").get(playerId) as
    | { email: string }
    | undefined;
  const token = player && createResetToken(db, player.email);
  if (!token) return { error: "Usuario no encontrado o inactivo" };
  return { path: `/reset-password?token=${token}` };
}

export async function resetPassword(
  _prev: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const password = formData.get("password") as string;
  const token = formData.get("token") as string | null;

  const passwordError = newPasswordError(password);
  if (passwordError) return { error: passwordError };

  if (token) {
    if (!redeemResetToken(db, token, bcrypt.hashSync(password, 10))) {
      return { error: "El enlace ya se usó o venció. Pide otro a un administrador." };
    }
    redirect("/login?password=updated");
  }

  const session = await getSession();
  if (!session) {
    return { error: "Inicia sesión o pide a un administrador un enlace para crear tu contraseña." };
  }
  db.prepare("UPDATE players SET password_hash = ? WHERE id = ?").run(
    bcrypt.hashSync(password, 10),
    session.playerId
  );

  redirect("/");
}

export async function signOut() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  redirect("/login");
}