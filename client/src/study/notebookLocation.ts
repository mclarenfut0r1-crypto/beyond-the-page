import {
  chapterName,
  scenes,
  type Block,
  type Note,
  type PrivatePassage,
  type Scene,
} from "./catalog";

/** A reused offset must never attach saved text to a replacement card. */
export function noteCard(scene: Scene, note: Note): Block | undefined {
  if (!note.quote) return undefined;
  if (note.at !== undefined) {
    const block = scene.blocks[note.at];
    return block?.evidence === note.quote ? block : undefined;
  }
  const matches = scene.blocks.filter(block => block.evidence === note.quote);
  return matches.length === 1 ? matches[0] : undefined;
}

export function noteLocation(
  key: string,
  note: Note,
  passages: PrivatePassage[]
): string {
  if (key.startsWith("chapter:")) {
    const chapter = Number(key.slice(8));
    const scene = scenes.find(s => s.chapter === chapter);
    if (!scene) return "Chapter note · Saved text only";
    const block = noteCard(scene, note);
    return block
      ? `${chapterName(chapter)} · Card ${String(scene.blocks.indexOf(block) + 1).padStart(2, "0")} · ${block.locator}`
      : `${chapterName(chapter)} · Retired guide note · Saved text only`;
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
