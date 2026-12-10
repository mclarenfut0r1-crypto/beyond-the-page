import { describe, it, expect } from "vitest";
import { noteLocation, reanchorNote } from "./notebookLocation";
import { scenes, type Note } from "./catalog";
const n: Note = { id: "test", themes: [], text: "My reading", quote: "" };
describe("notebook source references", () => {
  it("reports the visible guide line independently of edition page numbers", () => {
    const s = scenes[0];
    expect(
      noteLocation(
        "chapter:1",
        { ...n, quote: s.blocks[2].evidence, at: 2 },
        []
      )
    ).toBe("Chapter 01 · Guide line 03");
  });
  it("does not invent a reference for a missing quote", () =>
    expect(noteLocation("chapter:2", { ...n, quote: "absent" }, [])).toBe(
      "Chapter 02"
    ));
  it("respects an edition-specific PDF reference supplied by the student", () =>
    expect(
      noteLocation("pdf:abc:17", { ...n, reference: "Chapter 2, line 4" }, [])
    ).toBe("PDF page 17 · Chapter 2, line 4"));
  it("counts real source newlines rather than wrapped display lines", () => {
    const passage = {
      id: "test",
      title: "Extract A",
      meta: "",
      text: "First line\r\nSecond line",
    };
    expect(
      noteLocation("passage:test", { ...n, quote: "Second", at: 12 }, [passage])
    ).toBe("Extract A · Extract line 2");
  });
});

it("updates the gallery locator after a title change with an unchanged anchor", () => {
  const old = {
    ...n,
    quote: "detail",
    at: 0,
    location: "Old · Extract line 1",
  };
  const source = { id: "x", title: "Revised", meta: "", text: "detail" };
  expect(reanchorNote(old, source).location).toBe("Revised · Extract line 1");
});
it("clears ambiguous anchors after edits", () => {
  const result = reanchorNote(
    { ...n, at: 0, quote: "same" },
    { id: "x", title: "A", text: "now same or same", meta: "" }
  );
  expect(result.at).toBeUndefined();
  expect(result.location).toBe("A");
});
