import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { connection } from "next/server";
import { DemoPastes, HealthView, PasteView, RulesView, type PasteSummary } from "@snipbin/shared";
import type { ApiRequestError } from "./api";
import { apiFetch } from "./api";
import { apiUrl } from "./api-url";
import { readerAddress } from "./reader-address";

/**
 * `connection()` keeps these out of the build: the API isn't running yet then, and a page built
 * without its data would be served like that until it was next refreshed.
 */
export async function getDemoPastes(): Promise<PasteSummary[]> {
  await connection();
  try {
    const { items } = await apiFetch(`${apiUrl()}/api/demo-pastes`, DemoPastes, { next: { revalidate: 60 } });
    return items;
  } catch {
    return []; // the strip hides itself and the rest of the page still works
  }
}

export async function getRulesetVersion(): Promise<string | null> {
  await connection();
  try {
    return (await apiFetch(`${apiUrl()}/api/health`, HealthView, { next: { revalidate: 300 } })).rulesetVersion;
  } catch {
    return null;
  }
}

export async function getRules(): Promise<RulesView["rules"] | null> {
  await connection();
  try {
    return (await apiFetch(`${apiUrl()}/api/rules`, RulesView, { next: { revalidate: 300 } })).rules;
  } catch {
    return null;
  }
}

export type PasteResult =
  | { state: "found"; paste: PasteView }
  | { state: "missing" | "expired" | "error"; message: string };

/** Cached per request, because the page and its title both need it and each call counts a view. */
export const getPaste = cache(async (id: string): Promise<PasteResult> => {
  const reader = readerAddress((await headers()).get("x-forwarded-for"));
  const internalKey = process.env.INTERNAL_API_KEY;
  try {
    const paste = await apiFetch(`${apiUrl()}/api/pastes/${encodeURIComponent(id)}`, PasteView, {
      cache: "no-store",
      headers: reader && internalKey ? { "x-snipbin-client-ip": reader, "x-snipbin-internal-key": internalKey } : {},
    });
    return { state: "found", paste };
  } catch (error) {
    const { status, message } = error as ApiRequestError;
    const states: Record<number, "missing" | "expired"> = { 404: "missing", 410: "expired" };
    return { state: states[status] ?? "error", message };
  }
});
