import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { chapterName, scenes } from "./catalog";
import { StandingFileBox } from "./StandingFileBox";

const number = (n: number) => String(n).padStart(2, "0");

export function ChapterCabinet({
  openingChapter,
  onOpen,
}: {
  openingChapter: number | null;
  onOpen: (chapter: number) => void;
}) {
  const [activeChapter, setActiveChapter] = useState(1);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const active = scenes.find(scene => scene.chapter === activeChapter)!;
  const busy = openingChapter != null;

  function preview(chapter: number) {
    if (!busy) setActiveChapter(chapter);
  }

  function open(chapter: number) {
    if (busy) return;
    // Rear physical tabs can open directly, without first being previewed.
    setActiveChapter(chapter);
    onOpen(chapter);
  }

  function hover(chapter: number, event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType === "touch") return;
    const previous = pointer.current;
    pointer.current = { x: event.clientX, y: event.clientY };
    // A stationary pointer must not undo keyboard browsing after layout changes.
    if (
      previous &&
      previous.x === event.clientX &&
      previous.y === event.clientY
    )
      return;
    preview(chapter);
  }

  function browseKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;
    if (event.key === "ArrowDown" || event.key === "ArrowRight")
      next = Math.min(scenes.length - 1, index + 1);
    else if (event.key === "ArrowUp" || event.key === "ArrowLeft")
      next = Math.max(0, index - 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = scenes.length - 1;
    else return;
    event.preventDefault();
    if (busy) return;
    document.getElementById(`reader-folder-${scenes[next].chapter}`)?.focus();
  }

  return (
    <section
      className="cabinet"
      aria-label="Chapter archive"
      data-active={activeChapter}
      data-opening={openingChapter ?? undefined}
    >
      <div className="cabinet-stage">
        <span className="cabinet-stamp">ARCHIVE / 01—13</span>
        <StandingFileBox
          active={activeChapter}
          opening={openingChapter}
          onOpen={open}
        />
        <span className="cabinet-caption">CHINUA ACHEBE / 1966</span>
      </div>
      <div className="cabinet-console">
        <div className="cabinet-kicker">CHAPTER FILE</div>
        <div aria-live="polite" aria-atomic="true">
          <div className="cabinet-folio">
            <span>{number(activeChapter)}</span> <span>/ 13</span>
          </div>
          <h3 className="cabinet-title">{active.title}</h3>
        </div>
        <button
          type="button"
          className="cabinet-open"
          disabled={busy}
          onClick={() => open(activeChapter)}
        >
          Open chapter <ArrowUpRight size={18} aria-hidden="true" />
        </button>
        <div className="cabinet-browse">
          <button
            type="button"
            aria-label="Previous folder"
            disabled={busy || activeChapter === 1}
            onClick={() => preview(activeChapter - 1)}
          >
            <ArrowLeft size={16} aria-hidden="true" />
          </button>
          <span>{number(activeChapter)} / 13</span>
          <button
            type="button"
            aria-label="Next folder"
            disabled={busy || activeChapter === scenes.length}
            onClick={() => preview(activeChapter + 1)}
          >
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
        <div
          className="cabinet-tabs"
          role="group"
          aria-label="Open a chapter folder"
        >
          {scenes.map((scene, index) => (
            <button
              type="button"
              key={scene.chapter}
              id={`reader-folder-${scene.chapter}`}
              data-chapter={scene.chapter}
              aria-label={`${chapterName(scene.chapter)}: ${scene.title}`}
              aria-current={
                activeChapter === scene.chapter ? "true" : undefined
              }
              aria-disabled={busy || undefined}
              onFocus={() => preview(scene.chapter)}
              onPointerEnter={event => hover(scene.chapter, event)}
              onPointerMove={event => hover(scene.chapter, event)}
              onKeyDown={event => browseKey(event, index)}
              onClick={() => open(scene.chapter)}
            >
              {number(scene.chapter)}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
