import { describe, it, expect } from "vitest";
import { scenes, splitPassage, themeIds } from "./catalog";

describe("Study material and passage import", () => {
  it("provides annotated evidence, a model, and a question for all 13 chapters", () => {
    expect(scenes.map(s => s.chapter)).toEqual(
      Array.from({ length: 13 }, (_, i) => i + 1)
    );
    for (const scene of scenes) {
      expect(scene.blocks.length).toBe(3);
      expect(scene.question).toContain("?");
      expect(scene.source).toMatch(/^https:\/\//);
      expect(scene.answer.split(/\s+/).length).toBeGreaterThan(75);
      for (const b of scene.blocks) {
        expect(b.passage.includes(b.evidence) && b.evidence.length > 0).toBe(
          true
        );
        expect(b.readingA).not.toEqual(b.readingB);
        expect(
          b.themes.length > 0 && b.themes.every(t => themeIds.includes(t))
        ).toBe(true);
        expect(b.link.length).toBeGreaterThan(35);
      }
    }
  });
  it("keeps two-sentence groups for four sentences and tracks exact substring offsets across paragraphs", () => {
    const text =
      "One sentence. Two sentences. Three sentences. Four sentences.\n\n   A new paragraph. Another sentence.";
    const chunks = splitPassage(text);
    expect(chunks.map(c => c.text)).toEqual([
      "One sentence. Two sentences.",
      "Three sentences. Four sentences.",
      "A new paragraph. Another sentence.",
    ]);
    for (const c of chunks)
      expect(text.slice(c.start, c.start + c.text.length)).toBe(c.text);
  });
  it("preserves exact text with punctuation and no terminating period", () => {
    const text =
      "  “Wait!” She went to the door. It was closed.\n\nNothing in the hall";
    const chunks = splitPassage(text);
    expect(chunks.map(c => c.text).join(" ")).toBe(
      "“Wait!” She went to the door. It was closed. Nothing in the hall"
    );
    for (const c of chunks)
      expect(text.slice(c.start, c.start + c.text.length)).toBe(c.text);
  });
});
