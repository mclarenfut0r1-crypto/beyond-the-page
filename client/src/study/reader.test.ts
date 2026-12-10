import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Reader, isReaderReady } from "./Reader";
import {
  DRAG_THRESHOLD,
  evidenceLabel,
  horizontalIntent,
} from "./ReaderEvidence";
import { scenes, type Block, type Scene } from "./catalog";
vi.stubGlobal("React", React);
vi.mock("./StandingFileBox", () => ({ StandingFileBox: () => null }));
const noop = () => {};
const block: Block = {
  kind: "primary",
  group: "The opening claim",
  passage: "No one can deny",
  evidence: "No one can deny",
  locator: "Chapter 1, opening paragraph",
  themes: ["voice"],
  readingA: "The absolute phrase borrows public certainty.",
  readingB: "A concession may make Odili sound fair.",
  verdict:
    "Achebe’s absolute opening lets Odili borrow the authority of public opinion.",
  link: "The novel supports the verbal detail; criticism supports the narrator’s mixed motives.",
  sources: [
    {
      author: "Chinua Achebe",
      title: "A Man of the People",
      url: "https://example.com/novel",
      locator: "Chapter 1, opening paragraph",
      support: "The exact wording of the opening claim.",
    },
  ],
};
const fixture: Scene = {
  ...scenes[0],
  blocks: [
    block,
    {
      ...block,
      kind: "critic",
      group: "The narrator’s mixed motives",
      passage: "Odili’s principles intersect with personal resentment.",
      evidence: "Odili’s principles intersect with personal resentment.",
    },
  ],
};
function render(
  scene: Scene | null,
  initialBlock: number | null = null,
  filter: "voice" | "gender" | null = null
) {
  return renderToStaticMarkup(
    React.createElement(Reader, {
      scene,
      initialBlock,
      filter,
      setFilter: noop,
      onChapter: noop,
      onOverview: noop,
      onTutor: noop,
      onNote: noop,
      onEdit: noop,
      onEvidenceChange: noop,
      notes: [
        {
          id: "retired",
          quote: "Text from a retired guide card",
          text: "My original observation",
          themes: [],
        },
      ],
    })
  );
}
function screen(html: string) {
  return html.split('<article class="annotations-print">')[0];
}
describe("sequential reader contracts", () => {
  it("starts at the complete chapter archive without opening a chapter or annotation", () => {
    const html = render(null);
    expect(html).toContain('data-reader-stage="1"');
    expect((html.match(/data-chapter=/g) ?? []).length).toBe(13);
    scenes.forEach(s =>
      expect(html).toContain(`id="reader-folder-${s.chapter}"`)
    );
    expect(html).toContain('class="cabinet"');
    expect(html).toContain('data-active="1"');
    expect(html).toContain('class="cabinet-stage"');
    expect(html).toContain('class="cabinet-console"');
    expect(html).toContain('class="cabinet-tabs"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('aria-label="Previous folder"');
    expect(html).toContain('aria-label="Next folder"');
    expect(html).toContain("The chapter files.");
    expect(html).not.toContain("reader-folder-rack");
    expect(html).not.toContain("reader-folder__face");
    expect(html).not.toContain("reader-evidence-shelf");
    expect(html).not.toContain("reader-focused");
  });
  it("opens only evidence tabs on ordinary chapter selection", () => {
    const html = screen(render(fixture));
    expect(html).toContain('data-reader-stage="2"');
    expect((html.match(/data-evidence-index=/g) ?? []).length).toBe(2);
    expect(html).not.toContain("reader-folder-rack");
    expect(html).not.toContain("reader-focused");
    expect(html).not.toContain("Close analysis");
    expect(html).toContain("Text from a retired guide card");
  });
  it("opens one focused annotation on an explicit deep link, with named traceable sources", () => {
    const html = screen(render(fixture, 1));
    expect(html).toContain('data-reader-stage="3"');
    expect(html).not.toContain("data-evidence-index");
    expect(html).not.toContain("reader-folder-rack");
    expect(html).toContain("Critical reading · paraphrase");
    expect(html).toContain("Close analysis");
    expect(html).toContain("Limits of this reading");
    expect(html).toContain("A model sentence");
    expect(html).toContain('href="https://example.com/novel"');
    expect(html).toContain("Chinua Achebe");
    expect(html).toContain("Chapter 1, opening paragraph");
    expect(html).toContain("The exact wording of the opening claim.");
    expect(html).not.toContain("“Odili’s principles");
  });
  it("reserves quotation marks for primary wording", () => {
    const html = screen(render(fixture, 0));
    expect(html).toContain("“No one can deny”");
    expect(evidenceLabel("critic")).toBe("Critical reading · paraphrase");
  });
  it("does not silently default an invalid deep link to another annotation", () => {
    expect(render(fixture, 99)).toContain('data-reader-stage="2"');
  });
  it("reports an empty theme match without automatically selecting another card", () => {
    const html = screen(render(fixture, null, "gender"));
    expect(html).toContain("No evidence tabs match this theme");
    expect(html).not.toContain("data-evidence-index");
    expect(html).not.toContain("reader-focused");
  });
  it("never displays low-quality legacy cards as sourced annotations", () => {
    const legacy = {
      ...block,
      kind: undefined,
      sources: undefined,
    } as unknown as Block;
    expect(isReaderReady(legacy)).toBe(false);
    const html = screen(render({ ...fixture, blocks: [legacy] }, 0));
    expect(html).toContain('data-reader-stage="2"');
    expect(html).not.toContain("data-evidence-index");
    expect(html).toContain("Your saved chapter notes remain available");
    expect(html).toContain("Text from a retired guide card");
  });
});
describe("evidence gesture arbitration", () => {
  it("requires deliberate sideways movement while preserving vertical touch scrolling", () => {
    expect(horizontalIntent(7, 1)).toBe(false);
    expect(horizontalIntent(30, 29)).toBe(false);
    expect(horizontalIntent(12, 1)).toBe(true);
    expect(horizontalIntent(-60, 4)).toBe(true);
    expect(horizontalIntent(3, 40)).toBe(false);
    expect(DRAG_THRESHOLD).toBe(52);
  });
});
