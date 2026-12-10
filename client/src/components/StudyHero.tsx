import { ArrowDown, Shuffle } from "lucide-react";
import { Link } from "wouter";
import "./study-hero.css";

interface StudyHeroProps {
  onStartReading: () => void;
}

export function StudyHero({ onStartReading }: StudyHeroProps) {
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
          <em>the People<span>.</span></em>
        </h1>
        <div className="study-hero__meta">
          <span>CHINUA ACHEBE</span>
          <i aria-hidden="true" /> <span>1966</span>
          <i aria-hidden="true" /> <span>POLITICAL SATIRE</span>
        </div>
        <p className="study-hero__description">
          How else could you read the same moment?
          <br /> Use precise evidence to explain how Achebe shapes your response.
        </p>
        <div className="study-hero__actions">
          <button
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
      <div className="study-hero__display" aria-hidden="true">
        <div className="study-hero__engraving">
          <span /><span /><span /><span /><span />
        </div>
        <div className="study-hero__ground-shadow" />
        <div className="study-hero__book">
          <div className="study-hero__pages" />
          <div className="study-hero__cover">
            <div className="study-hero__cover-author">CHINUA ACHEBE</div>
            <div className="study-hero__cover-title">
              A Man of<br /><em>the People.</em>
            </div>
            <svg className="study-hero__cover-art" viewBox="0 0 180 130" fill="none">
              <circle cx="135" cy="28" r="15" />
              <path d="M8 112h164M21 121h138M38 112V84h104v28M45 84l45-20 45 20M57 84v28m22-28v28m22-28v28m22-28v28M79 64V50h22v14M90 50V35m0 0 19 6-19 5" />
              <path d="M8 98c9-8 18-8 27 0m110 0c9-8 18-8 27 0M12 98v14m17-14v14m122-14v14m15-14v14M5 69l20-4M10 48l24 6M25 27l21 17M50 12l12 25M79 6l2 22" />
            </svg>
            <div className="study-hero__cover-footer"><span>1966</span><span>POLITICAL SATIRE</span></div>
          </div>
        </div>
        <div className="study-hero__caption"><span /> THE ANATA ASSEMBLY · 01</div>
      </div>
    </section>
  );
}
