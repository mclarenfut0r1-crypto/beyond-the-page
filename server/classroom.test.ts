import { afterEach, describe, expect, it, vi } from "vitest";
import { MySqlDialect, getTableConfig } from "drizzle-orm/mysql-core";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import type { Request } from "express";
import type { AuthenticatedUser } from "./_core/sdk";
import { classroomNotes, classroomSubmissions, users } from "../drizzle/schema";
import {
  assertBrowserPost,
  ClassroomError,
  displayName,
  noteInput,
  parseInput,
  requirePerson,
  submitInput,
} from "./classroomPolicy";
import {
  classroomRepository as repo,
  galleryFields,
  galleryScope,
  membershipScope,
  ownerNoteScope,
  submissionScope,
} from "./classroomDb";
import { getDb } from "./db";
vi.mock("./db", () => ({ getDb: vi.fn() }));
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.mocked(getDb).mockReset();
});
const person = {
  id: 8,
  name: "Student",
  openId: "person",
  role: "admin",
} as AuthenticatedUser;
const note = {
  id: "local-1",
  sourceKey: "private-pdf",
  quote: "PRIVATE EXTRACT",
  text: "My insight",
  themes: ["power"],
  location: "Chapter 1",
  visibility: "private" as const,
};
const submission = {
  classId: 3,
  mode: "daily" as const,
  taskKey: "day-1",
  question: "Why?",
  response: "Because...",
  practiceDate: "2026-12-10",
};
const dialect = new MySqlDialect();
const query = (scope: Parameters<typeof dialect.sqlToQuery>[0]) =>
  dialect.sqlToQuery(scope);
function request(headers: Record<string, string> = {}, json = true) {
  return {
    protocol: "http",
    get: (key: string) => headers[key.toLowerCase()],
    is: () => (json ? "application/json" : false),
  } as unknown as Request;
}
function mockDatabase(rows: unknown[] = []) {
  const chain: Record<string, any> = {};
  for (const method of [
    "from",
    "innerJoin",
    "where",
    "limit",
    "orderBy",
    "values",
    "onDuplicateKeyUpdate",
  ])
    chain[method] = vi.fn(() => chain);
  chain.then = (
    resolve: (value: unknown) => unknown,
    reject: (error: unknown) => unknown
  ) => Promise.resolve(rows).then(resolve, reject);
  const db = {
    select: vi.fn(() => chain),
    insert: vi.fn(() => chain),
    delete: vi.fn(() => chain),
  };
  vi.mocked(getDb).mockResolvedValue(
    db as unknown as NonNullable<Awaited<ReturnType<typeof getDb>>>
  );
  return { db, chain };
}
describe("classroom identity and browser policy", () => {
  it("requires real positive persisted identities, including for admins", () => {
    expect(requirePerson(person)).toBe(person);
    for (const user of [
      null,
      { ...person, id: 0 },
      { ...person, id: -1 },
      { ...person, id: 1.5 },
      { ...person, isCron: true },
      { ...person, openId: "cron_task" },
    ])
      expect(() => requirePerson(user)).toThrow(ClassroomError);
  });
  it("never falls back to or returns email-shaped names", () => {
    expect(displayName(null)).toBe("Reader");
    expect(displayName("student@example.com")).toBe("Reader");
    expect(displayName("  Alice  ")).toBe("Alice");
  });
  it("accepts same-origin JSON behind HTTPS termination", () => {
    expect(() =>
      assertBrowserPost(
        request({
          host: "study.example",
          origin: "https://study.example",
          "sec-fetch-site": "same-origin",
        })
      )
    ).not.toThrow();
    expect(() =>
      assertBrowserPost(
        request({
          host: "internal-proxy:3000",
          origin: "https://preview.example",
          "sec-fetch-site": "same-origin",
        })
      )
    ).not.toThrow();
    expect(() =>
      assertBrowserPost(request({ "sec-fetch-site": "same-origin" }))
    ).not.toThrow();
  });
  it("rejects cross-site, originless non-browser, invalid and non-JSON writes", () => {
    for (const req of [
      request(),
      request({ host: "study.example", origin: "https://evil.example" }),
      request({
        host: "study.example",
        origin: "https://foreign.study.example",
        "sec-fetch-site": "same-site",
      }),
      request({
        host: "study.example",
        origin: "https://study.example",
        "sec-fetch-site": "cross-site",
      }),
      request({ origin: "null" }),
      request({ origin: "https://study.example/" }),
      request({ "sec-fetch-site": "same-origin" }, false),
    ])
      expect(() => assertBrowserPost(req)).toThrow(ClassroomError);
  });
  it("trusts only explicitly configured additional origins", () => {
    vi.stubEnv("CLASSROOM_TRUSTED_ORIGINS", "https://preview.example");
    expect(() =>
      assertBrowserPost(
        request({ host: "study.example", origin: "https://preview.example" })
      )
    ).not.toThrow();
    expect(() =>
      assertBrowserPost(
        request({
          host: "study.example",
          origin: "https://evil.example",
          "x-forwarded-host": "evil.example",
        })
      )
    ).toThrow();
  });
  it("validates actual calendar dates and rejects forged owner/role fields", () => {
    expect(parseInput(submitInput, submission)).toEqual(submission);
    for (const date of ["2026-02-30", "2026-13-01", "0000-01-01"])
      expect(() =>
        parseInput(submitInput, { ...submission, practiceDate: date })
      ).toThrow();
    expect(() => parseInput(noteInput, { ...note, ownerId: 99 })).toThrow();
    expect(() =>
      parseInput(noteInput, { ...note, visibility: "class" })
    ).toThrow();
    expect(() =>
      parseInput(submitInput, { ...submission, studentId: 99 })
    ).toThrow();
  });
});
describe("tenant and owner SQL scopes", () => {
  it("membership always binds BOTH class and actor", () => {
    const sql = query(membershipScope(3, 8)!);
    expect(sql.params).toEqual([3, 8]);
    expect(sql.sql).toContain("`classroomMembers`.`userId`");
  });
  it("students see only their own submissions, teachers only their class", () => {
    expect(query(submissionScope(3, 8, "student")!).params).toEqual([3, 8]);
    expect(query(submissionScope(3, 8, "teacher")!).params).toEqual([3]);
  });
  it("note reads/deletes bind the owner even when IDs collide", () => {
    expect(query(ownerNoteScope(8)!).params).toEqual([8]);
    expect(query(ownerNoteScope(8, "same-id")!).params).toEqual([8, "same-id"]);
  });
  it("galleries are opt-in visibility scopes and project only insights", () => {
    expect(query(galleryScope()!).params).toEqual(["public"]);
    expect(query(galleryScope(3)!).params).toEqual(["class", 3]);
    const sql = drizzle
      .mock()
      .select(galleryFields)
      .from(classroomNotes)
      .innerJoin(users, eq(users.id, classroomNotes.ownerId))
      .toSQL().sql;
    for (const forbidden of ["quote", "sourceKey", "email", "themes", "openId"])
      expect(sql).not.toContain(`\`${forbidden}\``);
    expect(Object.keys(galleryFields)).toEqual([
      "id",
      "authorId",
      "authorName",
      "text",
      "location",
    ]);
  });
  it("database keys enforce owner ID isolation and atomic logical submission upserts", () => {
    const noteConfig = getTableConfig(classroomNotes);
    expect(noteConfig.primaryKeys[0].columns.map(c => c.name)).toEqual([
      "ownerId",
      "id",
    ]);
    const submitConfig = getTableConfig(classroomSubmissions);
    expect(
      submitConfig.indexes[0].config.columns.map(c =>
        "name" in c ? c.name : ""
      )
    ).toEqual(["classId", "studentId", "taskKey", "practiceDate"]);
    expect(submitConfig.indexes[0].config.unique).toBe(true);
    expect(
      submitConfig.foreignKeys[0].reference().columns.map(c => c.name)
    ).toEqual(["classId", "studentId"]);
  });
});
describe("repository authorization gates", () => {
  it("rejects outsiders and a teacher role not belonging to the creator", async () => {
    mockDatabase([]);
    await expect(repo.membership(3, 8)).rejects.toMatchObject({ status: 403 });
    mockDatabase([{ role: "teacher", creatorId: 99 }]);
    await expect(repo.membership(3, 8)).rejects.toMatchObject({ status: 403 });
    mockDatabase([{ role: "teacher", creatorId: 8 }]);
    await expect(repo.membership(3, 8)).resolves.toBe("teacher");
    mockDatabase([{ role: "student", creatorId: 99 }]);
    await expect(repo.membership(3, 8)).resolves.toBe("student");
  });
  it("outsiders cannot submit, read a class, share to a class or see its gallery", async () => {
    vi.spyOn(repo, "membership").mockRejectedValue(
      new ClassroomError(403, "No membership")
    );
    for (const operation of [
      () => repo.submit(8, submission),
      () => repo.listSubmissions(8, 3),
      () => repo.saveNote(8, { ...note, visibility: "class", classId: 3 }),
      () => repo.gallery(8, 3),
    ])
      await expect(operation()).rejects.toMatchObject({ status: 403 });
    expect(getDb).not.toHaveBeenCalled();
  });
  it("teachers cannot submit student practice", async () => {
    vi.spyOn(repo, "membership").mockResolvedValue("teacher");
    await expect(repo.submit(8, submission)).rejects.toMatchObject({
      status: 403,
    });
    expect(getDb).not.toHaveBeenCalled();
  });
  it("allows teachers and students to share own insights, but clears stale classes on private/public notes", async () => {
    const gate = vi.spyOn(repo, "membership").mockResolvedValue("teacher");
    const { chain } = mockDatabase();
    await repo.saveNote(8, { ...note, visibility: "class", classId: 3 });
    expect(gate).toHaveBeenCalledWith(3, 8);
    expect(chain.values).toHaveBeenLastCalledWith(
      expect.objectContaining({ ownerId: 8, classId: 3 })
    );
    gate.mockClear();
    for (const visibility of ["private", "public"] as const) {
      await repo.saveNote(8, { ...note, visibility, classId: 99 });
      expect(chain.values).toHaveBeenLastCalledWith(
        expect.objectContaining({ ownerId: 8, classId: null })
      );
      expect(chain.onDuplicateKeyUpdate).toHaveBeenLastCalledWith(
        expect.objectContaining({
          set: expect.objectContaining({ classId: null, visibility }),
        })
      );
    }
    expect(gate).not.toHaveBeenCalled();
  });
  it("gallery requires group access, while signed-out public reads are permitted", async () => {
    await expect(repo.gallery(null, 3)).rejects.toMatchObject({ status: 401 });
    const gate = vi.spyOn(repo, "membership");
    mockDatabase([
      {
        id: "n",
        authorId: 8,
        authorName: "user@example.com",
        text: "Insight",
        location: "Chapter 1",
      },
    ]);
    expect(await repo.gallery(null)).toEqual([
      {
        id: "n",
        authorId: 8,
        authorName: "Reader",
        text: "Insight",
        location: "Chapter 1",
      },
    ]);
    expect(gate).not.toHaveBeenCalled();
  });
  it("a rejoin cannot grant teacher privileges or downgrade a creator", async () => {
    const { chain } = mockDatabase([{ id: 3, name: "Room", creatorId: 99 }]);
    vi.spyOn(repo, "membership").mockResolvedValue("student");
    const result = await repo.join(8, "a".repeat(32));
    expect(chain.values).toHaveBeenCalledWith({
      classId: 3,
      userId: 8,
      role: "student",
    });
    expect(chain.onDuplicateKeyUpdate).toHaveBeenCalledWith({
      set: { userId: 8 },
    });
    expect(result).not.toHaveProperty("code");
  });
  it("student upserts never update logical ownership or key fields", async () => {
    vi.spyOn(repo, "membership").mockResolvedValue("student");
    const { chain } = mockDatabase([{ id: 17 }]);
    expect(await repo.submit(8, submission)).toBe(17);
    const set = chain.onDuplicateKeyUpdate.mock.calls[0][0].set;
    expect(Object.keys(set).sort()).toEqual([
      "mode",
      "question",
      "response",
      "updatedAt",
    ]);
    expect(chain.values).toHaveBeenCalledWith({ ...submission, studentId: 8 });
  });
});
