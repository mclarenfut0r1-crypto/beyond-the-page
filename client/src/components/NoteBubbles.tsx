import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, Bookmark, MessageCircle, X } from "lucide-react";
import "./note-bubbles.css";

export type StudyNoteSavedDetail = {
  id: string;
  text: string;
  quote: string;
  location: string;
};

type BubbleState = { notes: StudyNoteSavedDetail[]; queue: string[] };

function isSavedNote(value: unknown): value is StudyNoteSavedDetail {
  if (!value || typeof value !== "object") return false;
  const note = value as Record<string, unknown>;
  return (
    ["id", "text", "quote", "location"].every(
      key => typeof note[key] === "string"
    ) && Boolean((note.id as string).trim())
  );
}

/** Mount once in the signed-in study view. Notes stay in memory: no network,
 * persistence, cross-tab channels, or event rebroadcasts. The save owner emits
 * study-note-saved only after saving their own note successfully. */
export function NoteBubbles() {
  const [{ notes, queue }, setBubbles] = useState<BubbleState>({
    notes: [],
    queue: [],
  });
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const dock = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const panelTitle = useRef<HTMLHeadingElement>(null);
  const activeId = queue[0];
  const active = notes.find(note => note.id === activeId);
  const latestDocked = notes.filter(note => !queue.includes(note.id)).at(-1);
  const selected = notes.find(note => note.id === selectedId);

  useEffect(() => {
    const seen = new WeakSet<Event>();
    const receive = (event: Event) => {
      // A bubbling document event also reaches window; process it only once.
      if (seen.has(event)) return;
      seen.add(event);
      const detail: unknown = (event as CustomEvent<unknown>).detail;
      if (!isSavedNote(detail)) return;
      // Copy only the agreed fields; never retain arbitrary event metadata.
      const note = {
        id: detail.id,
        text: detail.text,
        quote: detail.quote,
        location: detail.location,
      };
      setBubbles(current => {
        const exists = current.notes.some(item => item.id === note.id);
        return {
          notes: exists
            ? current.notes.map(item => (item.id === note.id ? note : item))
            : [...current.notes, note],
          queue: exists ? current.queue : [...current.queue, note.id],
        };
      });
      setAnnouncement("Your note is saved. Open Saved notes to read it.");
    };
    const forget = (event: Event) => {
      const id = (event as CustomEvent).detail?.id;
      if (typeof id !== "string") return;
      setBubbles(current => ({
        notes: current.notes.filter(n => n.id !== id),
        queue: current.queue.filter(key => key !== id),
      }));
      setSelectedId(null);
      setOpen(false);
    };
    window.addEventListener("study-note-removed", forget);
    window.addEventListener("study-note-saved", receive);
    document.addEventListener("study-note-saved", receive, true);
    return () => {
      window.removeEventListener("study-note-removed", forget);
      window.removeEventListener("study-note-saved", receive);
      document.removeEventListener("study-note-saved", receive, true);
    };
  }, []);

  useEffect(() => {
    if (!activeId || paused || open) return;
    // The timeout also docks notes when animations are disabled or unavailable.
    const timer = window.setTimeout(() => {
      setBubbles(current => ({
        ...current,
        queue: current.queue.filter(id => id !== activeId),
      }));
    }, 5600);
    return () => window.clearTimeout(timer);
  }, [activeId, paused, open]);

  useEffect(() => {
    if (open) panelTitle.current?.focus();
  }, [selectedId, open]);

  function reveal(id: string | null, trigger: HTMLButtonElement) {
    opener.current = trigger;
    setSelectedId(id);
    setOpen(true);
  }

  return (
    <>
      <span
        className="note-bubbles__sr"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {announcement}
      </span>
      {notes.length > 0 && (
        <aside className="note-bubbles" aria-label="Recently saved notes">
          {active && (
            <button
              key={active.id}
              type="button"
              className={`note-bubbles__orb note-bubbles__orb--rising${paused || open ? " note-bubbles__orb--paused" : ""}`}
              aria-label="Open your newly saved note"
              aria-haspopup="dialog"
              onClick={event => reveal(active.id, event.currentTarget)}
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
              onFocus={() => setPaused(true)}
              onBlur={() => setPaused(false)}
            >
              <MessageCircle size={21} aria-hidden="true" />
              <span className="note-bubbles__orb-caption">Saved</span>
            </button>
          )}
          {latestDocked && (
            <button
              type="button"
              className="note-bubbles__orb note-bubbles__orb--docked"
              aria-label="Open your most recently docked note"
              aria-haspopup="dialog"
              onClick={event => reveal(latestDocked.id, event.currentTarget)}
            >
              <MessageCircle size={20} aria-hidden="true" />
            </button>
          )}
          <button
            ref={dock}
            type="button"
            className="note-bubbles__dock"
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-label={`Open your ${notes.length} saved ${notes.length === 1 ? "note" : "notes"}`}
            onClick={event => reveal(null, event.currentTarget)}
          >
            <Bookmark size={17} aria-hidden="true" /> <span>Saved notes</span>
            <span className="note-bubbles__count">{notes.length}</span>
          </button>
        </aside>
      )}
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="note-bubbles__overlay" />
          <Dialog.Content
            className="note-bubbles__panel"
            onOpenAutoFocus={event => {
              event.preventDefault();
              panelTitle.current?.focus();
            }}
            onCloseAutoFocus={event => {
              event.preventDefault();
              (opener.current?.isConnected
                ? opener.current
                : dock.current
              )?.focus();
            }}
          >
            <span className="note-bubbles__eyebrow">
              YOUR NOTEBOOK · THIS SESSION
            </span>
            <Dialog.Title
              ref={panelTitle}
              tabIndex={-1}
              className="note-bubbles__title"
            >
              {selected ? "Your saved insight" : "Your saved notes"}
            </Dialog.Title>
            <Dialog.Description className="note-bubbles__description">
              Only notes saved in this study session appear here. Nothing is
              shared from this view.
            </Dialog.Description>
            <Dialog.Close
              className="note-bubbles__close"
              aria-label="Close saved notes"
            >
              <X size={20} aria-hidden="true" />
            </Dialog.Close>
            <div className="note-bubbles__scroll">
              {selected ? (
                <article className="note-bubbles__detail">
                  <button
                    type="button"
                    className="note-bubbles__back"
                    onClick={() => setSelectedId(null)}
                  >
                    <ArrowLeft size={16} aria-hidden="true" /> All saved notes
                  </button>
                  <h3>Your note</h3>
                  <p>{selected.text || "No note text supplied."}</p>
                  <h3>Selected detail or page marker</h3>
                  <blockquote>
                    {selected.quote || "No quotation supplied."}
                  </blockquote>
                  <h3>Source locator</h3>
                  <p className="note-bubbles__location">
                    {selected.location || "No source locator supplied."}
                  </p>
                </article>
              ) : (
                <ol className="note-bubbles__list">
                  {[...notes].reverse().map((note, index) => (
                    <li key={note.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(note.id)}
                        aria-label={`Read saved note ${notes.length - index}: ${note.location || "source not supplied"}`}
                      >
                        <span className="note-bubbles__preview">
                          {note.text || "Untitled note"}
                        </span>
                        <small>{note.location || "Source not supplied"}</small>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
