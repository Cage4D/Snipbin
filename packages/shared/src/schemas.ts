import { z } from "zod";
import { MAX_TITLE_LENGTH } from "./constants.js";

// Postgres cannot store NUL, and other control characters have no place in a one-line field.
const singleLine = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((value) => !/\p{Cc}/u.test(value), "Must not contain control characters");

/** Shown on the public receipt, so free text here would be a way past the secret check. */
const CLIENT_VERSION = /^(?:web|snipbin-cli \d{1,4}\.\d{1,4}\.\d{1,4})$/;

export const ExpiresIn = z.enum(["1h", "1d", "7d"]);
export type ExpiresIn = z.infer<typeof ExpiresIn>;

export const PasteSource = z.enum(["WEB", "CLI"]);
export type PasteSource = z.infer<typeof PasteSource>;

export const RedactionSummary = z.object({
  ruleId: singleLine(40),
  label: singleLine(60),
  count: z.number().int().min(1).max(100_000),
});
export type RedactionSummary = z.infer<typeof RedactionSummary>;

export const CreatePasteInput = z.object({
  content: z.string(), // size and emptiness are checked separately, each with its own error code
  title: singleLine(MAX_TITLE_LENGTH).optional(),
  source: PasteSource,
  clientVersion: z.string().regex(CLIENT_VERSION).optional(),
  expiresIn: ExpiresIn.default("1d"),
  redactions: z.array(RedactionSummary).max(50).default([]),
});
/** What a client sends: fields with defaults may be left out. */
export type CreatePasteInput = z.input<typeof CreatePasteInput>;
export type ValidPasteInput = z.output<typeof CreatePasteInput>;

export const Receipt = z.object({
  receivedBytes: z.number().int(),
  sha256: z.string().length(64),
  serverScanFindings: z.literal(0),
  rulesetVersion: z.string(),
  redactedOn: z.enum(["your browser", "your terminal"]),
  clientVersion: z.string().nullable(),
  reportedRedactions: z.array(RedactionSummary),
});
export type Receipt = z.infer<typeof Receipt>;

export const PasteView = z.object({
  id: z.string(),
  title: z.string().nullable(),
  content: z.string(),
  source: PasteSource,
  byteSize: z.number(),
  lineCount: z.number(),
  views: z.number(),
  isDemo: z.boolean(),
  createdAt: z.iso.datetime(),
  expiresAt: z.iso.datetime().nullable(),
  receipt: Receipt,
});
export type PasteView = z.infer<typeof PasteView>;

export const PasteSummary = PasteView.pick({
  id: true,
  title: true,
  lineCount: true,
  createdAt: true,
  isDemo: true,
}).extend({ removedCount: z.number() });
export type PasteSummary = z.infer<typeof PasteSummary>;

export const DemoPastes = z.object({ items: z.array(PasteSummary) });

export const CreatePasteResult = z.object({
  id: z.string(),
  url: z.url(),
  rawUrl: z.url(),
  deleteToken: z.string(),
  expiresAt: z.iso.datetime(),
  receipt: Receipt,
});
export type CreatePasteResult = z.infer<typeof CreatePasteResult>;

export const RuleInfo = z.object({ id: z.string(), label: z.string(), description: z.string() });
export const RulesView = z.object({ rulesetVersion: z.string(), rules: z.array(RuleInfo) });
export type RulesView = z.infer<typeof RulesView>;

export const HealthView = z.object({ status: z.string(), db: z.string(), rulesetVersion: z.string() });

export const ApiError = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.record(z.string(), z.unknown()).optional(),
  }),
});
export type ApiError = z.infer<typeof ApiError>;
