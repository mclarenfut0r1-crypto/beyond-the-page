import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import { webcrypto } from "node:crypto";
import { createRequire } from "node:module";
import { writeFile } from "node:fs/promises";
import { PDFDocument, PDFDict, PDFHexString, PDFName, degrees } from "pdf-lib";
import { scenes } from "../catalog";
import type { Note } from "../catalog";
import {
  createGuidePdf,
  exportAnnotatedPdf,
  notesForDocument,
} from "./pdfExport";
import {
  decodePosition,
  encodePosition,
  fingerprintPdf,
  markerLabel,
  nextMarkerNumber,
  readPdfFile,
  readPrivatePdf,
  removePrivatePdf,
  sourceKey,
  validatePdfBytes,
  writePrivatePdf,
  MAX_PDF_BYTES,
} from "./privatePdf";

const requireHere = createRequire(import.meta.url);
const requirePdf = createRequire(
  requireHere.resolve("pdfjs-dist/package.json")
);
const { createCanvas } = requirePdf("@napi-rs/canvas");
const validBytes = new TextEncoder().encode(
  "%PDF-1.7\noriginal test fixture"
).buffer;
const note = (id: string, number: number): Note => ({
  id,
  quote: `PDF page 1 · marker ${number}`,
  text: "私の考え — naïve café 😀 مرحبا",
  themes: ["voice"],
  at: encodePosition(0.25, 0.35),
  location: "PDF page 1",
  reference: "Chapter 3 · line 12",
});

beforeEach(() => {
  vi.stubGlobal("crypto", webcrypto);
  vi.stubGlobal("indexedDB", new IDBFactory());
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("private PDF validation and location encoding", () => {
  it("rejects renamed, empty, and oversized files", async () => {
    expect(() =>
      validatePdfBytes(new TextEncoder().encode("<script>bad</script>").buffer)
    ).toThrow(/header/);
    expect(() => validatePdfBytes(new ArrayBuffer(0))).toThrow(/40 MB/);
    expect(() => validatePdfBytes(new ArrayBuffer(MAX_PDF_BYTES + 1))).toThrow(
      /40 MB/
    );
    await expect(
      readPdfFile(new File([validBytes], "renamed.txt", { type: "text/plain" }))
    ).rejects.toThrow(/file type/);
    await expect(
      readPdfFile(
        new File(["<html>"], "renamed.pdf", { type: "application/pdf" })
      )
    ).rejects.toThrow(/header/);
    await expect(
      readPdfFile(
        new File([validBytes], "legal.pdf", { type: "application/pdf" })
      )
    ).resolves.toEqual(validBytes);
  });
  it("fingerprints exact bytes rather than names or PDF IDs", async () => {
    const a = await fingerprintPdf(validBytes);
    expect(a).toMatch(/^[a-f0-9]{64}$/);
    expect(await fingerprintPdf(validBytes.slice(0))).toBe(a);
    expect(
      await fingerprintPdf(new TextEncoder().encode("%PDF-1.7\nchanged").buffer)
    ).not.toBe(a);
    expect(sourceKey(a, 3)).toBe(`pdf:${a}:3`);
  });
  it("round-trips a normalized integer grid and rejects invalid coordinates", () => {
    for (const [x, y] of [
      [0, 0],
      [1, 1],
      [0.5, 0.5],
      [0.127, 0.934],
    ]) {
      const at = encodePosition(x, y);
      expect(Number.isInteger(at)).toBe(true);
      expect(decodePosition(at)).toEqual({ x, y });
    }
    expect(decodePosition(-1)).toEqual({ x: 0.5, y: 0.5 });
    expect(decodePosition(2.5)).toEqual({ x: 0.5, y: 0.5 });
    expect(decodePosition(undefined)).toEqual({ x: 0.5, y: 0.5 });
  });
  it("keeps marker numbers unique and stable after deleting the middle pin", () => {
    const pins = [note("a", 1), note("b", 2), note("c", 3)];
    const remaining = pins.filter(pin => pin.id !== "b");
    expect(remaining.map(markerLabel)).toEqual(["1", "3"]);
    expect(nextMarkerNumber(remaining)).toBe(4);
    expect(
      markerLabel({ id: "legacy-unique-id", quote: "Manually edited locator" })
    ).toBe("legacy-unique-id");
  });
});

describe("account-namespaced private browser storage", () => {
  it("restores only the matching account and replaces atomically within that account", async () => {
    const fingerprint = await fingerprintPdf(validBytes);
    await writePrivatePdf({
      accountKey: "student-a",
      name: "a.pdf",
      fingerprint,
      bytes: validBytes,
      originalGuide: false,
    });
    expect((await readPrivatePdf("student-a"))?.bytes).toEqual(validBytes);
    expect(await readPrivatePdf("student-b")).toBeUndefined();
    await writePrivatePdf({
      accountKey: "student-b",
      name: "b.pdf",
      fingerprint,
      bytes: validBytes,
      originalGuide: false,
    });
    await writePrivatePdf({
      accountKey: "student-a",
      name: "replacement.pdf",
      fingerprint,
      bytes: validBytes,
      originalGuide: false,
    });
    expect((await readPrivatePdf("student-a"))?.name).toBe("replacement.pdf");
    expect((await readPrivatePdf("student-b"))?.name).toBe("b.pdf");
    await removePrivatePdf("student-a");
    expect(await readPrivatePdf("student-a")).toBeUndefined();
    expect((await readPrivatePdf("student-b"))?.name).toBe("b.pdf");
  });
  it("reports unsupported storage and rejects an empty account namespace", async () => {
    await expect(
      writePrivatePdf({
        accountKey: "",
        name: "x",
        bytes: validBytes,
        fingerprint: "x",
        originalGuide: false,
      })
    ).rejects.toThrow(/private account/);
    vi.stubGlobal("indexedDB", undefined);
    await expect(readPrivatePdf("a")).rejects.toThrow(/unavailable/);
  });
});

describe("PDF generation, rendering and source-preserving export", () => {
  it("generates a deterministic copyright-cleared guide, not novel passages", async () => {
    const first = await createGuidePdf(),
      second = await createGuidePdf();
    expect(await fingerprintPdf(first)).toBe(await fingerprintPdf(second));
    const pdf = await PDFDocument.load(first);
    expect(pdf.getPageCount()).toBe(scenes.length);
    expect(pdf.getTitle()).toContain("Beyond the Page");
    expect(pdf.getTitle()).toContain("NOT the novel");
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = requirePdf.resolve(
      "pdfjs-dist/legacy/build/pdf.worker.mjs"
    );
    const loading = pdfjs.getDocument({
      data: new Uint8Array(first.slice(0)),
      useSystemFonts: true,
      standardFontDataUrl: requirePdf
        .resolve("pdfjs-dist/package.json")
        .replace(/package\.json$/, "standard_fonts/"),
    });
    try {
      const viewer = await loading.promise;
      for (let page = 1; page <= viewer.numPages; page++) {
        const source = await viewer.getPage(page);
        const items = (await source.getTextContent()).items;
        const text = items.map((item: any) => item.str).join(" ");
        expect(text).not.toContain("I have to admit this");
        expect(text).not.toContain('"No one"');
        expect(text).toContain("original study guide");
        expect(text).toContain("secondary critical arguments");
        for (const item of items as any[]) {
          if (item.str.trim())
            expect(item.transform[5]).toBeGreaterThanOrEqual(30);
        }
        for (const block of scenes[page - 1].blocks) {
          if (block.kind === "primary" && block.passage.length > 20) {
            expect(text).not.toContain(block.passage.replace(/\s+/g, " "));
          }
        }
      }
    } finally {
      await loading.destroy();
    }
    await writeFile(
      "/tmp/beyond-the-page-original-guide.pdf",
      new Uint8Array(first)
    );
  });
  it("scopes exports to exact fingerprint keys, not chapter, other PDF or gallery notes", () => {
    const groups = notesForDocument(
      {
        "chapter:1": [note("chapter", 1)],
        "pdf:abc:1": [note("mine", 3)],
        "pdf:other:1": [note("other", 1)],
        "pdf:abc:999": [note("invalid-page", 1)],
      },
      "abc",
      2
    );
    expect(groups).toHaveLength(1);
    expect(groups[0].notes.map(item => item.id)).toEqual(["mine"]);
  });
  it("renders with real PDF.js and exports every source page, stable markers, Unicode, and manual reference", async () => {
    const source = await PDFDocument.create();
    const first = source.addPage([420, 600]);
    first.drawText("AUTHORIZED ORIGINAL FIXTURE");
    const second = source.addPage([300, 500]);
    second.setRotation(degrees(90));
    second.drawText("WHOLE SECOND PAGE PRESERVED", { size: 10, x: 15, y: 200 });
    const action = source.context.obj({
      S: "JavaScript",
      JS: PDFHexString.fromText("app.alert('must not run')"),
    });
    source.catalog.set(
      PDFName.of("OpenAction"),
      source.context.register(action)
    );
    const bytes = (await source.save()).slice().buffer as ArrayBuffer;
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = requirePdf.resolve(
      "pdfjs-dist/legacy/build/pdf.worker.mjs"
    );
    const standardFontDataUrl = requirePdf
      .resolve("pdfjs-dist/package.json")
      .replace(/package\.json$/, "standard_fonts/");
    const loading = pdfjs.getDocument({
      data: new Uint8Array(bytes.slice(0)),
      enableXfa: false,
      useSystemFonts: true,
      standardFontDataUrl,
    });
    const viewer = await loading.promise;
    try {
      const page = await viewer.getPage(1);
      const text = (await page.getTextContent()).items
        .map((item: any) => item.str)
        .join(" ");
      expect(text).toContain("AUTHORIZED ORIGINAL FIXTURE");
      const viewport = page.getViewport({ scale: 1 });
      const canvas = createCanvas(viewport.width, viewport.height);
      await page.render({ canvas, viewport }).promise;
      const png = canvas.toBuffer("image/png");
      expect(png.byteLength).toBeGreaterThan(1000);
      await writeFile("/tmp/beyond-the-page-pdf-render-smoke.png", png);
      vi.stubGlobal("document", {
        createElement: () => createCanvas(1240, 1754),
      });
      const groups = [
        { page: 1, key: "pdf:fixture:1", notes: [note("n3", 3)] },
        {
          page: 2,
          key: "pdf:fixture:2",
          notes: [{ ...note("n7", 7), quote: "PDF page 2 · marker 7" }],
        },
      ];
      const result = await exportAnnotatedPdf(bytes, viewer, groups);
      await writeFile("/tmp/beyond-the-page-annotated-fixture.pdf", result);
      const exported = await PDFDocument.load(result);
      expect(exported.getPageCount()).toBeGreaterThan(2);
      expect(exported.getPage(0).getSize()).toEqual({
        width: 420,
        height: 600,
      });
      expect(exported.getPage(1).getSize()).toEqual({
        width: 300,
        height: 500,
      });
      expect(exported.getPage(1).getRotation().angle).toBe(90);
      expect(exported.catalog.has(PDFName.of("OpenAction"))).toBe(false);
      const annotation = exported.getPage(0).node.Annots()!.lookup(0, PDFDict);
      const contents = annotation
        .lookup(PDFName.of("Contents"), PDFHexString)
        .decodeText();
      expect(contents).toContain("marker 3");
      expect(contents).toContain("私の考え — naïve café 😀 مرحبا");
      expect(contents).toContain("Reference: Chapter 3 · line 12");
      expect(contents).toContain("Location: PDF page 1");
      const verification = pdfjs.getDocument({
        data: result.slice(),
        enableXfa: false,
        standardFontDataUrl,
      });
      const reloaded = await verification.promise;
      try {
        const retained = (
          await (await reloaded.getPage(2)).getTextContent()
        ).items
          .map((item: any) => item.str)
          .join(" ");
        expect(retained).toContain("WHOLE SECOND PAGE PRESERVED");
      } finally {
        await verification.destroy();
      }
    } finally {
      await loading.destroy();
    }
  }, 30_000);
});
