import { chapterName, scenes, type Note, type PrivatePassage } from "./catalog";

export function noteLocation(
  key: string,
  note: Note,
  passages: PrivatePassage[]
): string {
  if (key.startsWith("chapter:")) {
    const chapter = Number(key.slice(8));
    const scene = scenes.find(s => s.chapter === chapter);
    if (!scene) return "Chapter note";
    const at =
      note.at !== undefined && scene.blocks[note.at]?.evidence === note.quote
        ? note.at
        : scene.blocks.findIndex(b => b.evidence === note.quote);
    return `${chapterName(chapter)}${at >= 0 ? ` · Guide line ${String(at + 1).padStart(2, "0")}` : ""}`;
  }
  if (key.startsWith("pdf:")) {
    const page = Number(key.split(":").at(-1));
    const ref = note.reference?.trim();
    return `${Number.isInteger(page) && page > 0 ? `PDF page ${page}` : "PDF note"}${ref ? ` · ${ref}` : ""}`;
  }
  const p = passages.find(item => key === `passage:${item.id}`);
  if (!p) return note.location || "Imported extract";
  const line =
    note.at === undefined ||
    p.text.slice(note.at, note.at + note.quote.length) !== note.quote
      ? null
      : p.text.slice(0, note.at).split(/\r\n|\r|\n/).length;
  return `${p.title.slice(0, 90)}${line ? ` · Extract line ${line}` : ""}`;
}

/** Retain a valid anchor; after edits only re-anchor when the quoted detail is unique. */
export function reanchorNote(note: Note, passage: PrivatePassage): Note {
  let at = note.at;
  if (
    typeof at !== "number" ||
    passage.text.slice(at, at + note.quote.length) !== note.quote
  ) {
    const first = note.quote ? passage.text.indexOf(note.quote) : -1;
    at =
      first >= 0 && passage.text.indexOf(note.quote, first + 1) === -1
        ? first
        : undefined;
  }
  const next = { ...note, at };
  return {
    ...next,
    location: noteLocation(`passage:${passage.id}`, next, [passage]),
  };
}
