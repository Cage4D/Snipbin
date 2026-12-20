/** Largest log Snipbin stores, in UTF-8 bytes. */
export const MAX_CONTENT_BYTES = 1_000_000;

/**
 * Largest HTTP body the API reads. It is well above MAX_CONTENT_BYTES because JSON writes every
 * escape character as `\u001b`, so a coloured log grows a lot in transit.
 */
export const MAX_BODY_BYTES = 4_000_000;

export const MAX_TITLE_LENGTH = 120;

export const EXPIRY_MS = {
  "1h": 60 * 60 * 1000,
  "1d": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
} as const;

export const ONE_LINER = "npm test 2>&1 | npx snipbin";
