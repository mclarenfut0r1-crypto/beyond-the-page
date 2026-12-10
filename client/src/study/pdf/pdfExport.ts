import {
  PDFDocument,
  PDFDict,
  PDFHexString,
  StandardFonts,
  rgb,
  degrees,
} from "pdf-lib";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { blockKind, scenes } from "../catalog";
import type { Note } from "../catalog";
import { decodePosition, markerLabel, sourceKey } from "./privatePdf";

const ascii = (text: string) =>
  text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/[^\x20-\x7e\n]/g, " ");

export async function createGuidePdf(): Promise<ArrayBuffer> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(
    "Beyond the Page original chapter guide notebook — NOT the novel"
  );
  pdf.setAuthor("Beyond the Page study guide");
  // Deterministic metadata makes the built-in guide's SHA-256 stable between sessions.
  pdf.setCreationDate(new Date("2026-01-01T00:00:00Z"));
  pdf.setModificationDate(new Date("2026-01-01T00:00:00Z"));
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  for (const scene of scenes) {
    const page = pdf.addPage([595.28, 841.89]);
    const ink = rgb(0.14, 0.14, 0.14);
    page.drawText("BEYOND THE PAGE / ORIGINAL STUDY NOTEBOOK", {
      x: 42,
      y: 792,
      size: 10,
      font: bold,
      color: rgb(0.7, 0.27, 0.1),
    });
    page.drawText(`Chapter ${scene.chapter}`, {
      x: 42,
      y: 750,
      size: 26,
      font: bold,
      color: ink,
    });
    let y = 722;
    const paragraph = (text: string, size = 12, strong = false) => {
      const font = strong ? bold : regular;
      let line = "";
      for (const word of ascii(text).split(/\s+/)) {
        const candidate = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(candidate, size) > 508 && line) {
          page.drawText(line, { x: 42, y, size, font, color: ink });
          y -= size * 1.5;
          line = word;
        } else line = candidate;
      }
      if (line) {
        page.drawText(line, { x: 42, y, size, font, color: ink });
        y -= size * 1.5;
      }
      y -= 12;
    };
    paragraph(scene.title, 16, true);
    paragraph(
      "This is an original study guide, NOT Chinua Achebe's novel. It contains study questions and writing space, not the novel's text.",
      10
    );
    paragraph(
      "Quotations, scene summaries and secondary critical arguments are labelled separately in the online guide. A summary or critical paraphrase is not Achebe's wording.",
      10
    );
    paragraph("Reading question", 12, true);
    // No catalog passage, evidence, model or quotation-bearing question is
    // copied into the trial PDF, regardless of chapter or card provenance.
    paragraph(
      "Choose a card in this chapter guide. Build a qualified interpretation using evidence from your own legal copy."
    );
    paragraph(
      "Three starting checkpoints / continue with the full card bank online",
      12,
      true
    );
    const startingCards = [
      ...new Map(scene.blocks.map(block => [blockKind(block), block])).values(),
    ];
    for (const block of scene.blocks) {
      if (startingCards.length >= 3) break;
      if (!startingCards.includes(block)) startingCards.push(block);
    }
    const checkpoints = startingCards.map(block => {
      const kind = blockKind(block);
      return kind === "critical-paraphrase"
        ? `${block.group}: identify the critic's argument and test it against a scene in your own copy. Attribute the argument to the critic.`
        : kind === "achebe-quotation"
          ? `${block.group}: find the passage in your own copy. Explain how its speaker and context qualify your interpretation.`
          : `${block.group}: use the chapter events to compare two readings. Check exact words in your own copy before analysing language.`;
    });
    checkpoints.forEach((item, i) => paragraph(`${i + 1}. ${item}`, 11));
    y = Math.min(y - 10, 345);
    page.drawText("Your thinking / evidence from your own legal copy", {
      x: 42,
      y,
      size: 11,
      font: bold,
      color: ink,
    });
    for (let ruleY = y - 27; ruleY > 60; ruleY -= 27)
      page.drawLine({
        start: { x: 42, y: ruleY },
        end: { x: 553, y: ruleY },
        thickness: 0.5,
        color: rgb(0.82, 0.82, 0.82),
      });
    page.drawText(
      `Original study notebook | Guide page ${pdf.getPageCount()}`,
      { x: 42, y: 30, size: 9, font: regular, color: ink }
    );
  }
  return (await pdf.save()).slice().buffer as ArrayBuffer;
}

export type PageNotes = { page: number; key: string; notes: Note[] };
export function notesForDocument(
  notes: Record<string, Note[]>,
  fingerprint: string,
  pageCount: number
): PageNotes[] {
  return Array.from({ length: pageCount }, (_, i) => ({
    page: i + 1,
    key: sourceKey(fingerprint, i + 1),
    notes: notes[sourceKey(fingerprint, i + 1)] ?? [],
  })).filter(group => group.notes.length);
}

// Avoid carrying executable actions into the download. Preserve all source pages and artwork.
function removeExecutableActions(pdf: PDFDocument) {
  for (const [, object] of pdf.context.enumerateIndirectObjects())
    sanitize(object);
  sanitize(pdf.catalog);
  function sanitize(object: unknown, seen = new Set<unknown>()) {
    if (!(object instanceof PDFDict) || seen.has(object)) return;
    seen.add(object);
    for (const [key, value] of object.entries()) {
      if (
        [
          "AA",
          "OpenAction",
          "JS",
          "JavaScript",
          "Launch",
          "RichMedia",
          "RichMediaContent",
          "RichMediaSettings",
        ].includes(key.asString().slice(1))
      )
        object.delete(key);
      else if (key.asString() === "/A") object.delete(key);
      else if (value instanceof PDFDict) sanitize(value, seen);
    }
  }
}

/** Canvas appendix keeps multilingual handwriting/notes legible without WinAnsi font failures.
 * PDF text annotations also store each complete note in UTF-16, for selectable/searchable contents
 * in readers supporting annotation panels. No network fonts or student data are requested.
 */
export async function exportAnnotatedPdf(
  bytes: ArrayBuffer,
  viewer: PDFDocumentProxy,
  groups: PageNotes[]
): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(bytes.slice(0));
  removeExecutableActions(pdf);
  const markerFont = await pdf.embedFont(StandardFonts.HelveticaBold);
  for (const group of groups) {
    const page = pdf.getPage(group.page - 1);
    const renderedPage = await viewer.getPage(group.page);
    const viewport = renderedPage.getViewport({ scale: 1 });
    for (const note of group.notes) {
      const { x, y } = decodePosition(note.at);
      const [px, py] = viewport.convertToPdfPoint(
        x * viewport.width,
        y * viewport.height
      );
      const label = markerLabel(note);
      const drawnLabel = ascii(label);
      const fontSize = Math.min(
        9,
        16 / Math.max(1, markerFont.widthOfTextAtSize(drawnLabel, 1))
      );
      page.drawCircle({
        x: px,
        y: py,
        size: 11,
        color: rgb(0.7, 0.27, 0.1),
        borderColor: rgb(1, 1, 1),
        borderWidth: 1,
      });
      page.drawText(drawnLabel, {
        x: px - markerFont.widthOfTextAtSize(drawnLabel, fontSize) / 2,
        y: py - fontSize / 3,
        size: fontSize,
        font: markerFont,
        color: rgb(1, 1, 1),
        rotate: degrees(page.getRotation().angle),
      });
      const annotation = pdf.context.obj({
        Type: "Annot",
        Subtype: "Text",
        Rect: [px - 11, py - 11, px + 11, py + 11],
        P: page.ref,
        Name: "Comment",
        C: [0.7, 0.27, 0.1],
        F: 4,
        T: PDFHexString.fromText("My Beyond the Page note"),
        Contents: PDFHexString.fromText(
          `PDF page ${group.page} · marker ${label}\n${note.quote}\n${note.location ? `Location: ${note.location}\n` : ""}${note.reference ? `Reference: ${note.reference}\n` : ""}${note.themes.join(", ")}\n${note.text}`
        ),
      });
      page.node.addAnnot(pdf.context.register(annotation));
    }
  }
  if (groups.length) await appendNoteSheets(pdf, groups);
  return pdf.save();
}

async function appendNoteSheets(pdf: PDFDocument, groups: PageNotes[]) {
  const canvas = document.createElement("canvas");
  canvas.width = 1240;
  canvas.height = 1754;
  const ctx = canvas.getContext("2d");
  if (!ctx)
    throw new Error("Your browser cannot create a legible note-sheet export.");
  let y = 0,
    sheet = 0;
  const flush = async () => {
    if (!sheet) return;
    const png = await pdf.embedPng(canvas.toDataURL("image/png"));
    const page = pdf.addPage([595.28, 841.89]);
    page.drawImage(png, { x: 0, y: 0, width: 595.28, height: 841.89 });
  };
  const newSheet = () => {
    sheet++;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#b3451a";
    ctx.font = "bold 38px system-ui, sans-serif";
    ctx.fillText("Beyond the Page / My private PDF notes", 80, 100);
    ctx.font = "24px system-ui, sans-serif";
    ctx.fillStyle = "#666666";
    ctx.fillText(
      `Annotation sheet ${sheet} · Source pages preserved before these sheets`,
      80,
      143
    );
    y = 220;
  };
  newSheet();
  const line = async (text: string, bold = false) => {
    if (y > 1620) {
      await flush();
      newSheet();
    }
    ctx.font = `${bold ? "bold " : ""}30px system-ui, sans-serif`;
    ctx.fillStyle = bold ? "#b3451a" : "#252525";
    ctx.fillText(text, 80, y);
    y += 44;
  };
  const paragraph = async (text: string, bold = false) => {
    // Wrap by grapheme, preserving emoji, combining marks, CJK and explicit line breaks.
    ctx.font = `${bold ? "bold " : ""}30px system-ui, sans-serif`;
    const segmenter =
      typeof Intl.Segmenter === "function"
        ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
        : null;
    for (const block of text.split(/\r?\n/)) {
      const chars = segmenter
        ? Array.from(segmenter.segment(block), item => item.segment)
        : Array.from(block);
      let current = "";
      for (const char of chars) {
        if (ctx.measureText(current + char).width > 1080 && current) {
          await line(current, bold);
          current = char;
        } else current += char;
      }
      await line(current, bold);
    }
  };
  for (const group of groups)
    for (const note of group.notes) {
      if (y > 1400) {
        await flush();
        newSheet();
      }
      await paragraph(
        `PDF page ${group.page} · marker ${markerLabel(note)}`,
        true
      );
      if (note.quote) await paragraph(note.quote);
      if (note.location) await paragraph(`Location: ${note.location}`);
      if (note.reference) await paragraph(`Reference: ${note.reference}`);
      if (note.themes.length)
        await paragraph(`Themes: ${note.themes.join(", ")}`);
      await paragraph(note.text || "(No note text yet)");
      y += 35;
    }
  await flush();
}

export function downloadPdf(data: ArrayBuffer | Uint8Array, filename: string) {
  const copy =
    data instanceof Uint8Array
      ? (data.slice().buffer as ArrayBuffer)
      : data.slice(0);
  const url = URL.createObjectURL(
    new Blob([copy], { type: "application/pdf" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
