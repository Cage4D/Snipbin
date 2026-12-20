import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const ID_LENGTH = 10; // about 59 bits: enough that links can't be guessed or listed by trying

export const PASTE_ID = /^[0-9A-Za-z]{10}$/;

export function newPasteId(): string {
  return Array.from({ length: ID_LENGTH }, () => BASE62[randomInt(BASE62.length)]).join("");
}

export function newDeleteToken(): string {
  return randomBytes(32).toString("base64url");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function matchesHash(token: string, expectedHash: string): boolean {
  return timingSafeEqual(Buffer.from(sha256(token)), Buffer.from(expectedHash));
}
