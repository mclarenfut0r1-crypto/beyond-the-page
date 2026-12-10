import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import type {
  PDFDocumentLoadingTask,
  PDFDocumentProxy,
  RenderTask,
} from "pdfjs-dist";
import {
  ArrowLeft,
  ArrowRight,
  Download,
  FileUp,
  LockKeyhole,
  MapPin,
  Minus,
  Plus,
  Trash2,
  BookOpen,
  LoaderCircle,
  X,
} from "lucide-react";
import { themes, themeIds, type Note, type Theme } from "../catalog";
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
  type StoredPdf,
} from "./privatePdf";
import {
  createGuidePdf,
  downloadPdf,
  exportAnnotatedPdf,
  notesForDocument,
} from "./pdfExport";
import { loadPdf } from "./pdfRenderer";
import "./pdfDesk.css";

export type PdfDeskProps = {
  notes: Record<string, Note[]>;
  onNote: (
    key: string,
    quote: string,
    tags: Theme[],
    at?: number,
    note?: Note
  ) => void;
  onRemoveNote: (key: string, id: string) => void;
  accountKey: string;
};
type OpenPdf = { source: StoredPdf; document: PDFDocumentProxy };
const message = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "The PDF could not be opened. Please choose a different file.";

export function PdfDesk({
  notes,
  onNote,
  onRemoveNote,
  accountKey,
}: PdfDeskProps) {
  const [opened, setOpened] = useState<OpenPdf | null>(null);
  const [page, setPage] = useState(1);
  const [pageInput, setPageInput] = useState("1");
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(640);
  const [size, setSize] = useState({ width: 600, height: 800 });
  const [position, setPosition] = useState({ x: 0.5, y: 0.5 });
  const [label, setLabel] = useState("");
  const [tags, setTags] = useState<Theme[]>([]);
  const [busy, setBusy] = useState("");
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const generation = useRef(0);
  const currentAccount = useRef(accountKey);
  currentAccount.current = accountKey;
  const loadingTasks = useRef(new Set<PDFDocumentLoadingTask>());
  const documentRef = useRef<PDFDocumentProxy | null>(null);
  const scoped = opened?.source.accountKey === accountKey ? opened : null;
  const key = scoped ? sourceKey(scoped.source.fingerprint, page) : "";
  const pageNotes = scoped ? (notes[key] ?? []) : [];
  const allGroups = scoped
    ? notesForDocument(
        notes,
        scoped.source.fingerprint,
        scoped.document.numPages
      )
    : [];
  const noteCount = allGroups.reduce(
    (sum, group) => sum + group.notes.length,
    0
  );

  async function parse(bytes: ArrayBuffer) {
    const task = loadPdf(bytes);
    loadingTasks.current.add(task);
    let passwordProtected = false;
    const timer = setTimeout(() => void task.destroy(), 60_000);
    task.onPassword = () => {
      passwordProtected = true;
      void task.destroy();
    };
    try {
      const doc = await task.promise;
      if (doc.numPages > 3000) {
        await doc.loadingTask.destroy();
        throw new Error(
          "This PDF has more than 3,000 pages. Choose a smaller document."
        );
      }
      // Validate a first page before replacing the existing private document.
      await doc.getPage(1);
      return doc;
    } catch (e) {
      await task.destroy();
      if (passwordProtected)
        throw new Error(
          "Password-protected PDFs are not supported. Open a lawfully unlocked personal copy instead."
        );
      if (e instanceof Error && /password/i.test(e.message))
        throw new Error(
          "This PDF is encrypted. Choose an unlocked personal legal copy."
        );
      throw e;
    } finally {
      clearTimeout(timer);
      loadingTasks.current.delete(task);
    }
  }

  useEffect(() => {
    const token = ++generation.current;
    setOpened(null);
    setBusy(accountKey ? "Restoring private desk…" : "");
    setError("");
    setStatus("");
    setPage(1);
    setPageInput("1");
    setPosition({ x: 0.5, y: 0.5 });
    setActiveId(null);
    setLabel("");
    setTags([]);
    void documentRef.current?.loadingTask.destroy();
    documentRef.current = null;
    for (const task of loadingTasks.current) void task.destroy();
    if (accountKey)
      void (async () => {
        try {
          const stored = await readPrivatePdf(accountKey);
          if (!stored || token !== generation.current) return;
          validatePdfBytes(stored.bytes);
          if (
            stored.accountKey !== accountKey ||
            (await fingerprintPdf(stored.bytes)) !== stored.fingerprint
          )
            throw new Error(
              "The saved PDF failed its integrity check. Remove or replace it with your original file."
            );
          const doc = await parse(stored.bytes);
          if (token !== generation.current) {
            await doc.loadingTask.destroy();
            return;
          }
          documentRef.current = doc;
          setOpened({ source: stored, document: doc });
          setStatus(
            "Restored only from this account's private browser storage."
          );
        } catch (e) {
          if (token === generation.current) setError(message(e));
        } finally {
          if (token === generation.current) setBusy("");
        }
      })();
    return () => {
      generation.current++;
      for (const task of loadingTasks.current) void task.destroy();
      void documentRef.current?.loadingTask.destroy();
      documentRef.current = null;
    };
  }, [accountKey]);

  useEffect(() => {
    const target = host.current;
    if (!target) return;
    const update = () => setWidth(Math.max(220, target.clientWidth - 36));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(target);
    return () => observer.disconnect();
  }, [Boolean(scoped)]);

  useEffect(() => {
    if (!scoped || !canvas.current) return;
    let cancelled = false;
    let task: RenderTask | undefined;
    const target = canvas.current;
    setRendering(true);
    void (async () => {
      try {
        const pdfPage = await scoped.document.getPage(page);
        if (cancelled) return;
        const base = pdfPage.getViewport({ scale: 1 });
        const scale = Math.min(width / base.width, 1.4) * zoom;
        const viewport = pdfPage.getViewport({ scale });
        const dpr = Math.min(
          window.devicePixelRatio || 1,
          2,
          Math.sqrt(8_000_000 / (viewport.width * viewport.height))
        );
        target.width = Math.max(1, Math.floor(viewport.width * dpr));
        target.height = Math.max(1, Math.floor(viewport.height * dpr));
        setSize({ width: viewport.width, height: viewport.height });
        task = pdfPage.render({
          canvas: target,
          viewport,
          transform: dpr === 1 ? undefined : [dpr, 0, 0, dpr, 0, 0],
          background: "rgb(255,255,255)",
        });
        await task.promise;
      } catch (e) {
        if (!cancelled)
          setError(`Page ${page} could not be rendered: ${message(e)}`);
      } finally {
        if (!cancelled) setRendering(false);
      }
    })();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [scoped?.document, page, zoom, width]);

  function navigate(next: number) {
    if (!scoped) return;
    const valid = Math.max(
      1,
      Math.min(scoped.document.numPages, Math.trunc(next))
    );
    setPage(valid);
    setPageInput(String(valid));
    setPosition({ x: 0.5, y: 0.5 });
    setActiveId(null);
    setError("");
  }
  function addNote(at = position) {
    if (!scoped || busy || rendering) return;
    const quote = `PDF page ${page} · marker ${nextMarkerNumber(pageNotes)}`;
    const encoded = encodePosition(at.x, at.y);
    const reference = label.trim();
    onNote(
      key,
      quote,
      tags,
      encoded,
      reference
        ? { id: "", quote, themes: tags, text: "", at: encoded, reference }
        : undefined
    );
    setStatus(
      `Note editor opened for PDF page ${page}. Your PDF text is not copied or shared.`
    );
  }
  function keyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || !scoped) return;
    const delta: Record<string, [number, number]> = {
      ArrowLeft: [-0.02, 0],
      ArrowRight: [0.02, 0],
      ArrowUp: [0, -0.02],
      ArrowDown: [0, 0.02],
    };
    if (delta[event.key]) {
      event.preventDefault();
      const [dx, dy] = delta[event.key];
      setPosition(p => ({
        x: Math.max(0.02, Math.min(0.98, p.x + dx)),
        y: Math.max(0.02, Math.min(0.98, p.y + dy)),
      }));
    } else if (event.key === "Enter" || event.key.toLowerCase() === "a") {
      event.preventDefault();
      addNote();
    }
  }
  function point(event: MouseEvent<HTMLDivElement>) {
    if (event.target instanceof Element && event.target.closest("button"))
      return;
    if (!scoped || rendering) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    setPosition({
      x: Math.max(
        0.02,
        Math.min(0.98, (event.clientX - bounds.left) / bounds.width)
      ),
      y: Math.max(
        0.02,
        Math.min(0.98, (event.clientY - bounds.top) / bounds.height)
      ),
    });
    event.currentTarget.focus({ preventScroll: true });
    setStatus(
      "Marker position selected. Choose Add note, or press A or Enter."
    );
  }

  async function openNew(file?: File) {
    if (!accountKey) {
      setError("Choose your private account before opening a PDF.");
      return;
    }
    const owner = accountKey,
      token = ++generation.current;
    let newDoc: PDFDocumentProxy | undefined;
    setBusy(file ? "Checking your PDF…" : "Creating original guide…");
    setError("");
    setStatus("");
    try {
      const bytes = file ? await readPdfFile(file) : await createGuidePdf();
      const fingerprint = await fingerprintPdf(bytes);
      if (token !== generation.current) return;
      newDoc = await parse(bytes);
      if (token !== generation.current) {
        await newDoc.loadingTask.destroy();
        return;
      }
      if (
        scoped &&
        !window.confirm(
          "Replace the PDF saved privately for this account on this browser? The previous PDF bytes will be removed. Your existing notes remain with their original fingerprint and return if you reopen that same file. Nothing is uploaded."
        )
      ) {
        await newDoc.loadingTask.destroy();
        return;
      }
      const record: StoredPdf = {
        accountKey: owner,
        name: file?.name || "Original chapter guide notebook.pdf",
        bytes,
        fingerprint,
        originalGuide: !file,
      };
      await writePrivatePdf(record);
      if (token !== generation.current || currentAccount.current !== owner) {
        await newDoc.loadingTask.destroy();
        return;
      }
      void documentRef.current?.loadingTask.destroy();
      documentRef.current = newDoc;
      setOpened({ source: record, document: newDoc });
      setPage(1);
      setPageInput("1");
      setZoom(1);
      setPosition({ x: 0.5, y: 0.5 });
      setLabel("");
      setActiveId(null);
      setStatus(
        "Saved privately on this browser for this account. No PDF bytes were uploaded."
      );
    } catch (e) {
      if (newDoc && newDoc !== documentRef.current)
        await newDoc.loadingTask.destroy();
      if (token === generation.current) setError(message(e));
    } finally {
      if (token === generation.current) setBusy("");
      if (fileInput.current) fileInput.current.value = "";
    }
  }
  async function removePdf() {
    if (
      !accountKey ||
      busy ||
      !window.confirm(
        "Remove this account's saved PDF bytes from this browser? Notes are kept in your notebook. Reopen the same PDF later to reconnect them. Download a copy first if needed. This cannot be undone here."
      )
    )
      return;
    const owner = accountKey,
      token = ++generation.current;
    setBusy("Removing private PDF…");
    setError("");
    try {
      await removePrivatePdf(owner);
      if (token !== generation.current) return;
      await documentRef.current?.loadingTask.destroy();
      documentRef.current = null;
      setOpened(null);
      setStatus(
        "Private PDF bytes removed from this browser. Your notebook notes were not deleted."
      );
    } catch (e) {
      if (token === generation.current) setError(message(e));
    } finally {
      if (token === generation.current) setBusy("");
    }
  }
  async function exportPdf() {
    if (!scoped || busy) return;
    const owner = accountKey,
      token = generation.current;
    setBusy("Preparing your annotated PDF…");
    setError("");
    try {
      // Snapshot only this account's props and this exact document, never chapter/gallery notes.
      const groups = allGroups.map(group => ({
        ...group,
        notes: group.notes.map(note => ({ ...note, themes: [...note.themes] })),
      }));
      const data = await exportAnnotatedPdf(
        scoped.source.bytes,
        scoped.document,
        groups
      );
      if (token !== generation.current || currentAccount.current !== owner)
        return;
      downloadPdf(
        data,
        `${scoped.source.name.replace(/\.pdf$/i, "")}-my-notes.pdf`
      );
      setStatus(
        `Downloaded all ${scoped.document.numPages} source pages with ${noteCount} of your notes. Keep this personal legal copy private.`
      );
    } catch (e) {
      if (token === generation.current)
        setError(`Export failed: ${message(e)}`);
    } finally {
      if (token === generation.current) setBusy("");
    }
  }

  return (
    <section className="pdf-desk" aria-label="Private PDF study desk">
      <header className="pdf-heading">
        <div>
          <span className="pdf-eyebrow">
            <LockKeyhole size={14} aria-hidden="true" /> YOUR PRIVATE READING
            DESK
          </span>
          <h2>A place for your pages.</h2>
          <p>
            Read a personal legal PDF. Pin your thinking, not the book's text.
          </p>
        </div>
        <span className="pdf-private-badge">
          <LockKeyhole size={14} /> Browser only
        </span>
      </header>
      <div className="pdf-file-actions">
        <input
          ref={fileInput}
          className="pdf-file-input"
          type="file"
          accept="application/pdf,.pdf"
          aria-label="Choose a personal legal PDF, maximum 40 megabytes"
          onChange={event => {
            const file = event.target.files?.[0];
            if (file) void openNew(file);
          }}
          disabled={Boolean(busy)}
        />
        <button
          type="button"
          className="pdf-primary"
          disabled={Boolean(busy) || !accountKey}
          onClick={() => fileInput.current?.click()}
        >
          <FileUp size={17} />{" "}
          {scoped ? "Replace private PDF" : "Open my legal PDF"}
        </button>
        <button
          type="button"
          disabled={Boolean(busy) || !accountKey}
          onClick={() => void openNew()}
        >
          <BookOpen size={17} /> Try original guide
        </button>
        {(scoped || error) && (
          <button
            type="button"
            className="pdf-remove-file"
            disabled={Boolean(busy) || !accountKey}
            onClick={() => void removePdf()}
          >
            <Trash2 size={16} /> Remove saved PDF
          </button>
        )}
      </div>
      <p className="pdf-privacy-copy">
        Up to 40 MB. The file stays in this account's IndexedDB on this
        browser—not uploaded, published, or sent to a tutor. Shared devices
        still need a trusted browser profile. Browser data clearing removes
        saved PDFs.
      </p>
      {busy && (
        <p className="pdf-status" role="status">
          <LoaderCircle size={16} className="pdf-spinner" /> {busy}
        </p>
      )}
      {error && (
        <div className="pdf-error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            aria-label="Dismiss PDF error"
            onClick={() => setError("")}
          >
            <X size={16} />
          </button>
        </div>
      )}
      <p className="pdf-status pdf-announcement" aria-live="polite">
        {status}
      </p>
      {!scoped ? (
        <div className="pdf-empty">
          <div className="pdf-empty-icon">
            <BookOpen size={34} />
          </div>
          <span className="pdf-eyebrow">NO BOOK UPLOAD NEEDED</span>
          <h3>Start with an original guide.</h3>
          <p>
            Open the built-in chapter-question notebook to try the desk
            directly. It is original study material, clearly{" "}
            <strong>not the novel</strong>, and contains no novel passages. Or
            choose your own lawfully obtained PDF.
          </p>
          <button
            type="button"
            className="pdf-primary"
            disabled={Boolean(busy) || !accountKey}
            onClick={() => void openNew()}
          >
            Open original notebook <ArrowRight size={16} />
          </button>
          <p className="pdf-empty-fine">
            Only your notes and a human-readable page location leave this desk
            through the note editor. PDF content never does.
          </p>
        </div>
      ) : (
        <>
          <div className="pdf-document-title">
            <div>
              <strong title={scoped.source.name}>{scoped.source.name}</strong>
              <span>
                {scoped.source.originalGuide
                  ? "Original study notebook · NOT the novel"
                  : "Personal legal copy · private on this browser"}{" "}
                · {scoped.document.numPages} pages
              </span>
            </div>
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={() => void exportPdf()}
            >
              <Download size={17} /> Download annotated PDF
            </button>
          </div>
          <div className="pdf-layout">
            <div className="pdf-viewer">
              <div
                className="pdf-toolbar"
                aria-label="PDF page and zoom controls"
              >
                <button
                  type="button"
                  aria-label="Previous PDF page"
                  disabled={page <= 1 || Boolean(busy)}
                  onClick={() => navigate(page - 1)}
                >
                  <ArrowLeft size={18} />
                </button>
                <form
                  onSubmit={event => {
                    event.preventDefault();
                    const value = Number(pageInput);
                    if (Number.isFinite(value) && value >= 1) navigate(value);
                    else setPageInput(String(page));
                  }}
                >
                  <label htmlFor="pdf-page-number">Page</label>
                  <input
                    id="pdf-page-number"
                    inputMode="numeric"
                    type="number"
                    min="1"
                    max={scoped.document.numPages}
                    value={pageInput}
                    onChange={event => setPageInput(event.target.value)}
                    aria-label="Go to PDF page"
                  />
                  <span>of {scoped.document.numPages}</span>
                  <button type="submit" disabled={Boolean(busy)}>
                    Go
                  </button>
                </form>
                <button
                  type="button"
                  aria-label="Next PDF page"
                  disabled={page >= scoped.document.numPages || Boolean(busy)}
                  onClick={() => navigate(page + 1)}
                >
                  <ArrowRight size={18} />
                </button>
                <span className="pdf-toolbar-divider" />
                <button
                  type="button"
                  aria-label="Zoom out"
                  disabled={zoom <= 0.6}
                  onClick={() =>
                    setZoom(z => Math.max(0.6, +(z - 0.2).toFixed(1)))
                  }
                >
                  <Minus size={16} />
                </button>
                <button
                  type="button"
                  aria-label="Fit PDF page to desk width"
                  onClick={() => setZoom(1)}
                >
                  {Math.round(zoom * 100)}% · Fit
                </button>
                <button
                  type="button"
                  aria-label="Zoom in"
                  disabled={zoom >= 2.4}
                  onClick={() =>
                    setZoom(z => Math.min(2.4, +(z + 0.2).toFixed(1)))
                  }
                >
                  <Plus size={16} />
                </button>
              </div>
              <div className="pdf-canvas-host" ref={host} aria-busy={rendering}>
                <div
                  className="pdf-paper"
                  ref={stage}
                  role="group"
                  aria-label={`PDF page ${page}. Click to position a note. Arrow keys move the marker; A or Enter adds a note at the marker.`}
                  aria-describedby="pdf-keyboard-help"
                  tabIndex={0}
                  style={{ width: size.width, height: size.height }}
                  onClick={point}
                  onKeyDown={keyboard}
                >
                  <canvas
                    key={`${scoped.source.fingerprint}:${page}:${zoom}:${width}`}
                    ref={canvas}
                    style={{ width: size.width, height: size.height }}
                    aria-label={`Rendered PDF page ${page}. Text is displayed on canvas; use the accessible original guide or your PDF reader if text reading is required.`}
                  />
                  {!rendering && (
                    <>
                      <span
                        className="pdf-target"
                        aria-hidden="true"
                        style={{
                          left: `${position.x * 100}%`,
                          top: `${position.y * 100}%`,
                        }}
                      >
                        <Plus size={16} />
                      </span>
                      {pageNotes.map(note => {
                        const p = decodePosition(note.at);
                        return (
                          <button
                            key={note.id}
                            type="button"
                            className={`pdf-pin ${activeId === note.id ? "is-active" : ""}`}
                            style={{
                              left: `${p.x * 100}%`,
                              top: `${p.y * 100}%`,
                            }}
                            aria-label={`Edit PDF page ${page} marker ${markerLabel(note)}: ${note.text.slice(0, 90) || "Empty note"}`}
                            onClick={event => {
                              event.stopPropagation();
                              setActiveId(note.id);
                              onNote(
                                key,
                                note.quote,
                                note.themes,
                                note.at,
                                note
                              );
                            }}
                          >
                            {markerLabel(note)}
                          </button>
                        );
                      })}
                    </>
                  )}
                  {rendering && (
                    <span className="pdf-rendering">
                      <LoaderCircle size={24} className="pdf-spinner" />{" "}
                      Rendering page {page}…
                    </span>
                  )}
                </div>
              </div>
              <p id="pdf-keyboard-help" className="pdf-keyboard-help">
                Click a location, then Add note. Keyboard: focus the page, use
                arrow keys to move the crosshair, then A or Enter. The PDF is
                canvas-only; no executable links or scripts.
              </p>
            </div>
            <aside
              className="pdf-notes-panel"
              aria-label={`Your notes for PDF page ${page}`}
            >
              <span className="pdf-eyebrow">
                PAGE {String(page).padStart(2, "0")} / YOUR MARGIN
              </span>
              <h3>Leave yourself a thought.</h3>
              <p>
                Notes belong to this file and page. A location marker—not book
                text—is passed to your editor.
              </p>
              <label
                className="pdf-location-label"
                htmlFor="pdf-location-label"
              >
                Optional chapter / line label
                <input
                  id="pdf-location-label"
                  value={label}
                  maxLength={100}
                  onChange={event => setLabel(event.target.value)}
                  placeholder="e.g. Chapter 3 · line 12"
                />
              </label>
              <fieldset className="pdf-theme-options">
                <legend>Tag your next note</legend>
                {themeIds.map(theme => (
                  <label key={theme}>
                    <input
                      type="checkbox"
                      checked={tags.includes(theme)}
                      onChange={() =>
                        setTags(list =>
                          list.includes(theme)
                            ? list.filter(item => item !== theme)
                            : [...list, theme]
                        )
                      }
                    />
                    <span>{themes[theme].en}</span>
                  </label>
                ))}
              </fieldset>
              <button
                type="button"
                className="pdf-primary pdf-add"
                disabled={Boolean(busy) || rendering}
                onClick={() => addNote()}
              >
                <MapPin size={17} /> Add note at marker
              </button>
              <span className="pdf-coordinate">
                Position {Math.round(position.x * 100)}% across ·{" "}
                {Math.round(position.y * 100)}% down
              </span>
              <div className="pdf-notes-list">
                <div className="pdf-notes-list-title">
                  <strong>
                    {pageNotes.length}{" "}
                    {pageNotes.length === 1 ? "note" : "notes"} on this page
                  </strong>
                  <span>{noteCount} in file</span>
                </div>
                {pageNotes.length ? (
                  pageNotes.map(note => (
                    <article key={note.id} className="pdf-note-card">
                      <div>
                        <span className="pdf-note-number">
                          {markerLabel(note)}
                        </span>
                        <strong>
                          {note.quote ||
                            `PDF page ${page} · marker ${markerLabel(note)}`}
                        </strong>
                      </div>
                      {note.location && <p>Location: {note.location}</p>}
                      {note.reference && <p>Reference: {note.reference}</p>}
                      <p>
                        {note.text ||
                          "No note text yet. Open the editor to finish it."}
                      </p>
                      <div className="pdf-note-tags">
                        {note.themes.map(theme => (
                          <span key={theme}>{themes[theme]?.en || theme}</span>
                        ))}
                      </div>
                      <footer>
                        <button
                          type="button"
                          disabled={Boolean(busy)}
                          onClick={() => {
                            setActiveId(note.id);
                            setPosition(decodePosition(note.at));
                            onNote(key, note.quote, note.themes, note.at, note);
                          }}
                        >
                          Edit note
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove marker ${markerLabel(note)} note`}
                          disabled={Boolean(busy)}
                          onClick={() => {
                            if (
                              window.confirm(
                                "Delete this note from your notebook? This does not change the PDF source."
                              )
                            )
                              onRemoveNote(key, note.id);
                          }}
                        >
                          <Trash2 size={14} /> Remove
                        </button>
                      </footer>
                    </article>
                  ))
                ) : (
                  <p className="pdf-no-notes">
                    A clear margin, ready for your first question.
                  </p>
                )}
              </div>
              <p className="pdf-export-help">
                The download preserves every source page, adds page-anchored
                markers, and appends legible sheets of{" "}
                <strong>only your notes for this PDF</strong>. Multilingual
                notes use your browser's fonts; annotation contents preserve
                Unicode. Print that downloaded file in your PDF reader. Imported
                source pages may themselves contain prior annotations.
              </p>
            </aside>
          </div>
        </>
      )}
    </section>
  );
}
