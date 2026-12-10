import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  NotebookPen,
  Printer,
  Sparkles,
} from "lucide-react";
import {
  chapterDiscussion,
  chapterName,
  scenes,
  themes,
  themeIds,
  type Scene,
  type Theme,
  type Discussion,
  type Note,
  type Block,
} from "./catalog";
import { Tag } from "./ui";
import { ReaderEvidence, evidenceLabel } from "./ReaderEvidence";
import "./reader.css";

const number = (n: number) => String(n).padStart(2, "0");
export function isReaderReady(block: Block) {
  return (
    ["primary", "scene", "critic"].includes(block.kind) &&
    !!block.locator &&
    Array.isArray(block.sources) &&
    block.sources.length > 0
  );
}
const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
export function focusReader(id: string) {
  requestAnimationFrame(() => {
    const target = document.getElementById(id);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "nearest", behavior: "instant" });
  });
}
function ReadingContent({ block }: { block: Block }) {
  return (
    <>
      <section className="reader-analysis">
        <span className="reader-section-number">01</span>
        <div>
          <h3>Close analysis</h3>
          <p>{block.readingA}</p>
        </div>
      </section>
      <section className="reader-analysis">
        <span className="reader-section-number">02</span>
        <div>
          <h3>Limits of this reading</h3>
          <p>{block.readingB}</p>
        </div>
      </section>
      <section className="reader-model">
        <span>In an exam</span>
        <h3>A model sentence</h3>
        <p>{block.verdict}</p>
      </section>
      <section className="reader-sources">
        <div className="reader-section-kicker">The source trail</div>
        <h3>What supports this reading?</h3>
        <p>{block.link}</p>
        <ol>
          {block.sources.map((source, i) => (
            <li key={`${source.url}:${i}`}>
              <span className="reader-source-number">{number(i + 1)}</span>
              <div>
                <a href={source.url} target="_blank" rel="noreferrer">
                  {source.title}
                  <ArrowUpRight size={15} aria-hidden="true" />
                </a>
                <p className="reader-source-credit">
                  {source.author} · {source.locator}
                </p>
                <p>
                  <strong>Supports:</strong> {source.support}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

export function Reader({
  scene,
  filter,
  setFilter,
  onChapter,
  onOverview,
  onTutor,
  onNote,
  onEdit,
  notes,
  initialBlock = null,
  onEvidenceChange,
}: {
  scene: Scene | null;
  filter: Theme | null;
  setFilter: (filter: Theme | null) => void;
  onChapter: (n: number) => void;
  onOverview: () => void;
  onTutor: (d: Discussion) => void;
  onNote: (quote: string, themes: Theme[], at: number) => void;
  onEdit: (note: Note) => void;
  notes: Note[];
  initialBlock?: number | null;
  onEvidenceChange: (index: number | null) => void;
}) {
  // An explicit deep link may open a card. Ordinary chapter selection never does.
  const [selected, setSelected] = useState<number | null>(() =>
    scene &&
    initialBlock != null &&
    scene.blocks[initialBlock] &&
    isReaderReady(scene.blocks[initialBlock])
      ? initialBlock
      : null
  );
  const [openingChapter, setOpeningChapter] = useState<number | null>(null);
  const [openingEvidence, setOpeningEvidence] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef(false);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );
  useEffect(() => {
    if (scene)
      focusReader(
        selected == null ? "reader-chapter-title" : "reader-detail-title"
      );
  }, []);
  useEffect(() => {
    onEvidenceChange(selected);
  }, [selected, onEvidenceChange]);
  const chosen = scene && selected != null ? scene.blocks[selected] : undefined;
  const stage = !scene ? 1 : chosen ? 3 : 2;
  const readyCount = scene?.blocks.filter(isReaderReady).length ?? 0;
  const visible =
    scene?.blocks
      .map((block, i) => ({ block, i }))
      .filter(
        ({ block }) =>
          isReaderReady(block) && (!filter || block.themes.includes(filter))
      ) ?? [];
  function openFolder(n: number) {
    if (pending.current) return;
    pending.current = true;
    setOpeningChapter(n);
    timer.current = setTimeout(() => onChapter(n), reducedMotion() ? 0 : 420);
  }
  function openEvidence(i: number) {
    if (pending.current) return;
    pending.current = true;
    setOpeningEvidence(i);
    timer.current = setTimeout(
      () => {
        setSelected(i);
        setOpeningEvidence(null);
        pending.current = false;
        focusReader("reader-detail-title");
      },
      reducedMotion() ? 0 : 260
    );
  }
  function backToEvidence() {
    const previous = selected;
    setSelected(null);
    if (previous != null && scene) {
      if (filter && !scene.blocks[previous].themes.includes(filter))
        setFilter(null);
      focusReader(`reader-evidence-${scene.chapter}-${previous}`);
    }
  }
  function backToRack() {
    const chapter = scene?.chapter;
    onOverview();
    if (chapter) focusReader(`reader-folder-${chapter}`);
  }
  return (
    <section
      className="reader reader-sequential"
      id="reader"
      data-reader-stage={stage}
      aria-label="Close reading desk"
    >
      <nav className="reader-breadcrumbs" aria-label="Reading path">
        {scene ? (
          <button type="button" onClick={backToRack}>
            <ArrowLeft size={14} /> All chapters
          </button>
        ) : (
          <span aria-current="step">All chapters</span>
        )}
        {scene && (
          <>
            <ChevronRight size={13} aria-hidden="true" />
            {chosen ? (
              <button type="button" onClick={backToEvidence}>
                {chapterName(scene.chapter)}
              </button>
            ) : (
              <span aria-current="step">{chapterName(scene.chapter)}</span>
            )}
          </>
        )}
        {chosen && (
          <>
            <ChevronRight size={13} aria-hidden="true" />
            <span aria-current="step">Annotation {number(selected! + 1)}</span>
          </>
        )}
        <span className="reader-stage-label">{number(stage)} / 03</span>
      </nav>
      {!scene ? (
        <>
          <header className="reader-rack-header">
            <div>
              <div className="reader-section-kicker">
                The reading room · A Man of the People
              </div>
              <h2 id="reader-rack-title" tabIndex={-1}>
                Thirteen chapters.
                <br />
                <em>One detail at a time.</em>
              </h2>
            </div>
            <p>
              Choose a chapter folder. Then pull out a piece of evidence to read
              its annotation.
            </p>
          </header>
          <div
            className={`reader-folder-rack${openingChapter ? " is-selecting" : ""}`}
            aria-label="Chapter folders"
          >
            <ol>
              {scenes.map((s, i) => (
                <li
                  key={s.chapter}
                  style={
                    {
                      "--folder-i": i,
                      "--folder-tone":
                        i % 3 === 0
                          ? "#c6c3bc"
                          : i % 3 === 1
                            ? "#b4b2ad"
                            : "#d2cfc7",
                    } as CSSProperties
                  }
                >
                  <button
                    type="button"
                    id={`reader-folder-${s.chapter}`}
                    data-chapter={s.chapter}
                    className={`reader-folder${openingChapter === s.chapter ? " is-opening" : ""}`}
                    aria-label={`${chapterName(s.chapter)}: ${s.title}`}
                    onClick={() => openFolder(s.chapter)}
                    onKeyDown={e => {
                      let next = i;
                      if (e.key === "ArrowDown" || e.key === "ArrowRight")
                        next = Math.min(scenes.length - 1, i + 1);
                      else if (e.key === "ArrowUp" || e.key === "ArrowLeft")
                        next = Math.max(0, i - 1);
                      else if (e.key === "Home") next = 0;
                      else if (e.key === "End") next = scenes.length - 1;
                      else return;
                      e.preventDefault();
                      document
                        .getElementById(`reader-folder-${scenes[next].chapter}`)
                        ?.focus();
                    }}
                  >
                    <span className="reader-folder__tab">
                      CHAPTER {number(s.chapter)}
                    </span>
                    <span className="reader-folder__face">
                      <span className="reader-folder__number">
                        {number(s.chapter)}
                      </span>
                      <span className="reader-folder__title">{s.title}</span>
                      <span className="reader-folder__open" aria-hidden="true">
                        Open folder <ArrowUpRight size={18} />
                      </span>
                    </span>
                    <span className="reader-folder__edge" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ol>
            <div className="reader-rack-foot">
              <span>CHINUA ACHEBE / 1966</span>
              <span>Choose with touch, click or keyboard</span>
            </div>
          </div>
        </>
      ) : (
        <>
          {!chosen ? (
            <>
              <header className="reader-chapter-header">
                <span className="reader-chapter-number">
                  {number(scene.chapter)}
                </span>
                <div>
                  <div className="reader-section-kicker">
                    Chapter folder · {readyCount} evidence{" "}
                    {readyCount === 1 ? "tab" : "tabs"}
                  </div>
                  <h2 id="reader-chapter-title" tabIndex={-1}>
                    {scene.title}
                  </h2>
                  <p>{scene.description}</p>
                </div>
              </header>
              <details className="reader-context">
                <summary>Place this chapter in the novel</summary>
                <div>
                  <section>
                    <h3>Before</h3>
                    <p>{scene.before}</p>
                  </section>
                  <section>
                    <h3>After</h3>
                    <p>{scene.after}</p>
                  </section>
                </div>
              </details>
              <div
                className="reader-filter"
                aria-label="Filter evidence by theme"
              >
                <span>Follow a theme</span>
                <button
                  type="button"
                  className="reader-all-themes"
                  aria-pressed={!filter}
                  onClick={() => setFilter(null)}
                >
                  All themes
                </button>
                {themeIds.map(id => (
                  <Tag
                    key={id}
                    id={id}
                    pressed={filter === id}
                    onClick={() => setFilter(filter === id ? null : id)}
                  />
                ))}
              </div>
              <div className="reader-shelf-label">
                <span>Choose your evidence</span>
                <span>Slide sideways or press to open</span>
              </div>
              {filter && (
                <p className="reader-filter-status" role="status">
                  {visible.length} of {readyCount} evidence tabs ·{" "}
                  {themes[filter].en}
                </p>
              )}
              <div
                className={`reader-evidence-shelf${openingEvidence != null ? " is-selecting" : ""}`}
              >
                {visible.map(({ block, i }) => (
                  <ReaderEvidence
                    key={i}
                    block={block}
                    index={i}
                    chapter={scene.chapter}
                    opening={openingEvidence === i}
                    onOpen={() => openEvidence(i)}
                  />
                ))}
              </div>
              {!visible.length && (
                <div className="reader-empty">
                  <p>
                    {readyCount
                      ? "No evidence tabs match this theme in this chapter."
                      : "The sourced evidence for this chapter is being prepared. Your saved chapter notes remain available below."}
                  </p>
                  {readyCount > 0 && (
                    <button type="button" onClick={() => setFilter(null)}>
                      Show all evidence
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            <article
              className="reader-focused"
              aria-labelledby="reader-detail-title"
            >
              <header className="reader-detail-header">
                <div className="reader-detail-stamp">
                  {number(selected! + 1)}
                  <span>ANNOTATION</span>
                </div>
                <div>
                  <div className="reader-section-kicker">
                    {evidenceLabel(chosen.kind)}
                  </div>
                  <h2 id="reader-detail-title" tabIndex={-1}>
                    {chosen.group}
                  </h2>
                  <p className="reader-detail-locator">{chosen.locator}</p>
                </div>
              </header>
              <div
                className={`reader-detail-evidence reader-detail-evidence--${chosen.kind}`}
              >
                <span>Evidence</span>
                <p>
                  {chosen.kind === "primary"
                    ? `“${chosen.passage}”`
                    : chosen.passage}
                </p>
              </div>
              <div className="reader-detail-tags">
                {chosen.themes.map(id => (
                  <Tag key={id} id={id} />
                ))}
              </div>
              <ReadingContent block={chosen} />
              <div className="reader-detail-actions">
                <button
                  type="button"
                  className="button primary"
                  onClick={() =>
                    onNote(chosen.evidence, chosen.themes, selected!)
                  }
                >
                  <NotebookPen size={16} /> Add my note
                </button>
                <button
                  type="button"
                  className="button outline"
                  onClick={() => onTutor(chapterDiscussion(scene, selected!))}
                >
                  <Sparkles size={16} /> Discuss with the tutor
                </button>
                <button
                  type="button"
                  className="text-button"
                  onClick={backToEvidence}
                >
                  <ArrowLeft size={15} /> Back to evidence
                </button>
              </div>
            </article>
          )}
          {notes.length > 0 && (
            <details className="reader-saved-notes">
              <summary>
                <NotebookPen size={16} /> My chapter notes{" "}
                <span>{notes.length}</span>
              </summary>
              <p>Saved text stays here even when a guide card has changed.</p>
              {notes.map(n => (
                <button
                  type="button"
                  key={n.id}
                  className="reader-note"
                  onClick={() => onEdit(n)}
                >
                  <span>
                    <strong>{n.quote}</strong>
                    <span>{n.text}</span>
                  </span>
                  <ArrowUpRight size={16} />
                </button>
              ))}
            </details>
          )}
          <footer className="reader-chapter-footer">
            <button
              type="button"
              className="text-button"
              onClick={() => window.print()}
            >
              <Printer size={15} /> Print chapter study sheet
            </button>
            <div>
              <button
                type="button"
                aria-label="Previous chapter"
                disabled={scene.chapter === 1}
                onClick={() => onChapter(scene.chapter - 1)}
              >
                <ArrowLeft size={17} />
              </button>
              <span>
                {number(scene.chapter)} / {number(scenes.length)}
              </span>
              <button
                type="button"
                aria-label="Next chapter"
                disabled={scene.chapter === scenes.length}
                onClick={() => onChapter(scene.chapter + 1)}
              >
                <ArrowRight size={17} />
              </button>
            </div>
          </footer>
          <article className="annotations-print">
            <h1>
              {chapterName(scene.chapter)} · {scene.title}
            </h1>
            <p>A Man of the People · Chinua Achebe</p>
            <h2>Chapter context</h2>
            <p>{scene.before}</p>
            <p>{scene.after}</p>
            {scene.blocks.map(
              (b, i) =>
                isReaderReady(b) && (
                  <section className="annotation-print-block" key={i}>
                    <h2>
                      {number(i + 1)} · {b.group}
                    </h2>
                    <p>
                      {evidenceLabel(b.kind)} · {b.locator}
                    </p>
                    <p>{b.kind === "primary" ? `“${b.passage}”` : b.passage}</p>
                    <ReadingContent block={b} />
                  </section>
                )
            )}
            {notes.length > 0 && (
              <section>
                <h2>My saved notes</h2>
                {notes.map(n => (
                  <div className="annotation-print-block" key={n.id}>
                    <p>{n.quote}</p>
                    <p>{n.text}</p>
                  </div>
                ))}
              </section>
            )}
          </article>
        </>
      )}
    </section>
  );
}
