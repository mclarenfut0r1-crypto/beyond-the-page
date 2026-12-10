import { describe, it, expect } from "vitest";
import {
  annotationCount,
  chapterDiscussion,
  scenes,
  splitPassage,
  themeIds,
} from "./catalog";

describe("Curated chapter evidence", () => {
  it("offers a selective, attributed bank in all 13 chapters", () => {
    expect(scenes.map(s => s.chapter)).toEqual(
      Array.from({ length: 13 }, (_, i) => i + 1)
    );
    expect(annotationCount).toEqual(scenes.flatMap(s => s.blocks).length);
    for (const scene of scenes) {
      expect(scene.blocks.length).toBeGreaterThan(0);
      expect(scene.blocks.length).toBeLessThanOrEqual(12);
      expect(new Set(scene.blocks.map(b => b.passage)).size).toBe(
        scene.blocks.length
      );
      for (const b of scene.blocks) {
        expect(["primary", "critic", "scene"]).toContain(b.kind);
        expect(Boolean(b.original)).toBe(b.kind === "primary");
        expect(b.evidence.trim()).not.toBe("");
        expect(b.passage).toContain(b.evidence);
        expect(b.locator.trim()).not.toBe("");
        expect(b.themes.length).toBeGreaterThan(0);
        expect(b.themes.every(t => themeIds.includes(t))).toBe(true);
        expect(b.sources.length).toBeGreaterThanOrEqual(1);
        for (const src of b.sources) {
          expect(src.url).toMatch(/^https?:\/\//);
          for (const s of [src.author, src.title, src.locator, src.support])
            expect(s.trim()).not.toBe("");
        }
        for (const text of [b.readingA, b.readingB, b.verdict, b.link])
          expect(text.length).toBeGreaterThan(20);
      }
    }
  });
  it("retires the three contextless opening fragments as standalone flashcards", () => {
    const rejected = [
      "no one can deny",
      "i have to admit this",
      "a man of the people",
    ];
    expect(
      scenes[0].blocks.some(b =>
        rejected.includes(b.evidence.trim().toLowerCase())
      )
    ).toBe(false);
  });
  it("sends the tutor one attributed piece of evidence, never a stitched quotation", () => {
    for (const scene of scenes)
      for (const [i, b] of scene.blocks.entries()) {
        const d = chapterDiscussion(scene, i);
        expect(d.evidence).toBe(b.evidence);
        expect(d.passage).toBe(b.passage);
        expect(d.kind).toBe(
          b.kind === "primary"
            ? "achebe-quotation"
            : b.kind === "critic"
              ? "critical-paraphrase"
              : "study-paraphrase"
        );
        expect(d.notebook?.key).toBe(`chapter:${scene.chapter}`);
        expect(d.context).toContain(b.locator);
        expect(d.context).toContain(b.sources[0].url);
      }
  });
});

describe("Passage import", () => {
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
