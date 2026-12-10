import { useClassroom } from "./classroom/session";
import {
  BookOpen,
  Check,
  ChevronDown,
  FilePlus2,
  Highlighter,
  NotebookPen,
  PencilLine,
  Plus,
  Printer,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import {
  chapterName,
  blockKind,
  scenes,
  splitPassage,
  themes,
  themeIds,
  type Discussion,
  type Note,
  type PrivatePassage,
  type Theme,
} from "./catalog";
import { Sheet, Tag } from "./ui";
import { sourceLabels } from "@shared/study";
import { noteCard, noteLocation } from "./notebookLocation";

type WorkspaceProps = {
  passages: PrivatePassage[];
  notes: Record<string, Note[]>;
  onSave: (p: PrivatePassage) => void;
  onDelete: (p: PrivatePassage) => void;
  onRemoveNote: (key: string, id: string) => void;
  onNote: (
    key: string,
    quote: string,
    ids: Theme[],
    at?: number,
    note?: Note
  ) => void;
  onTutor: (d: Discussion) => void;
  onChapter: (n: number) => void;
  storageError: boolean;
  selected: string;
  setSelected: (id: string) => void;
};
export function SourceNotes({
  list,
  onEdit,
  onRemove,
  label,
}: {
  list: Note[];
  onEdit: (n: Note) => void;
  onRemove: (n: Note) => void;
  label?: (n: Note) => string;
}) {
  return (
    <div className="note-list">
      {list.map(note => (
        <article className="saved-note" key={note.id}>
          {label && <p className="eyebrow">{label(note)}</p>}
          <div className="saved-note-head">
            <blockquote>{note.quote}</blockquote>
            <button
              className="icon-button"
              aria-label="Edit note"
              onClick={() => onEdit(note)}
            >
              <PencilLine size={16} />
            </button>
            <button
              className="icon-button delete"
              aria-label="Delete note"
              onClick={() => onRemove(note)}
            >
              <Trash2 size={16} />
            </button>
          </div>
          <div className="tags">
            {note.themes.map(t => (
              <Tag id={t} key={t} />
            ))}
          </div>
          <p>{note.text}</p>
        </article>
      ))}
    </div>
  );
}

export function Workspace({
  passages,
  notes,
  onSave,
  onDelete,
  onRemoveNote,
  onNote,
  onTutor,
  onChapter,
  storageError,
  selected,
  setSelected,
}: WorkspaceProps) {
  const current = passages.find(p => p.id === selected) ?? passages[0];
  const [edit, setEdit] = useState<PrivatePassage | null>(null);
  const [confirm, setConfirm] = useState<PrivatePassage | null>(null);
  const [remove, setRemove] = useState<{ key: string; note: Note } | null>(
    null
  );
  const [focus, setFocus] = useState<{
    quote: string;
    at: number;
    index: number;
  } | null>(null);
  const currentKey = current ? `passage:${current.id}` : "";
  const currentNotes = notes[currentKey] ?? [];
  const chunks = current ? splitPassage(current.text) : [];
  const savedChapters = scenes
    .map(s => ({ s, list: notes[`chapter:${s.chapter}`] || [] }))
    .filter(({ list }) => list.length);
  const discussion = (
    p: PrivatePassage,
    index: number,
    quote: string,
    at: number
  ) => {
    const around = chunks
      .slice(Math.max(0, index - 1), index + 2)
      .map(c => c.text)
      .join("\n\n");
    onTutor({
      title: p.title,
      kind: "student-extract",
      passage: around,
      evidence: quote,
      notebook: { key: `passage:${p.id}`, at },
      context: `Group ${index + 1}. Source: ${p.meta || "not supplied"}. Work from the extract without guessing the missing context.`,
      prompt:
        "Read this extract as a 0408 Paper 3 Section A task. Choose a short quotation and compare two defensible interpretations. Explain how the surrounding sentences change its effect.",
    });
  };
  function capture(node: HTMLParagraphElement, start: number, index: number) {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    if (
      !node.contains(range.startContainer) ||
      !node.contains(range.endContainer)
    )
      return;
    const q = sel.toString();
    if (!q.trim()) return;
    const pre = document.createRange();
    pre.selectNodeContents(node);
    pre.setEnd(range.startContainer, range.startOffset);
    setFocus({
      quote: q.trim().slice(0, 1450),
      at: start + pre.toString().length + q.length - q.trimStart().length,
      index,
    });
  }
  function painted(text: string, start: number) {
    const ranges = currentNotes
      .flatMap(n =>
        typeof n.at === "number" &&
        n.at >= start &&
        n.at + n.quote.length <= start + text.length &&
        text.slice(n.at - start, n.at - start + n.quote.length) === n.quote
          ? [{ n, from: n.at - start, to: n.at - start + n.quote.length }]
          : []
      )
      .sort((a, b) => a.from - b.from || b.to - a.to);
    const parts: React.ReactNode[] = [];
    let head = 0;
    for (const { n, from, to } of ranges) {
      if (from < head) continue;
      if (from > head) parts.push(text.slice(head, from));
      parts.push(
        <mark
          key={n.id}
          style={{ background: themes[n.themes[0] || "voice"].light }}
          title={n.themes.map(t => themes[t].en).join(" · ")}
        >
          {text.slice(from, to)}
        </mark>
      );
      head = to;
    }
    return [...parts, text.slice(head)];
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!edit || !edit.title.trim() || !edit.text.trim()) return;
    onSave({
      ...edit,
      title: edit.title.trim(),
      meta: edit.meta.trim(),
      text: edit.text.trim(),
    });
    setEdit(null);
    setFocus(null);
  }
  return (
    <div className="workspace page-card">
      <div className="reader-top">
        <div>
          <div className="eyebrow">
            <NotebookPen size={15} /> READING NOTEBOOK
          </div>
          <h2>Extracts &amp; chapter notes</h2>
          <p>
            Study short passages alongside your chapter notes. Imported extracts
            stay in this browser.
          </p>
        </div>
        <div className="button-set">
          <button
            className="button outline"
            disabled={!passages.length && !savedChapters.length}
            onClick={() => window.print()}
          >
            <Printer size={16} /> Print / PDF
          </button>
          <button
            className="button primary"
            onClick={() =>
              setEdit({
                id: crypto.randomUUID(),
                title: "",
                meta: "",
                text: "",
              })
            }
          >
            <Plus size={17} /> Import an extract
          </button>
        </div>
      </div>
      {storageError && (
        <p className="error" role="alert">
          This browser could not save your changes. Print or copy them before
          leaving.
        </p>
      )}
      {!current ? (
        <div className="empty workspace-empty">
          <FilePlus2 size={34} />
          <h2>Start with a short extract</h2>
          <p>
            Paste an English extract you have permission to use. The site keeps
            your paragraphs and groups the text into two or three sentences
            where possible. Annotate a group or discuss it with the tutor.
          </p>
          <button
            className="button primary"
            onClick={() =>
              setEdit({
                id: crypto.randomUUID(),
                title: "",
                meta: "",
                text: "",
              })
            }
          >
            <Plus size={17} /> Add a private extract
          </button>
        </div>
      ) : (
        <>
          <div className="workspace-toolbar">
            <label>
              Extract{" "}
              <select
                value={current.id}
                onChange={e => {
                  setSelected(e.target.value);
                  setFocus(null);
                }}
              >
                {passages.map(p => (
                  <option value={p.id} key={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </label>
            <div className="button-set">
              <button
                className="button outline"
                onClick={() => setEdit(current)}
              >
                <PencilLine size={16} /> Edit text
              </button>
              <button
                className="icon-button delete"
                aria-label="Remove extract"
                onClick={() => setConfirm(current)}
              >
                <Trash2 size={17} />
              </button>
            </div>
          </div>
          <div className="import-caption">
            <p>
              <strong>{current.title}</strong>
              {current.meta && ` · ${current.meta}`}
            </p>
            <small>
              Select a short phrase and choose Highlight selection, or add a
              note to the whole group.
            </small>
          </div>
          {chunks.map((chunk, i) => (
            <article
              className="personal-chunk"
              key={`${current.id}:${chunk.start}`}
            >
              <div className="eyebrow">
                {String(i + 1).padStart(2, "0")} /{" "}
                {String(chunks.length).padStart(2, "0")} · Imported extract
              </div>
              <p
                className="passage-text"
                lang="en"
                onPointerUp={e => capture(e.currentTarget, chunk.start, i)}
                onTouchEnd={e => {
                  const node = e.currentTarget;
                  window.setTimeout(() => capture(node, chunk.start, i), 250);
                }}
                onKeyUp={e => capture(e.currentTarget, chunk.start, i)}
                tabIndex={0}
              >
                {painted(chunk.text, chunk.start)}
              </p>
              <div className="button-set">
                {focus?.index === i && (
                  <button
                    className="button primary"
                    onClick={() => {
                      onNote(currentKey, focus.quote, [], focus.at);
                      setFocus(null);
                    }}
                  >
                    <Highlighter size={16} /> Highlight selection
                  </button>
                )}
                <button
                  className="button outline"
                  onClick={() =>
                    onNote(
                      currentKey,
                      chunk.text.slice(0, 1450),
                      [],
                      chunk.start
                    )
                  }
                >
                  <NotebookPen size={16} /> Annotate this group
                </button>
                <button
                  className="button outline"
                  onClick={() =>
                    discussion(
                      current,
                      i,
                      focus?.index === i
                        ? focus.quote
                        : chunk.text.slice(0, 1450),
                      focus?.index === i ? focus.at : chunk.start
                    )
                  }
                >
                  <Sparkles size={16} /> Discuss this group with AI
                </button>
              </div>
            </article>
          ))}
          <details
            className="paper-details"
            open={currentNotes.length > 0 ? true : undefined}
          >
            <summary>
              <NotebookPen size={17} /> Notes on this extract{" "}
              <span>{currentNotes.length}</span>
              <ChevronDown size={16} />
            </summary>
            {currentNotes.length ? (
              <SourceNotes
                list={currentNotes}
                onEdit={n => onNote(currentKey, n.quote, n.themes, n.at, n)}
                onRemove={note => setRemove({ key: currentKey, note })}
              />
            ) : (
              <p className="muted">
                No notes yet. Choose a short phrase that supports your reading.
              </p>
            )}
          </details>
        </>
      )}
      <details open className="paper-details">
        <summary>
          <BookOpen size={17} /> Chapter notes{" "}
          <span>
            {savedChapters.reduce((sum, s) => sum + s.list.length, 0)}
          </span>
          <ChevronDown size={16} />
        </summary>
        {savedChapters.map(({ s, list }) => (
          <section key={s.chapter}>
            <div className="notebook-chapter">
              <strong>
                {chapterName(s.chapter)} · {s.title}
              </strong>
              <button
                className="text-button"
                onClick={() => onChapter(s.chapter)}
              >
                Back to chapter
              </button>
            </div>
            <SourceNotes
              list={list}
              label={n => {
                const block = noteCard(s, n);
                return `${block ? sourceLabels[blockKind(block)] : "Retired guide note · Saved text only"} · ${noteLocation(`chapter:${s.chapter}`, n, passages)}`;
              }}
              onEdit={n =>
                onNote(`chapter:${s.chapter}`, n.quote, n.themes, n.at, n)
              }
              onRemove={note =>
                setRemove({ key: `chapter:${s.chapter}`, note })
              }
            />
          </section>
        ))}
        {!savedChapters.length && (
          <p className="muted">
            In Close Reading, select a blue highlight, then choose Add my note.
          </p>
        )}
      </details>
      <div className="print-only notebook-print">
        <h1>A Man of the People | My Reading Notes</h1>
        <p>Cambridge IGCSE World Literature (0408) · Paper 3</p>
        {passages.map(p => (
          <section key={p.id}>
            <h2>{p.title}</h2>
            <p>{p.meta}</p>
            <div className="printed-text">{p.text}</div>
            {(notes[`passage:${p.id}`] ?? []).map(n => (
              <div className="print-note" key={n.id}>
                <strong>{n.quote}</strong>
                <div>{n.themes.map(t => themes[t].en).join(" · ")}</div>
                <p>{n.text}</p>
              </div>
            ))}
          </section>
        ))}
        {savedChapters.map(({ s, list }) => (
          <section key={s.chapter}>
            <h2>
              {chapterName(s.chapter)} · {s.title}
            </h2>
            {list.map(n => (
              <div className="print-note" key={n.id}>
                <div>
                  {noteCard(s, n)
                    ? sourceLabels[blockKind(noteCard(s, n)!)]
                    : "Retired guide note · Saved text only"}
                </div>
                <strong>{n.quote}</strong>
                <p>{noteLocation(`chapter:${s.chapter}`, n, passages)}</p>
                {(noteCard(s, n)?.sources ?? []).map((source, i) => (
                  <p key={i}>
                    {source.author}, {source.title} · {source.locator} ·{" "}
                    {source.url} · {source.support}
                  </p>
                ))}
                <div>{n.themes.map(t => themes[t].en).join(" · ")}</div>
                <p>{n.text}</p>
              </div>
            ))}
          </section>
        ))}
      </div>
      {edit && (
        <Sheet
          title={
            passages.some(p => p.id === edit.id)
              ? "Edit this extract"
              : "Import your own extract"
          }
          description="Add only text you have permission to use. The site does not send it to AI automatically."
          onClose={() => setEdit(null)}
          wide
        >
          <form className="field-form" onSubmit={submit}>
            <label>
              Extract title
              <input
                autoFocus
                placeholder="e.g. Chapter 3 · The minister’s house"
                maxLength={100}
                required
                value={edit.title}
                onChange={e => setEdit({ ...edit, title: e.target.value })}
              />
            </label>
            <label>
              Chapter, page or edition (optional)
              <input
                placeholder="e.g. Penguin Books edition, Chapter 3"
                maxLength={180}
                value={edit.meta}
                onChange={e => setEdit({ ...edit, meta: e.target.value })}
              />
            </label>
            <label>
              English text
              <textarea
                rows={8}
                placeholder="Paste the English extract here…"
                maxLength={20000}
                required
                value={edit.text}
                onChange={e => setEdit({ ...edit, text: e.target.value })}
              />
            </label>
            <div className="form-foot">
              <span className="fine-print">
                {edit.text.length.toLocaleString()} / 20,000 characters
              </span>
              <button
                className="button primary"
                disabled={!edit.title.trim() || !edit.text.trim()}
              >
                <Check size={16} /> Save extract
              </button>
            </div>
          </form>
        </Sheet>
      )}
      {confirm && (
        <Sheet
          title="Remove this extract?"
          description="This also deletes your notes on this extract, including any insights you have shared."
          onClose={() => setConfirm(null)}
        >
          <div className="form-foot">
            <button className="button outline" onClick={() => setConfirm(null)}>
              Cancel
            </button>
            <button
              className="button danger"
              onClick={() => {
                onDelete(confirm);
                setConfirm(null);
                setFocus(null);
              }}
            >
              Remove extract
            </button>
          </div>
        </Sheet>
      )}
      {remove && (
        <Sheet
          title="Delete this note?"
          description="Your other notes and extracts will stay as they are."
          onClose={() => setRemove(null)}
        >
          <div className="form-foot">
            <button className="button outline" onClick={() => setRemove(null)}>
              Cancel
            </button>
            <button
              className="button danger"
              onClick={() => {
                onRemoveNote(remove.key, remove.note.id);
                setRemove(null);
              }}
            >
              Delete note
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

export function NoteEditor({
  note,
  sourceKey,
  location,
  onClose,
  onSave,
}: {
  note: Note;
  sourceKey: string;
  location: string;
  onClose: () => void;
  onSave: (n: Note) => Promise<void>;
}) {
  const [draft, setDraft] = useState(note.text);
  const [tags, setTags] = useState(note.themes);
  const { user, classes } = useClassroom();
  const [visibility, setVisibility] = useState<NonNullable<Note["visibility"]>>(
    note.visibility ?? "private"
  );
  const [classId, setClassId] = useState(String(note.classId ?? ""));
  const [reference, setReference] = useState(note.reference ?? "");
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState("");
  const [id] = useState(() => note.id || crypto.randomUUID());
  return (
    <Sheet
      title={note.id ? "Edit your note" : "Write a note"}
      description="Explain how the evidence supports your reading. What could someone read differently?"
      onClose={() => {
        if (!pending) onClose();
      }}
    >
      <form
        className="field-form"
        onSubmit={async e => {
          e.preventDefault();
          if (!draft.trim() || pending || (visibility === "class" && !classId))
            return;
          setPending(true);
          setProblem("");
          try {
            await onSave({
              ...note,
              id,
              text: draft.trim(),
              themes: tags,
              visibility,
              classId: visibility === "class" ? Number(classId) : null,
              reference: reference.trim(),
            });
          } catch (err) {
            setProblem(
              err instanceof Error
                ? err.message
                : "Your note was not saved. Keep your text and try again."
            );
          } finally {
            setPending(false);
          }
        }}
      >
        <p className="eyebrow">{location}</p>
        {sourceKey.startsWith("pdf:") && (
          <label>
            Chapter or line in your edition (optional)
            <input
              maxLength={72}
              value={reference}
              placeholder="e.g. Chapter 2, lines 8–10"
              onChange={e => setReference(e.target.value)}
            />
          </label>
        )}
        <blockquote className="note-quote" lang="en">
          {note.quote}
        </blockquote>
        <div>
          <label>Themes (choose any)</label>
          <div className="tags">
            {themeIds.map(t => (
              <Tag
                key={t}
                id={t}
                pressed={tags.includes(t)}
                onClick={() =>
                  setTags(
                    tags.includes(t) ? tags.filter(x => x !== t) : [...tags, t]
                  )
                }
              />
            ))}
          </div>
        </div>
        <label>
          My analysis
          <textarea
            autoFocus
            rows={6}
            maxLength={3500}
            value={draft}
            required
            onChange={e => setDraft(e.target.value)}
            placeholder="AO1: Which detail supports your idea? AO2 / AO3: How does it change the reader’s judgement?"
          />
        </label>
        <fieldset className="note-audience">
          <legend>Who can read this insight?</legend>
          {user ? (
            <>
              <label>
                Visibility
                <select
                  value={visibility}
                  onChange={e =>
                    setVisibility(e.target.value as typeof visibility)
                  }
                >
                  <option value="private">Private — only me</option>
                  <option value="class" disabled={!classes.length}>
                    My class — members only
                  </option>
                  <option value="public">
                    Public — anyone with site access
                  </option>
                </select>
              </label>
              {visibility === "class" && (
                <label>
                  Share with class
                  <select
                    value={classId}
                    required
                    onChange={e => setClassId(e.target.value)}
                  >
                    <option value="">Choose a class</option>
                    {classes.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <p>
                {visibility === "private"
                  ? "Your teacher and classmates cannot see this note."
                  : visibility === "public"
                    ? "Publishing shows your display name, note and location in the public notebook gallery. Your source PDF and selected extract are not included."
                    : "Only members of the selected class see your name, note and location. Your source PDF and selected extract are not included."}
              </p>
            </>
          ) : (
            <p>
              Private on this browser. Sign in through Classroom to keep new
              notes in your account or share an insight.
            </p>
          )}
        </fieldset>
        {problem && (
          <p role="alert" className="error">
            {problem}
          </p>
        )}
        <div className="form-foot">
          <button
            className="button primary"
            disabled={
              pending || !draft.trim() || (visibility === "class" && !classId)
            }
          >
            <Check size={16} />
            {pending
              ? "Saving…"
              : visibility === "public"
                ? "Publish note"
                : visibility === "class"
                  ? "Save & share with class"
                  : "Save private note"}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
