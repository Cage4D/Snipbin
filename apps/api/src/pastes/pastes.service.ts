import { Injectable } from "@nestjs/common";
import { RULESET_VERSION, scan, splitMarkers, stripAnsi, summarize } from "@snipbin/redact";
import {
  byteLength,
  CreatePasteInput,
  EXPIRY_MS,
  findLogProblem,
  MAX_CONTENT_BYTES,
  tooLargeProblem,
  type CreatePasteResult,
  type PasteSummary,
  type PasteView,
  type RedactionSummary,
  type ValidPasteInput,
} from "@snipbin/shared";
import { ApiException } from "../common/api-exception.js";
import { publicUrl } from "../common/public-url.js";
import { PrismaService } from "../database/prisma.service.js";
import { Prisma, type Paste } from "../generated/prisma/client.js";
import { toPasteSummary, toPasteView, toReceipt } from "./paste.mapper.js";
import { matchesHash, newDeleteToken, newPasteId, PASTE_ID, sha256 } from "./tokens.js";

const DEMO_LIMIT = 6;
const UNIQUE_VIOLATION = "P2002";
const ROW_NOT_FOUND = "P2025";

@Injectable()
export class PastesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(body: unknown): Promise<CreatePasteResult> {
    const input = this.validate(body);
    this.refuseSecrets(input);

    const deleteToken = newDeleteToken();
    const paste = await this.store(input, deleteToken, {
      expiresAt: new Date(Date.now() + EXPIRY_MS[input.expiresIn]),
    });
    return {
      id: paste.id,
      url: `${publicUrl()}/p/${paste.id}`,
      rawUrl: `${publicUrl()}/raw/${paste.id}`,
      deleteToken,
      expiresAt: paste.expiresAt!.toISOString(),
      receipt: toReceipt(paste),
    };
  }

  /** Seeds go through the same checks as a real upload, so their receipts are real too. */
  async createDemo(body: unknown, createdAt: Date): Promise<void> {
    const input = this.validate(body);
    this.refuseSecrets(input);
    await this.store(input, newDeleteToken(), { isDemo: true, expiresAt: null, createdAt });
  }

  async view(id: string): Promise<PasteView> {
    await this.findReadable(id);
    try {
      const paste = await this.prisma.paste.update({ where: { id }, data: { views: { increment: 1 } } });
      return toPasteView(paste);
    } catch (error) {
      // Deleted between the two queries.
      if (hasPrismaCode(error, ROW_NOT_FOUND)) throw notFound();
      throw error;
    }
  }

  async rawText(id: string, keepAnsi: boolean): Promise<string> {
    const { content } = await this.findReadable(id);
    return keepAnsi ? content : stripAnsi(content).plain;
  }

  async demoPastes(): Promise<PasteSummary[]> {
    const pastes = await this.prisma.paste.findMany({
      where: { isDemo: true },
      orderBy: { createdAt: "desc" },
      take: DEMO_LIMIT,
      select: { id: true, title: true, lineCount: true, createdAt: true, isDemo: true, redactions: true },
    });
    return pastes.map(toPasteSummary);
  }

  async delete(id: string, token: string | undefined): Promise<void> {
    const paste = await this.find(id);
    if (!token || !matchesHash(token, paste.deleteTokenHash)) {
      throw new ApiException(403, "BAD_DELETE_TOKEN", "Only the person who created this link can delete it.");
    }
    await this.prisma.paste.deleteMany({ where: { id } });
  }

  private validate(body: unknown): ValidPasteInput {
    // Size first: the limit is the most useful answer for a huge log, whatever else is wrong with it.
    const content = (body as { content?: unknown } | undefined)?.content;
    if (typeof content === "string" && byteLength(content) > MAX_CONTENT_BYTES) {
      throw new ApiException(413, "TOO_LARGE", tooLargeProblem(byteLength(content)).message);
    }
    const parsed = CreatePasteInput.safeParse(body);
    if (!parsed.success) {
      throw new ApiException(400, "VALIDATION", "Some fields in this request aren't valid.", {
        fields: fieldErrors(parsed.error.issues),
      });
    }
    // A lone surrogate has no UTF-8 form. Replace it now so the hash matches what is stored.
    const input = { ...parsed.data, content: parsed.data.content.toWellFormed() };
    const problem = findLogProblem(input.content);
    if (problem) throw new ApiException(422, problem.code, problem.message);
    return input;
  }

  /** The promise of the product: nothing that still looks like a secret is ever stored. */
  private refuseSecrets({ content, title, source }: ValidPasteInput): void {
    const findings = [...scan(content), ...scan(title ?? "")];
    if (findings.length === 0) return;
    const labels = [...new Set(findings.map((finding) => finding.label))];
    // The command has its own copy of the rules, so an old one can miss what the server now knows.
    const advice =
      source === "CLI"
        ? "Run `npx snipbin@latest` to use the newest rules, or remove it and try again."
        : "Remove it and try again.";
    throw new ApiException(
      422,
      "UNREDACTED_SECRET",
      `Snipbin found something that still looks like a secret (${labels.join(", ")}), so it wasn't saved. ${advice}`,
      { ruleIds: [...new Set(findings.map((finding) => finding.ruleId))] },
    );
  }

  private async store(
    input: ValidPasteInput,
    deleteToken: string,
    overrides: Pick<Prisma.PasteCreateInput, "expiresAt" | "isDemo" | "createdAt">,
  ): Promise<Paste> {
    const data = {
      title: input.title || null,
      content: input.content,
      source: input.source,
      clientVersion: input.clientVersion ?? null,
      byteSize: byteLength(input.content),
      lineCount: countLines(input.content),
      sha256: sha256(input.content),
      redactions: countMarkers(input.content, input.title),
      serverScanFindings: 0,
      serverScanRulesetVersion: RULESET_VERSION,
      deleteTokenHash: sha256(deleteToken),
      ...overrides,
    };
    try {
      return await this.prisma.paste.create({ data: { id: newPasteId(), ...data } });
    } catch (error) {
      if (!hasPrismaCode(error, UNIQUE_VIOLATION)) throw error;
      return this.prisma.paste.create({ data: { id: newPasteId(), ...data } });
    }
  }

  private async find(id: string): Promise<Paste> {
    const paste = PASTE_ID.test(id) ? await this.prisma.paste.findUnique({ where: { id } }) : null;
    if (!paste) throw notFound();
    return paste;
  }

  private async findReadable(id: string): Promise<Paste> {
    const paste = await this.find(id);
    if (paste.expiresAt && paste.expiresAt <= new Date()) {
      throw new ApiException(
        410,
        "EXPIRED",
        `This link expired on ${formatExpiry(paste.expiresAt)}. Expired logs are deleted from the server.`,
        { expiresAt: paste.expiresAt.toISOString() },
      );
    }
    return paste;
  }
}

/** Field names and reasons only. Zod's messages never include the value it was given. */
function fieldErrors(issues: { path: PropertyKey[]; message: string }[]): Record<string, string[]> {
  const fields: Record<string, string[]> = {};
  for (const { path, message } of issues) (fields[String(path[0] ?? "body")] ??= []).push(message);
  return fields;
}

function notFound(): ApiException {
  return new ApiException(404, "NOT_FOUND", "This link doesn't exist. It may have been mistyped or deleted.");
}

function hasPrismaCode(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

/**
 * What was removed, read from the markers that arrived. The request says this too, but anyone can
 * post made-up numbers, and the page should only show what is really in the log.
 */
function countMarkers(content: string, title = ""): RedactionSummary[] {
  return summarize([...splitMarkers(content), ...splitMarkers(title)].filter((part) => typeof part !== "string"));
}

/** Counts the way an editor does: a final line break ends the last line, it doesn't start another. */
function countLines(content: string): number {
  const breaks = content.split("\n").length;
  return content.endsWith("\n") ? breaks - 1 : breaks;
}

/** "20 Dec, 14:02 UTC" */
function formatExpiry(date: Date): string {
  const day = date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const time = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
  return `${day}, ${time} UTC`;
}
