import { describe, it, expect } from "vitest";
import {
  annotationCount,
  chapterDiscussion,
  scenes,
  splitPassage,
  themeIds,
} from "./catalog";

const containsHan = /\p{Script=Han}/u;

function wordCount(text: string) {
  return text.trim().split(/\s+/).length;
}

describe("English close-reading library", () => {
  it("contains at least 20 distinct English annotations in each of 13 chapters", () => {
    expect(scenes.map(s => s.chapter)).toEqual(
      Array.from({ length: 13 }, (_, i) => i + 1)
    );
    expect(annotationCount).toBeGreaterThanOrEqual(260);
    const passages = new Set<string>();
    for (const scene of scenes) {
      expect(JSON.stringify(scene), `Chapter ${scene.chapter}`).not.toMatch(
        containsHan
      );
      expect(scene.blocks.length).toBeGreaterThanOrEqual(20);
      expect(new Set(scene.blocks.map(b => b.evidence)).size).toBe(
        scene.blocks.length
      );
      expect(scene.question).toContain("?");
      expect(scene.source).toMatch(/^https:\/\//);
      expect(wordCount(scene.answer)).toBeGreaterThan(75);
      expect(scene.checkpoints).toHaveLength(3);
      for (const b of scene.blocks) {
        expect(b.evidence.trim()).not.toBe("");
        expect(b.passage).toContain(b.evidence);
        expect(passages.has(b.passage)).toBe(false);
        passages.add(b.passage);
        expect(b.readingA).not.toEqual(b.readingB);
        for (const part of [b.readingA, b.readingB, b.verdict, b.link]) {
          expect(wordCount(part)).toBeGreaterThan(10);
        }
        expect(b.themes.length).toBeGreaterThan(0);
        expect(b.themes.every(t => themeIds.includes(t))).toBe(true);
      }
    }
  });

  it("organises each chapter into four consecutive sections", () => {
    for (const scene of scenes) {
      const sections = scene.blocks.reduce<{ title: string; count: number }[]>(
        (all, block) => {
          const last = all.at(-1);
          if (last?.title === block.group) last.count++;
          else all.push({ title: block.group, count: 1 });
          return all;
        },
        []
      );
      expect(sections).toHaveLength(4);
      expect(new Set(sections.map(s => s.title)).size).toBe(4);
      for (const section of sections) {
        expect(section.title.length).toBeGreaterThan(5);
        expect(section.count).toBeGreaterThanOrEqual(5);
      }
    }
  });

  it("only labels the three verified opening fragments as direct quotations", () => {
    expect(
      scenes.flatMap(scene =>
        scene.blocks
          .filter(b => b.original)
          .map(b => [scene.chapter, b.passage])
      )
    ).toEqual([
      [1, "No one can deny"],
      [1, "a man of the people"],
      [1, "I have to admit this"],
    ]);
    for (const scene of scenes) {
      for (let i = 0; i < scene.blocks.length; i++) {
        const block = scene.blocks[i];
        const discussion = chapterDiscussion(scene, i);
        expect(discussion.evidence).toBe(block.evidence);
        expect(discussion.passage.split("\n")).toEqual(
          scene.blocks
            .filter(b =>
              block.original
                ? b.original
                : !b.original && b.group === block.group
            )
            .map(b => b.passage)
        );
        expect(discussion.kind).toBe(
          block.original ? "achebe-quotation" : "study-paraphrase"
        );
        expect(discussion.notebook?.key).toBe(`chapter:${scene.chapter}`);
        expect(discussion.context).toContain(block.link);
      }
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
