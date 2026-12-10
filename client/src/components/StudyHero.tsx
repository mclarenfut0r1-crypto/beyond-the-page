import { ArrowDown, Shuffle } from "lucide-react";
import { Link } from "wouter";
import { HoverBook } from "./HoverBook";
import "./study-hero.css";

interface StudyHeroProps {
  onStartReading: () => void;
  onChooseChapter: (n: number) => void;
}
export function StudyHero({ onStartReading, onChooseChapter }: StudyHeroProps) {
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
      <HoverBook onChooseChapter={onChooseChapter} />
    </section>
  );
}
