import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  Highlighter,
  Layers3,
  Link2,
  MessageCircle,
  NotebookPen,
  Printer,
  Sparkles,
} from "lucide-react";
import {
  chapterDiscussion,
  chapterName,
  openingAttribution,
  scenes,
  themes,
  themeIds,
  type Scene,
  type Theme,
  type Discussion,
  type Note,
} from "./catalog";
import { Evidence, ExtLink, Tag } from "./ui";

const number = (n: number) => String(n).padStart(2, "0");

export function Reader({
  scene,
  filter,
  setFilter,
  onChapter,
  onTutor,
  onNote,
  onEdit,
  notes,
  initialBlock = 0,
  onEvidenceChange,
}: {
  scene: Scene;
  filter: Theme | null;
  setFilter: (filter: Theme | null) => void;
  onChapter: (n: number) => void;
  onTutor: (d: Discussion) => void;
  onNote: (quote: string, themes: Theme[], at: number) => void;
  onEdit: (note: Note) => void;
  notes: Note[];
  initialBlock?: number;
  onEvidenceChange: (index: number) => void;
}) {
  const [selected, setSelected] = useState(initialBlock);
  const [tab, setTab] = useState<"read" | "link">("read");
  const [context, setContext] = useState(false);
  const [showInline, setShowInline] = useState(initialBlock > 0 || !!filter);
  const visible = scene.blocks
    .map((block, i) => ({ block, i }))
    .filter(({ block }) => !filter || block.themes.includes(filter));
  const groupNames = [...new Set(scene.blocks.map(b => b.group))];
  const sel = visible.find(({ i }) => i === selected) ?? visible[0];
  const chosen = sel?.block;
  const groupItems = visible.filter(
    ({ block }) => block.group === chosen?.group
  );
  const position = visible.findIndex(({ i }) => i === sel?.i);
  const prev = position > 0 ? visible[position - 1] : undefined;
  const next = position >= 0 ? visible[position + 1] : undefined;
  const hasOriginals = scene.blocks.some(b => b.original);
  const selectedIndex = sel?.i;
  useEffect(() => {
    if (selectedIndex !== undefined) onEvidenceChange(selectedIndex);
  }, [selectedIndex, onEvidenceChange]);

  function changeBlock(i: number, reveal = true, scroll = false) {
    setSelected(i);
    setTab("read");
    setShowInline(reveal);
    if (scroll && window.matchMedia("(max-width: 710px)").matches) {
      window.requestAnimationFrame(() => {
        const target = document.getElementById(
          `chapter-${scene.chapter}-evidence-${i}`
        );
        target?.querySelector("button")?.focus({ preventScroll: true });
        target?.scrollIntoView({ block: "start" });
      });
    }
  }

  const analysis = chosen && sel && (
    <>
      <div className="inspector-label">
        <div className="eyebrow">
          <Highlighter size={14} /> Annotation {number(sel.i + 1)}{" "}
          <span>/ {number(scene.blocks.length)}</span>
        </div>
        <div className="annotation-steps" aria-label="Browse annotations">
          <button
            type="button"
            className="icon-button"
            aria-label="Previous annotation"
            disabled={!prev}
            onClick={() => prev && changeBlock(prev.i, true, true)}
          >
            <ArrowLeft size={15} />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Next annotation"
            disabled={!next}
            onClick={() => next && changeBlock(next.i, true, true)}
          >
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
      <div className="annotation-source">
        {chosen.original ? "Achebe quotation" : "Study detail"}
      </div>
      <div className="inspector-quote">
        {chosen.original ? `“${chosen.evidence}”` : chosen.evidence}
      </div>
      <div className="tags">
        {chosen.themes.map(id => (
          <Tag id={id} key={id} />
        ))}
      </div>
      <p className="ao-micro">
        AO1 Evidence <span>→</span> AO2 / AO3 Meaning and method <span>→</span>{" "}
        AO4 Judgement
      </p>
      <div className="inspect-tabs" aria-label="Annotation views">
        <button
          type="button"
          aria-pressed={tab === "read"}
          className={tab === "read" ? "active" : ""}
          onClick={() => setTab("read")}
        >
          <Layers3 size={15} /> Two readings
        </button>
        <button
          type="button"
          aria-pressed={tab === "link"}
          className={tab === "link" ? "active" : ""}
          onClick={() => setTab("link")}
        >
          <Link2 size={15} /> In context
        </button>
      </div>
      {tab === "read" ? (
        <div className="readings">
          <div className="reading">
            <b>A</b>
            <div>
              <h4>One reading</h4>
              <p>{chosen.readingA}</p>
            </div>
          </div>
          <div className="reading second">
            <b>B</b>
            <div>
              <h4>Another reading</h4>
              <p>{chosen.readingB}</p>
            </div>
          </div>
          <div className="comparison">
            <h4>Weigh the two readings</h4>
            <p>{chosen.verdict}</p>
          </div>
          <button
            type="button"
            className="text-button connection-action"
            onClick={() => setTab("link")}
          >
            See how it connects <ArrowRight size={14} />
          </button>
        </div>
      ) : (
        <div className="connections">
          <div className="connect-label">
            <Link2 size={15} /> What changes here?
          </div>
          <p>{chosen.link}</p>
          <div className="context-tip">
            <strong>Before this chapter</strong>
            <p>{scene.before}</p>
            <strong>After this chapter</strong>
            <p>{scene.after}</p>
          </div>
        </div>
      )}
      <div className="inspect-actions">
        <button
          className="button primary"
          onClick={() => onTutor(chapterDiscussion(scene, sel.i))}
        >
          <Sparkles size={16} /> Ask the AI tutor
        </button>
        <button
          className="button outline"
          onClick={() => onNote(chosen.evidence, chosen.themes, sel.i)}
        >
          <NotebookPen size={16} /> Add my note
        </button>
      </div>
    </>
  );
  return (
    <div className="reader" id="reader">
      <div className="reader-top">
        <div>
          <div className="eyebrow">
            <BookOpen size={15} /> {chapterName(scene.chapter)}
            <span className="upper-sep">/</span> {scene.blocks.length}{" "}
            annotations
          </div>
          <h2>{scene.title}</h2>
          <p>{scene.description}</p>
        </div>
        <button
          className={`button outline context-toggle ${context ? "active" : ""}`}
          aria-expanded={context}
          onClick={() => setContext(!context)}
        >
          Chapter context <ChevronDown size={15} />
        </button>
      </div>
      {context && (
        <div className="context-strip">
          <section>
            <strong>Before this chapter</strong>
            <p>{scene.before}</p>
          </section>
          <section>
            <strong>After this chapter</strong>
            <p>{scene.after}</p>
          </section>
        </div>
      )}
      <div className="filter-row">
        <span>
          <Highlighter size={15} /> Filter by theme
        </span>
        <div className="tags">
          <button
            className={`theme-tag all-tag ${!filter ? "chosen" : ""}`}
            onClick={() => {
              setFilter(null);
              setTab("read");
            }}
            aria-pressed={!filter}
          >
            All themes
          </button>
          {themeIds.map(id => (
            <Tag
              id={id}
              key={id}
              pressed={filter === id}
              onClick={() => {
                setFilter(filter === id ? null : id);
                setTab("read");
              }}
            />
          ))}
        </div>
      </div>
      <nav className="annotation-index" aria-label="Sections of this chapter">
        {groupNames.map((group, i) => {
          const matching = visible.filter(({ block }) => block.group === group);
          const first = matching[0];
          const current = chosen?.group === group;
          return (
            <button
              key={group}
              type="button"
              aria-pressed={current}
              disabled={!first}
              onClick={() => first && !current && changeBlock(first.i, false)}
            >
              <span>{number(i + 1)}</span>
              <strong>{group}</strong>
              <small>
                {matching.length} {matching.length === 1 ? "note" : "notes"}
              </small>
            </button>
          );
        })}
      </nav>
      {filter && (
        <p className="annotation-results" role="status">
          Showing {visible.length} of {scene.blocks.length} annotations.
        </p>
      )}
      {chosen ? (
        <div className="read-grid">
          <article className="passage-card" aria-label={chosen.group}>
            <div className="passage-head">
              <span>
                <BookOpen size={15} /> {chosen.group}
              </span>
              <span>
                {number(groupItems[0].i + 1)}–
                {number(groupItems[groupItems.length - 1].i + 1)}
              </span>
            </div>
            <div className="passage-body">
              <p className="locator">
                Select a blue highlight to see its annotation. Study paraphrases
                are labelled separately from Achebe quotations.
              </p>
              {groupItems.map(({ block, i }) => (
                <div
                  className="evidence-row"
                  key={i}
                  id={`chapter-${scene.chapter}-evidence-${i}`}
                >
                  <span className="line-number">{number(i + 1)}</span>
                  <div>
                    <p className="annotation-source">
                      {block.original ? "Achebe quotation" : "Study paraphrase"}
                    </p>
                    <p className="passage-text">
                      {block.original && "“"}
                      <Evidence
                        text={block.passage}
                        evidence={block.evidence}
                        color={filter ?? block.themes[0]}
                        active={sel?.i === i}
                        onClick={() =>
                          changeBlock(i, sel?.i !== i || !showInline)
                        }
                      />
                      {block.original && "”"}
                    </p>
                    <div className="tags excerpt-tags">
                      {block.themes.map(t => (
                        <Tag key={t} id={t} />
                      ))}
                    </div>
                    {showInline && sel?.i === i && (
                      <div className="inspector inline-inspector">
                        {analysis}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              <div className="passage-footer">
                {hasOriginals && <span>{openingAttribution}</span>}
                <span>
                  The paraphrases describe events and structure. Use your copy
                  of the novel for exact wording.
                </span>
                <ExtLink href={scene.source}>Chapter reference</ExtLink>
              </div>
            </div>
          </article>
          <aside
            className="inspector desktop-inspector"
            aria-label="Annotation details"
          >
            {analysis}
          </aside>
        </div>
      ) : (
        <div className="passage-card empty small">
          <MessageCircle size={24} />
          <strong>No annotations in this chapter match this theme.</strong>
          <button className="text-button" onClick={() => setFilter(null)}>
            Show all themes
          </button>
        </div>
      )}
      {notes.length > 0 && (
        <div className="chapter-notes">
          <h4>My notes on this chapter</h4>
          {notes.map(n => (
            <button
              className="note-preview"
              key={n.id}
              onClick={() => onEdit(n)}
            >
              <NotebookPen size={16} />
              <span>
                <strong>{n.quote}</strong>
                {n.text}
              </span>
              <ArrowUpRight size={14} />
            </button>
          ))}
        </div>
      )}
      <div className="chapter-pager">
        <button
          className="button outline"
          disabled={scene.chapter === 1}
          onClick={() => onChapter(scene.chapter - 1)}
        >
          <ArrowLeft size={15} /> Previous chapter
        </button>
        <span>
          {scene.chapter} / {scenes.length}
        </span>
        <button
          className="button outline"
          disabled={scene.chapter === scenes.length}
          onClick={() => onChapter(scene.chapter + 1)}
        >
          Next chapter <ArrowRight size={15} />
        </button>
      </div>
      <div className="review-print-row">
        <button className="text-button" onClick={() => window.print()}>
          <Printer size={15} /> Print all chapter notes / PDF
        </button>
      </div>
      <article className="annotations-print">
        <h1>
          {chapterName(scene.chapter)} · {scene.title}
        </h1>
        <p>
          A Man of the People · Chinua Achebe · Cambridge IGCSE World Literature
          (0408)
        </p>
        {hasOriginals && <p>{openingAttribution}</p>}
        <p>
          Entries labelled “Study paraphrase” are teaching material. Quote from
          your own copy of the novel.
        </p>
        <h2>Chapter context</h2>
        <p>{scene.before}</p>
        <p>{scene.after}</p>
        {groupNames.map(group => (
          <section key={group}>
            <h2>{group}</h2>
            {scene.blocks.map(
              (b, i) =>
                b.group === group && (
                  <div className="annotation-print-block" key={i}>
                    <small>
                      {number(i + 1)} ·{" "}
                      {b.original ? "Achebe quotation" : "Study paraphrase"}
                    </small>
                    <blockquote>
                      {b.original ? `“${b.passage}”` : b.passage}
                    </blockquote>
                    <small>{b.themes.map(t => themes[t].en).join(" · ")}</small>
                    <h3>One reading</h3>
                    <p>{b.readingA}</p>
                    <h3>Another reading</h3>
                    <p>{b.readingB}</p>
                    <h3>Weigh the two readings</h3>
                    <p>{b.verdict}</p>
                    <h3>In context</h3>
                    <p>{b.link}</p>
                  </div>
                )
            )}
          </section>
        ))}
        {notes.length > 0 && (
          <section>
            <h2>My notes</h2>
            {notes.map(n => (
              <div className="annotation-print-block" key={n.id}>
                <blockquote>{n.quote}</blockquote>
                <p>{n.text}</p>
              </div>
            ))}
          </section>
        )}
        <p>Chapter reference: {scene.source}</p>
      </article>
    </div>
  );
}
