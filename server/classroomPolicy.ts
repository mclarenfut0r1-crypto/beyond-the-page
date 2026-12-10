import type { Request } from "express";
import { z } from "zod";
import type { AuthenticatedUser } from "./_core/sdk";

export class ClassroomError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}
export function requirePerson(
  user: AuthenticatedUser | null
): AuthenticatedUser {
  if (
    !user ||
    !Number.isSafeInteger(user.id) ||
    user.id <= 0 ||
    user.isCron ||
    user.openId.startsWith("cron_")
  ) {
    throw new ClassroomError(401, "Sign in to use your classroom.");
  }
  return user;
}
export function displayName(name: string | null | undefined): string {
  const value = name?.trim();
  // Never substitute account identifiers or expose an email-shaped display name.
  return value && !value.includes("@") ? value.slice(0, 100) : "Reader";
}
export function assertBrowserPost(req: Request) {
  if (!req.is("application/json"))
    throw new ClassroomError(415, "Send application/json.");
  const site = req.get("sec-fetch-site");
  if (site === "cross-site")
    throw new ClassroomError(403, "Use this website to make changes.");
  const origin = req.get("origin");
  if (origin) {
    let parsed: URL;
    try {
      parsed = new URL(origin);
    } catch {
      throw new ClassroomError(403, "Invalid origin.");
    }
    if (
      !["https:", "http:"].includes(parsed.protocol) ||
      parsed.origin !== origin
    )
      throw new ClassroomError(403, "Invalid origin.");
    const allowed = (process.env.CLASSROOM_TRUSTED_ORIGINS ?? "")
      .split(",")
      .map(s => s.trim())
      .filter(Boolean);
    // Host comes from Express, never an arbitrary X-Forwarded-Host header.
    // HTTPS is accepted behind the platform's terminating proxy.
    const sameHost =
      parsed.host === req.get("host") &&
      (parsed.protocol === `${req.protocol}:` || parsed.protocol === "https:");
    // Preview may rewrite Host. Fetch Metadata is browser-controlled, unlike
    // arbitrary forwarded headers, and identifies the original same-origin call.
    if (site !== "same-origin" && !sameHost && !allowed.includes(origin))
      throw new ClassroomError(403, "Use this website to make changes.");
  } else if (site !== "same-origin") {
    throw new ClassroomError(403, "A trusted browser request is required.");
  }
}
export const positiveId = z.number().int().positive().max(2147483647);
export const queryId = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .pipe(positiveId);
export const createInput = z
  .object({ name: z.string().trim().min(1).max(120) })
  .strict();
export const joinInput = z
  .object({
    code: z
      .string()
      .trim()
      .regex(/^[a-fA-F0-9]{32}$/)
      .transform(s => s.toLowerCase()),
  })
  .strict();
const practiceDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(s => {
    const d = new Date(`${s}T00:00:00Z`);
    return (
      s >= "1000-01-01" &&
      !Number.isNaN(d.getTime()) &&
      d.toISOString().slice(0, 10) === s
    );
  }, "Invalid date");
export const submitInput = z
  .object({
    classId: positiveId,
    mode: z.enum(["daily", "short", "understanding", "exam"]),
    taskKey: z.string().trim().min(1).max(160),
    question: z.string().trim().min(1).max(12000),
    response: z.string().trim().min(1).max(20000),
    practiceDate,
  })
  .strict();
export const noteInput = z
  .object({
    id: z.string().trim().min(1).max(100),
    sourceKey: z.string().trim().min(1).max(200),
    quote: z.string().max(20000),
    text: z.string().max(20000),
    themes: z.array(z.string().trim().min(1).max(80)).max(30),
    at: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).optional(),
    location: z.string().max(300),
    visibility: z.enum(["private", "class", "public"]),
    classId: positiveId.nullable().optional(),
  })
  .strict()
  .refine(n => n.visibility !== "class" || !!n.classId, "Choose a classroom");
export const removeInput = z
  .object({ id: z.string().trim().min(1).max(100) })
  .strict();
export type NotebookEntry = z.infer<typeof noteInput>;
export type SubmissionInput = z.infer<typeof submitInput>;
export function parseInput<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success)
    throw new ClassroomError(400, "Check the submitted fields.");
  return result.data;
}
