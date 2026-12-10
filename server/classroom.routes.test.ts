import { describe, expect, it, vi } from "vitest";
import type { Express, Request, Response } from "express";
import { registerClassroom } from "./classroom";
import type { ClassroomRepository } from "./classroomDb";
import type { AuthenticatedUser } from "./_core/sdk";
vi.mock("./_core/sdk", () => ({ sdk: { authenticateRequest: vi.fn() } }));

// Execute Express's registered endpoint handlers directly. No sockets/listeners,
// database writes, seeded users or real sessions are involved in these tests.
function harness(signedIn = true, extra: Partial<AuthenticatedUser> = {}) {
  const repository = Object.fromEntries(
    [
      "membership",
      "listClasses",
      "create",
      "join",
      "submit",
      "listSubmissions",
      "listNotes",
      "saveNote",
      "gallery",
      "removeNote",
    ].map(k => [k, vi.fn().mockResolvedValue([])])
  ) as unknown as ClassroomRepository;
  const authenticate = vi.fn(async () => {
    if (!signedIn) throw new Error("No session");
    return {
      id: 8,
      name: "Reader One",
      email: "never-return@example.com",
      openId: "private-open-id",
      role: "admin",
      ...extra,
    } as AuthenticatedUser;
  });
  let router: any;
  registerClassroom(
    {
      use: (_path: string, handler: unknown) => {
        router = handler;
      },
    } as unknown as Express,
    { repository, authenticate }
  );
  async function call(
    method: "get" | "post",
    path: string,
    body: unknown = {},
    query: Record<string, unknown> = {}
  ) {
    const layer = router.stack.find(
      (r: any) => r.route?.path === path && r.route.methods[method]
    );
    let output: unknown;
    const res = {
      json: (value: unknown) => {
        output = value;
      },
    } as Response;
    return new Promise<unknown>((resolve, reject) => {
      layer.route.stack[0].handle({ body, query } as Request, res, reject);
      // Endpoint success calls res.json rather than next.
      res.json = ((value: unknown) => {
        output = value;
        resolve(output);
      }) as Response["json"];
    });
  }
  return { repository, authenticate, call };
}
describe("classroom JSON endpoint contracts", () => {
  it("returns the specified guest session without querying private tables", async () => {
    const { call, repository } = harness(false);
    expect(await call("get", "/session")).toEqual({ user: null, classes: [] });
    expect(repository.listClasses).not.toHaveBeenCalled();
  });
  it("projects only ID and a safe display name, never account details", async () => {
    const { call, repository } = harness(true, { name: "account@example.com" });
    expect(await call("get", "/session")).toEqual({
      user: { id: 8, name: "Reader" },
      classes: [],
    });
    expect(repository.listClasses).toHaveBeenCalledWith(8);
  });
  it.each(["/create", "/join", "/submit", "/note", "/remove-note"])(
    "denies signed-out POST %s before repository access",
    async path => {
      const { call, repository } = harness(false);
      await expect(call("post", path)).rejects.toMatchObject({ status: 401 });
      for (const operation of Object.values(repository))
        expect(operation).not.toHaveBeenCalled();
    }
  );
  it.each(["/notes", "/submissions"])(
    "denies signed-out private GET %s",
    async path => {
      await expect(
        harness(false).call("get", path, {}, { classId: "3" })
      ).rejects.toMatchObject({ status: 401 });
    }
  );
  it("allows signed-out public galleries but not class galleries", async () => {
    const { call, repository } = harness(false);
    expect(await call("get", "/gallery", {}, { public: "1" })).toEqual({
      notes: [],
    });
    expect(repository.gallery).toHaveBeenCalledWith(null, undefined);
    await expect(
      call("get", "/gallery", {}, { classId: "3" })
    ).rejects.toMatchObject({ status: 401 });
  });
  it.each(["/session", "/gallery"])(
    "rejects authenticated cron identities even on optional-auth %s",
    async path => {
      await expect(
        harness(true, { isCron: true }).call("get", path, {}, { public: "1" })
      ).rejects.toMatchObject({ status: 401 });
    }
  );
  it("binds note reads and deletes to the authenticated owner", async () => {
    const { call, repository } = harness();
    await call("get", "/notes");
    expect(repository.listNotes).toHaveBeenCalledWith(8);
    expect(await call("post", "/remove-note", { id: "same-local-id" })).toEqual(
      { success: true }
    );
    expect(repository.removeNote).toHaveBeenCalledWith(8, "same-local-id");
    await expect(
      call("post", "/remove-note", { id: "same-local-id", ownerId: 99 })
    ).rejects.toMatchObject({ status: 400 });
  });
  it("rejects ambiguous galleries and malformed class IDs", async () => {
    const { call } = harness();
    await expect(
      call("get", "/gallery", {}, { public: "1", classId: "3" })
    ).rejects.toMatchObject({ status: 400 });
    for (const classId of ["-1", "1foo", ["3", "4"], "0"])
      await expect(
        call("get", "/submissions", {}, { classId })
      ).rejects.toMatchObject({ status: 400 });
  });
});
