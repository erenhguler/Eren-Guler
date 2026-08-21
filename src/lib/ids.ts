import { randomBytes } from "node:crypto";

const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz";

/** Short, URL-safe, collision-resistant id with a type prefix for readability. */
export function id(prefix: string, len = 16): string {
  const bytes = randomBytes(len);
  let out = "";
  for (let i = 0; i < len; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return `${prefix}_${out}`;
}

/** High-entropy opaque token (session ids, share links). */
export function token(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}
