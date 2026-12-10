import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Express, Request, Response } from "express";
import { invokeLLM } from "./_core/llm";
import { registerTutor } from "./tutor";
import { sourceKinds, sourceLabels } from "../shared/study";

vi.mock("./_core/llm", () => ({ invokeLLM: vi.fn() }));
beforeEach(() => {
  vi.mocked(invokeLLM).mockReset();
  vi.mocked(invokeLLM).mockResolvedValue({
    choices: [
      {
        message: {
          role: "assistant",
          content:
            "Test the critic's interpretation against the scene evidence.",
        },
      },
    ],
  } as Awaited<ReturnType<typeof invokeLLM>>);
});

async function call(body: unknown) {
  let endpoint: (req: Request, res: Response) => Promise<void> = async () => {};
  registerTutor({
    post: (_path: string, ...handlers: unknown[]) => {
      endpoint = handlers.at(-1) as typeof endpoint;
    },
  } as unknown as Express);
  let status = 200;
  let output: unknown;
  const res = {
    set: () => res,
    status: (value: number) => {
      status = value;
      return res;
    },
    json: (value: unknown) => {
      output = value;
      return res;
    },
  } as unknown as Response;
  await endpoint(
    {
      body,
      is: () => "application/json",
      get: () => undefined,
      socket: { remoteAddress: "tutor-integrity-test" },
    } as unknown as Request,
    res
  );
  return { status, output };
}

describe("tutor source integrity", () => {
  it("accepts critical paraphrases and retains full secondary attribution", async () => {
    expect(sourceKinds).toContain("critical-paraphrase");
    expect(sourceLabels["critical-paraphrase"]).toContain("Secondary source");
    const context = `Named critic, critical essay. ${"Supplied source support. ".repeat(70)}Final source locator.`;
    const result = await call({
      title: "Critical argument",
      kind: "critical-paraphrase",
      passage: "Editorial account of the critic's argument.",
      evidence: "An interpretation",
      context,
      messages: [{ role: "user", content: "Test my interpretation." }],
    });
    expect(result.status).toBe(200);
    const request = vi.mocked(invokeLLM).mock.calls[0][0];
    const instructions = String(request.messages[0].content);
    expect(instructions).toContain("not Achebe's prose");
    expect(instructions).toContain(
      "Do not perform word-level analysis of editorial or critical paraphrases"
    );
    const material = String(request.messages[1].content);
    expect(material).toContain(context);
    expect(material).toContain('"kind":"critical-paraphrase"');
  });
  it("rejects oversized context rather than truncating its source attribution", async () => {
    const result = await call({
      title: "A card",
      kind: "critical-paraphrase",
      passage: "A summary",
      evidence: "A detail",
      context: "x".repeat(8001),
      messages: [{ role: "user", content: "Analyse." }],
    });
    expect(result.status).toBe(400);
    expect(invokeLLM).not.toHaveBeenCalled();
  });
});
