import type { CSSProperties } from "react";
import { scenes } from "@/study/catalog";
import "../flipbook-artwork.css";

/** The parent owns geometry, rotation, timing, focus and dismissal behavior.
 * --f-cover / --f-leaf-0…6 are CSS angles; --f-open / --f-content are numbers.
 * This component is also safe to use as a progress-zero, inert thumbnail.
 */
export function FlipbookArtwork({
  open,
  onChooseChapter,
  onClose,
}: {
  open: boolean;
  onChooseChapter: (n: number) => void;
  onClose: () => void;
}) {
  const groups = [scenes.slice(0, 6), scenes.slice(6)];
  return (
    <div className="folio-art" data-open={open ? "true" : "false"}>
      <div
        className="folio-art__board folio-art__board--right"
        aria-hidden="true"
      />
      <div
        className="folio-art__board folio-art__board--left"
        aria-hidden="true"
      />
      <div
        className="folio-art__block folio-art__block--right"
        aria-hidden="true"
      />
      <div
        className="folio-art__block folio-art__block--left"
        aria-hidden="true"
      />

      {/* Canonical, unrotated pages. No live navigation is placed on a turning sheet. */}
      <nav
        className="folio-art__index"
        aria-label="Book chapter index"
        aria-hidden={!open}
      >
        {groups.map((chapters, side) => (
          <section
            className={`folio-art__page folio-art__page--${side === 0 ? "left" : "right"}`}
            key={side}
          >
            <div className="folio-art__page-scroll">
              <header className="folio-art__page-heading">
                <div className="folio-art__running-head">
                  {side === 0 ? "CHINUA ACHEBE" : "A MAN OF THE PEOPLE"}
                </div>
                {side === 1 && (
                  <button
                    type="button"
                    className="folio-art__close"
                    aria-label="Close book"
                    title="Close book"
                    disabled={!open}
                    tabIndex={open ? 0 : -1}
                    onClick={onClose}
                  >
                    <svg viewBox="0 0 20 20" aria-hidden="true">
                      <path d="m5 5 10 10M15 5 5 15" />
                    </svg>
                  </button>
                )}
                <h2>
                  {side === 0 ? (
                    <>
                      Where shall
                      <br />
                      <em>we begin?</em>
                    </>
                  ) : (
                    <>
                      The chapter
                      <br />
                      <em>index.</em>
                    </>
                  )}
                </h2>
                <p>
                  {side === 0
                    ? "Thirteen chapters. Choose a scene to read closely."
                    : "Scene titles are study guides, not Achebe’s chapter headings."}
                </p>
              </header>
              <ol className="folio-art__chapters" start={side === 0 ? 1 : 7}>
                {chapters.map(scene => (
                  <li key={scene.chapter}>
                    <button
                      type="button"
                      disabled={!open}
                      tabIndex={open ? 0 : -1}
                      onClick={() => onChooseChapter(scene.chapter)}
                      aria-label={`Chapter ${scene.chapter}: ${scene.title}`}
                    >
                      <span className="folio-art__chapter-number">
                        {String(scene.chapter).padStart(2, "0")}
                      </span>
                      <span className="folio-art__chapter-title">
                        {scene.title}
                      </span>
                      <span
                        className="folio-art__chapter-arrow"
                        aria-hidden="true"
                      >
                        ↗
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
            <footer className="folio-art__page-footer">
              <span>
                {side === 0 ? (
                  "A MAN OF THE PEOPLE · 1966"
                ) : (
                  <span className="folio-art__hover-hint">
                    Move away to close
                  </span>
                )}
              </span>
              <span>{side === 0 ? "i" : "ii"}</span>
            </footer>
          </section>
        ))}
      </nav>

      {/* Seven individually driven flutter leaves, each with an actual back face.
          Ghost printing is decorative only, so no chapter labels leave the book. */}
      {Array.from({ length: 7 }, (_, i) => (
        <div
          className={`folio-art__leaf folio-art__leaf--${i}`}
          style={
            {
              "--folio-leaf-angle": `var(--f-leaf-${i}, 0deg)`,
              "--folio-leaf-order": 8 - i,
            } as CSSProperties
          }
          aria-hidden="true"
          key={i}
        >
          <div className="folio-art__face folio-art__face--front">
            <div className="folio-art__ghost-print">
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
            </div>
            <span className="folio-art__leaf-rule" />
          </div>
          <div className="folio-art__face folio-art__face--back">
            {i % 3 === 0 ? (
              <Architecture className="folio-art__endpaper-art" />
            ) : (
              <div className="folio-art__ghost-print folio-art__ghost-print--back">
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
                <i />
              </div>
            )}
            <span className="folio-art__leaf-rule" />
          </div>
        </div>
      ))}
      <div className="folio-art__cover" aria-hidden="true">
        <div className="folio-art__cover-front">
          <span className="folio-art__cover-author">CHINUA ACHEBE</span>
          <span className="folio-art__cover-title">
            A Man of
            <br />
            <em>the People.</em>
          </span>
          <Architecture className="folio-art__cover-art" />
          <span className="folio-art__cover-footer">
            <span>1966</span>
            <span>POLITICAL SATIRE</span>
          </span>
        </div>
        <div className="folio-art__cover-back">
          <div className="folio-art__endpaper">
            <Architecture className="folio-art__endpaper-art" />
          </div>
        </div>
      </div>
      <div className="folio-art__spine" aria-hidden="true" />
    </div>
  );
}

/** Same architectural linework as the homepage's orange cover; no asset request. */
function Architecture({ className }: { className: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 180 130"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="135" cy="28" r="15" />
      <path d="M8 112h164M21 121h138M38 112V84h104v28M45 84l45-20 45 20M57 84v28m22-28v28m22-28v28m22-28v28M79 64V50h22v14M90 50V35m0 0 19 6-19 5" />
      <path d="M8 98c9-8 18-8 27 0m110 0c9-8 18-8 27 0M12 98v14m17-14v14m122-14v14m15-14v14M5 69l20-4M10 48l24 6M25 27l21 17M50 12l12 25M79 6l2 22" />
    </svg>
  );
}
