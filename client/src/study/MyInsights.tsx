import { useState } from "react";
import { PencilLine, LockKeyhole, BookOpen, Globe2 } from "lucide-react";
import type { Note, PrivatePassage } from "./catalog";
import { noteLocation } from "./notebookLocation";
import type { NoteMap } from "./useNotebook";

export function MyInsights({
  notes,
  passages,
  onEdit,
}: {
  notes: NoteMap;
  passages: PrivatePassage[];
  onEdit: (key: string, n: Note) => void;
}) {
  const [scope, setScope] = useState("all");
  const all = Object.entries(notes)
    .flatMap(([key, list]) => list.map(note => ({ key, note })))
    .reverse();
  const shown = all.filter(
    ({ note }) => scope === "all" || (note.visibility ?? "private") === scope
  );
  return (
    <section className="insight-archive">
      <div className="insight-head">
        <div>
          <div className="eyebrow">
            <PencilLine size={15} /> MY ANNOTATIONS
          </div>
          <h2>
            My insights <small>{all.length}</small>
          </h2>
        </div>
        <label>
          Show{" "}
          <select value={scope} onChange={e => setScope(e.target.value)}>
            <option value="all">All notes</option>
            <option value="private">Private</option>
            <option value="class">Class</option>
            <option value="public">Public</option>
          </select>
        </label>
      </div>
      {!shown.length ? (
        <p className="muted">
          {all.length
            ? "No notes with this visibility."
            : "Save a thought from the reader or pin a note on a PDF page. Your insights will appear here."}
        </p>
      ) : (
        <ul className="insight-list">
          {shown.map(({ key, note }) => {
            const scope = note.visibility ?? "private";
            const Icon =
              scope === "public"
                ? Globe2
                : scope === "class"
                  ? BookOpen
                  : LockKeyhole;
            return (
              <li key={note.id}>
                <div className="eyebrow">
                  {noteLocation(key, note, passages)}
                </div>
                <p>{note.text}</p>
                <div className="insight-foot">
                  <span>
                    <Icon size={13} />
                    {scope === "public"
                      ? "Public"
                      : scope === "class"
                        ? "Class only"
                        : "Private"}
                  </span>
                  <button
                    className="text-button"
                    onClick={() => onEdit(key, note)}
                  >
                    <PencilLine size={14} />
                    Edit note or visibility
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
