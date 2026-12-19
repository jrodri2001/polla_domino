/**
 * Read a required environment variable, failing loudly when it is missing.
 *
 * Secrets must never fall back to a hardcoded value: set them in `.env.local`
 * (see `.env.example`) or in the deployment environment.
 */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === "") {
    throw new Error(
      `Missing required environment variable ${name}. ` +
        `Copy .env.example to .env.local and set ${name}.`
    );
  }
  return value;
}
