import { useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowDown, Shuffle, X } from "lucide-react";
import { Link } from "wouter";
import { chapterName, scenes } from "@/study/catalog";
import "./study-hero.css";

interface StudyHeroProps {
  onStartReading: () => void;
  onChooseChapter: (n: number) => void;
}

export function StudyHero({ onStartReading, onChooseChapter }: StudyHeroProps) {
  const [unfolded, setUnfolded] = useState(false);
  const [chooserOpen, setChooserOpen] = useState(false);
  const bookButton = useRef<HTMLButtonElement>(null);

  function activateBook() {
    if (!unfolded) setUnfolded(true);
    else setChooserOpen(true);
  }

  return (
    <section className="study-hero" aria-labelledby="book-title">
      <div className="study-hero__copy">
        <div className="study-hero__kicker">
          <i aria-hidden="true" />
          <span>CAMBRIDGE IGCSE</span>
          <span className="study-hero__kicker-rule" aria-hidden="true" />
          <span>WORLD LITERATURE 0408</span>
        </div>
        <h1 className="study-hero__title" id="book-title" lang="en">
          A Man of{" "}
          <em>
            the People<span>.</span>
          </em>
        </h1>
        <div className="study-hero__meta">
          <span>CHINUA ACHEBE</span>
          <i aria-hidden="true" /> <span>1966</span>
          <i aria-hidden="true" /> <span>POLITICAL SATIRE</span>
        </div>
        <p className="study-hero__description">
          How else could you read the same moment?
          <br /> Use precise evidence to explain how Achebe shapes your
          response.
        </p>
        <div className="study-hero__actions">
          <button
            type="button"
            className="study-hero__button study-hero__button--primary"
            onClick={onStartReading}
          >
            Start reading <ArrowDown size={17} aria-hidden="true" />
          </button>
          <Link
            className="study-hero__button study-hero__button--neutral"
            href="/practice"
            onClick={() => window.scrollTo(0, 0)}
          >
            <Shuffle size={16} aria-hidden="true" /> Draw a question
          </Link>
        </div>
      </div>
      <div
        className={`study-hero__display${unfolded ? " study-hero__display--unfolded" : ""}`}
      >
        <div className="study-hero__mist" aria-hidden="true" />
        <div className="study-hero__engraving" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
          <span />
        </div>
        <div className="study-hero__glass" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div className="study-hero__ground-shadow" aria-hidden="true" />
        <button
          ref={bookButton}
          type="button"
          className="study-hero__book-control"
          onClick={activateBook}
          aria-label={
            unfolded
              ? "Choose a chapter of A Man of the People"
              : "Open A Man of the People. Activate again to choose a chapter"
          }
          aria-haspopup="dialog"
          aria-expanded={chooserOpen}
          aria-describedby="study-book-hint"
        >
          <span className="study-hero__book" aria-hidden="true">
            <span className="study-hero__pages" />
            <span className="study-hero__leaf study-hero__leaf--one">
              <span>
                THE STORY
                <br />
                <em>begins with a welcome.</em>
              </span>
            </span>
            <span className="study-hero__leaf study-hero__leaf--two">
              <span>
                THIRTEEN CHAPTERS
                <br />
                <em>Many ways to read.</em>
              </span>
            </span>
            <span className="study-hero__cover">
              <span className="study-hero__cover-author">CHINUA ACHEBE</span>
              <span className="study-hero__cover-title">
                A Man of
                <br />
                <em>the People.</em>
              </span>
              <svg
                className="study-hero__cover-art"
                viewBox="0 0 180 130"
                fill="none"
              >
                <circle cx="135" cy="28" r="15" />
                <path d="M8 112h164M21 121h138M38 112V84h104v28M45 84l45-20 45 20M57 84v28m22-28v28m22-28v28m22-28v28M79 64V50h22v14M90 50V35m0 0 19 6-19 5" />
                <path d="M8 98c9-8 18-8 27 0m110 0c9-8 18-8 27 0M12 98v14m17-14v14m122-14v14m15-14v14M5 69l20-4M10 48l24 6M25 27l21 17M50 12l12 25M79 6l2 22" />
              </svg>
              <span className="study-hero__cover-footer">
                <span>1966</span>
                <span>POLITICAL SATIRE</span>
              </span>
            </span>
          </span>
        </button>
        <p
          className="study-hero__caption"
          id="study-book-hint"
          aria-live="polite"
        >
          <span aria-hidden="true" />
          {unfolded
            ? "OPEN BOOK · CHOOSE A CHAPTER"
            : "TOUCH THE BOOK · OPEN THE STORY"}
        </p>
      </div>
      <Dialog.Root open={chooserOpen} onOpenChange={setChooserOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="study-chapters__overlay" />
          <Dialog.Content
            className="study-chapters"
            onCloseAutoFocus={event => {
              event.preventDefault();
              bookButton.current?.focus();
            }}
          >
            <div className="study-chapters__heading">
              <span className="study-chapters__eyebrow">
                A MAN OF THE PEOPLE
              </span>
              <Dialog.Title className="study-chapters__title">
                Where shall we begin?
              </Dialog.Title>
              <Dialog.Description className="study-chapters__description">
                Choose one of 13 chapters. These scene titles are study guides,
                not Achebe’s chapter headings.
              </Dialog.Description>
            </div>
            <Dialog.Close
              className="study-chapters__close"
              aria-label="Close chapter chooser"
            >
              <X size={20} aria-hidden="true" />
            </Dialog.Close>
            <ol className="study-chapters__list">
              {scenes.map(scene => (
                <li key={scene.chapter}>
                  <button
                    type="button"
                    onClick={() => {
                      setChooserOpen(false);
                      onChooseChapter(scene.chapter);
                    }}
                  >
                    <span className="study-chapters__number">
                      {String(scene.chapter).padStart(2, "0")}
                    </span>
                    <span>
                      <small>{chapterName(scene.chapter)}</small>
                      {scene.title}
                    </span>
                    <ArrowDown size={16} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ol>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}
