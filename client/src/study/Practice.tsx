import { useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Eye,
  EyeOff,
  GraduationCap,
  RotateCcw,
  Shuffle,
  Sparkles,
} from "lucide-react";
import {
  blockKind,
  chapterName,
  scenes,
  splitPassage,
  type Discussion,
  type PrivatePassage,
} from "./catalog";
import {
  cambridgeExample,
  essays,
  objectives,
  privateQuestions,
  specimen2028,
  specimenMark,
} from "./exam";
import { ExtLink, useLocal } from "./ui";
import { sourceLabels } from "@shared/study";
import { SubmitPractice } from "./classroom/Classroom";
import { PracticeActivities } from "./PracticeActivities";
import {
  examClassSubmission,
  practiceRevision,
  localPracticeDate,
  type PracticeMode,
} from "./practiceTasks";
import "./practice.css";

type Pick = {
  kind: "scene" | "private" | "essay" | "specimen";
  id: string;
  variant?: number;
};
const seconds = 45 * 60;
function random<T>(values: T[]) {
  return values[Math.floor(Math.random() * values.length)];
}
type PracticeProps = {
  passages: PrivatePassage[];
  onStudy: (n: number) => void;
  onTutor: (d: Discussion) => void;
  onSyllabus: () => void;
};
export function Practice(props: PracticeProps) {
  const [mode, setMode] = useState<PracticeMode>("daily");
  const [date, setDate] = useState(() => localPracticeDate());
  useEffect(() => {
    const refresh = () => setDate(localPracticeDate());
    const interval = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return (
    <div className="practice practice-studio page-card">
      <div className="reader-top">
        <div>
          <div className="eyebrow">
            <GraduationCap size={17} /> YOUR READING WORKSPACE
          </div>
          <h1>Practice</h1>
          <p>
            Small steps in close reading. A full exam response when you're
            ready.
          </p>
        </div>
        <button className="button outline" onClick={props.onSyllabus}>
          AO1–AO4 guide <ArrowRight size={15} />
        </button>
      </div>
      <nav className="practice-mode-nav" aria-label="Practice mode">
        {(
          [
            { id: "daily", label: "Daily task", note: "8–10 min" },
            { id: "short", label: "Short drills", note: "3–5 min" },
            { id: "understanding", label: "Understanding", note: "2–4 min" },
            { id: "exam", label: "Exam practice", note: "45 min" },
          ] as const
        ).map(item => (
          <button
            key={item.id}
            aria-pressed={mode === item.id}
            onClick={() => setMode(item.id)}
          >
            <strong>{item.label}</strong>
            <span>{item.note}</span>
          </button>
        ))}
      </nav>
      {mode === "exam" ? (
        <ExamPractice {...props} />
      ) : (
        <PracticeActivities
          mode={mode}
          date={date}
          onStudy={props.onStudy}
          onTutor={props.onTutor}
        />
      )}
    </div>
  );
}
export function ExamPractice({
  passages,
  onStudy,
  onTutor,
  onSyllabus,
}: {
  passages: PrivatePassage[];
  onStudy: (n: number) => void;
  onTutor: (d: Discussion) => void;
  onSyllabus: () => void;
}) {
  const [selected, setSelected] = useState<Pick>(() => ({
    kind: "scene",
    id: String(random(scenes).chapter),
  }));
  const [answers, setAnswers] = useLocal<Record<string, string>>("answers", {});
  const [source, setSource] = useState<"book" | "mine">("book");
  const [show, setShow] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [checked, setChecked] = useState<string[]>([]);
  const [left, setLeft] = useState(seconds);
  const [end, setEnd] = useState<number | null>(null);
  useEffect(() => {
    if (end === null) return;
    const tick = () => {
      const n = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(n);
      if (!n) setEnd(null);
    };
    tick();
    const task = window.setInterval(tick, 250);
    return () => window.clearInterval(task);
  }, [end]);
  const scene =
    selected.kind === "scene"
      ? scenes.find(s => String(s.chapter) === selected.id)
      : undefined;
  const privatePassage =
    selected.kind === "private"
      ? passages.find(p => p.id === selected.id)
      : undefined;
  const essay =
    selected.kind === "essay" ? essays[Number(selected.id)] : undefined;
  const specimen = selected.kind === "specimen" ? cambridgeExample : undefined;
  const question =
    scene?.question ||
    essay?.question ||
    specimen?.question ||
    privateQuestions[selected.variant ?? 0];
  const focusedCard = scene?.blocks[cardIndex] ?? scene?.blocks[0];
  const legacyKey = `${selected.kind}:${selected.id}:${selected.variant ?? 0}`;
  const key = scene
    ? `${legacyKey}:${practiceRevision([scene.question, scene.blocks])}`
    : legacyKey;
  const previousDrafts = Object.entries(answers).filter(
    ([id, text]) =>
      id !== key &&
      id.startsWith(`${selected.kind}:${selected.id}:`) &&
      !!text.trim()
  );
  const draft = answers[key] || "";
  const count = draft.trim() ? draft.trim().split(/\s+/).length : 0;
  const format = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
  function resetTimer() {
    setEnd(null);
    setLeft(seconds);
  }
  function choose(next: Pick) {
    setSelected(next);
    setCardIndex(0);
    setShow(false);
    setChecked([]);
    resetTimer();
  }
  function draw(kind = selected.kind) {
    if (kind === "essay") {
      const ids = essays
        .map((_, i) => String(i))
        .filter(i => selected.kind !== "essay" || i !== selected.id);
      choose({ kind, id: random(ids) });
    } else if (source === "mine" && passages.length) {
      const items = passages.filter(p => p.id !== selected.id);
      choose({
        kind: "private",
        id: random(items.length ? items : passages).id,
        variant: random(
          [0, 1, 2].filter(
            n => selected.kind !== "private" || selected.variant !== n
          )
        ),
      });
    } else {
      const ids = scenes.filter(
        s => String(s.chapter) !== selected.id || selected.kind !== "scene"
      );
      choose({ kind: "scene", id: String(random(ids).chapter) });
    }
  }
  function feedback() {
    const context = specimen
      ? `Section A specimen practice. Question: ${question}\n${specimen.context}`
      : essay
        ? `Section B whole-text essay. Question: ${question}\nSuggested scenes: ${essay.plan}`
        : `Section A extract practice. Question: ${question}\n${scene ? `Before: ${scene.before} After: ${scene.after}` : "The student supplied the extract."}`;
    onTutor({
      title: specimen
        ? "Cambridge specimen · Question 1"
        : essay
          ? "Section B · Whole-text essay"
          : `Practice · ${scene?.title ?? privatePassage?.title ?? "Extract"}`,
      kind: specimen
        ? "achebe-quotation"
        : focusedCard
          ? blockKind(focusedCard)
          : essay
            ? "study-paraphrase"
            : "student-extract",
      evidence: focusedCard?.evidence ?? "",
      passage: specimen
        ? specimen.evidence.join("\n")
        : focusedCard
          ? focusedCard.passage
          : privatePassage?.text || "",
      context: focusedCard
        ? `${context}\nAI review focus: ${focusedCard.group}. ${focusedCard.locator}. ${(focusedCard.sources ?? []).map(s => `${s.author}, ${s.title}, ${s.locator}: ${s.support}`).join("; ")}\nStudy judgement: ${focusedCard.verdict}`
        : context,
      prompt: `Give AO1–AO4 AI draft analysis. Point out its strongest observation and one gap in the reasoning, then revise one or two sentences. Do not give an official mark, teacher assessment or automated plagiarism detection. Distinguish Achebe quotations, scene study paraphrases and secondary critical arguments. Review only the supplied card as evidence; the chapter guide is not a continuous novel extract.\n\nFull question: ${question}\n\nMy draft:\n${draft}`,
    });
  }
  const practiceBlocks = scene?.blocks;
  const practiceGroups = [...new Set(practiceBlocks?.map(b => b.group))];
  return (
    <div className="practice-exam-workspace">
      <div className="reader-top">
        <div>
          <div className="eyebrow">
            <GraduationCap size={17} /> CAMBRIDGE IGCSE 0408 / PAPER 3
          </div>
          <h1>Exam Practice</h1>
          <p>
            Draw a question. Write your own response before you reveal the study
            points and model paragraph.
          </p>
        </div>
        <button className="button outline" onClick={onSyllabus}>
          AO1–AO4 and syllabus <ArrowRight size={15} />
        </button>
      </div>
      <div className="practice-bar">
        <div className="segmented" aria-label="Choose a question type">
          <button
            aria-pressed={!essay}
            onClick={() => {
              if (essay) draw("scene");
            }}
          >
            A · Extract analysis
          </button>
          <button
            aria-pressed={!!essay}
            onClick={() => {
              if (!essay) draw("essay");
            }}
          >
            B · Whole-text essay
          </button>
        </div>
        <button className="button primary" onClick={() => draw()}>
          <Shuffle size={17} /> Draw another question
        </button>
      </div>
      {!essay && (
        <div className="practice-source">
          <label>
            Extract source{" "}
            <select
              value={source}
              onChange={e => {
                const next = e.target.value as "book" | "mine";
                setSource(next);
                if (next === "mine" && passages.length)
                  choose({
                    kind: "private",
                    id: random(passages).id,
                    variant: 0,
                  });
                else
                  choose({ kind: "scene", id: String(random(scenes).chapter) });
              }}
            >
              <option value="book">Site practice material</option>
              <option value="mine" disabled={!passages.length}>
                My imported extracts
              </option>
            </select>
          </label>
          {!passages.length && (
            <small>
              Add an extract in My Notebook to draw from your own text.
            </small>
          )}
          <button
            className="text-button"
            onClick={() => choose({ kind: "specimen", id: "2028-1" })}
          >
            Practise the official specimen <ArrowRight size={14} />
          </button>
        </div>
      )}
      <div className="practice-question">
        <div className="eyebrow">
          {essay ? "SECTION B · ESSAY" : "SECTION A · EXTRACT-BASED"}
          <span>
            {" "}
            /{" "}
            {specimen ? "Specimen-based prompt" : "Original practice question"}
          </span>
        </div>
        <h2 lang="en">{question}</h2>
        <p>
          Each exam question is worth 25 marks. The model below shows one
          paragraph of an answer.
          {!essay && " The exam supplies the original extract."}
        </p>
      </div>
      {specimen && (
        <article className="drill-text">
          <div className="eyebrow">
            <BookOpen size={15} /> CAMBRIDGE SPECIMEN · QUESTION 1
          </div>
          <p className="specimen-hint">
            Read the full extract and question on PDF pages 2–3, then return
            here to write your answer.
          </p>
          <ExtLink href={specimen2028}>
            Open the official extract and question
          </ExtLink>
        </article>
      )}
      {(scene || privatePassage) && (
        <article className="drill-text">
          <div className="eyebrow">
            <BookOpen size={15} />
            {privatePassage
              ? "Your imported extract"
              : "Curated chapter cards · Sources labelled separately"}
          </div>
          {scene
            ? practiceGroups.map((group, groupNumber) => (
                <details
                  className="paper-details"
                  key={`${scene.chapter}:${group}`}
                  open={groupNumber === 0 ? true : undefined}
                >
                  <summary>
                    {group}
                    <ChevronDown size={16} />
                  </summary>
                  {practiceBlocks
                    ?.filter(b => b.group === group)
                    .map(b => (
                      <div key={b.evidence}>
                        <p className="eyebrow">
                          {sourceLabels[blockKind(b)]} · {b.locator}
                        </p>
                        <p className="passage-text">
                          {blockKind(b) === "achebe-quotation"
                            ? `“${b.passage}”`
                            : b.passage}
                        </p>
                        {(b.sources ?? []).map((s, i) => (
                          <p className="muted" key={i}>
                            <ExtLink href={s.url}>
                              {s.author} · {s.title}
                            </ExtLink>{" "}
                            · {s.locator} · {s.support}
                          </p>
                        ))}
                        <button
                          className="text-button"
                          aria-pressed={focusedCard === b}
                          onClick={() => setCardIndex(scene.blocks.indexOf(b))}
                        >
                          Use this card for AI review
                        </button>
                      </div>
                    ))}
                </details>
              ))
            : splitPassage(privatePassage!.text).map(c => (
                <p className="passage-text" key={c.start}>
                  {c.text}
                </p>
              ))}
          <div className="muted">
            {scene
              ? chapterName(scene.chapter) + " · " + scene.title
              : privatePassage?.title}
          </div>
        </article>
      )}
      {scene && (
        <p className="muted">
          This chapter guide contains separate quotation, scene and critical
          cards, not a continuous exam extract. Use your legal copy for
          extract-level language analysis. AI review focuses on:{" "}
          {focusedCard?.group}.
        </p>
      )}
      {previousDrafts.length > 0 && (
        <details className="paper-details">
          <summary>Previous guide drafts · Saved text only</summary>
          <p>
            These responses retain their saved wording. Their previous material
            is not assigned to the current card or question.
          </p>
          {previousDrafts.map(([id, text]) => (
            <article key={id}>
              <p className="eyebrow">{id}</p>
              <p style={{ whiteSpace: "pre-wrap" }}>{text}</p>
            </article>
          ))}
        </details>
      )}
      <div className="timer-bar">
        <div className="timer">
          <Clock3 size={17} />
          <strong>{format}</strong>
          <span>One question · 45 minutes</span>
        </div>
        <div className="button-set">
          <button
            className="button outline"
            disabled={!left}
            onClick={() =>
              end !== null ? setEnd(null) : setEnd(Date.now() + left * 1000)
            }
          >
            {end !== null
              ? "Pause"
              : left === seconds
                ? "Start timer"
                : "Resume"}
          </button>
          <button
            className="icon-button"
            aria-label="Reset timer"
            onClick={resetTimer}
          >
            <RotateCcw size={17} />
          </button>
        </div>
      </div>
      {!left && (
        <p className="muted" role="status">
          Time is up. Your draft is still here. Use the study points to review
          it.
        </p>
      )}
      <label className="draft-label">
        My response <span>{count} words</span>
        <textarea
          rows={8}
          maxLength={9500}
          value={draft}
          onChange={e => setAnswers(a => ({ ...a, [key]: e.target.value }))}
          placeholder="Make a point about the question. Select a precise detail, then explain how the writer shapes your response…"
        />
      </label>
      <div className="button-set review-actions">
        <button className="button primary" onClick={() => setShow(!show)}>
          {show ? <EyeOff size={17} /> : <Eye size={17} />}{" "}
          {show ? "Hide study notes" : "Reveal study notes"}
        </button>
        <button
          className="button outline"
          disabled={!draft.trim()}
          onClick={feedback}
        >
          <Sparkles size={16} /> Prepare AI draft analysis
        </button>
        {scene && (
          <button
            className="text-button"
            onClick={() => onStudy(scene.chapter)}
          >
            Read the chapter notes <ArrowRight size={15} />
          </button>
        )}
      </div>
      <p className="practice-feedback-note">
        Study points and model paragraphs are site-authored, including the
        specimen study response. Self-check is your own review. Optional AI
        analysis uses AO1–AO4; it is not an official mark, teacher assessment or
        automated plagiarism detection. Opening the tutor prepares an editable
        message. Only Send shares it with the AI service.
      </p>
      <SubmitPractice
        {...examClassSubmission(key, essay ? "B" : "A", question, draft)}
      />
      <p className="fine-print">
        Your full question and response are submitted only when you choose to
        submit to a class. Using the tutor does not share work with a class.
      </p>
      {show && (
        <div className="answer-panel">
          <div className="eyebrow">
            <CheckCircle2 size={16} /> Review your response
          </div>
          <h2>
            {privatePassage
              ? "Check your response against the extract"
              : "Study points and model"}
          </h2>
          {(scene || specimen) && (
            <ul>
              {(scene?.checkpoints || specimen!.checkpoints).map(c => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          )}
          {essay && <p>{essay.plan}</p>}
          {privatePassage && (
            <p>
              There is no pre-written model for your extract. Ask the tutor to
              test a different reading against the words you supplied.
            </p>
          )}
          {(scene || essay || specimen) && (
            <blockquote lang="en">
              {scene?.answer || essay?.model || specimen?.answer}
            </blockquote>
          )}
          {specimen && (
            <ExtLink href={specimenMark}>Open the official mark scheme</ExtLink>
          )}
          <details open className="paper-details">
            <summary>
              Self-check against AO1–AO4 <span>{checked.length}/4</span>
              <ChevronDown size={16} />
            </summary>
            <div className="ao-checks">
              {objectives.map(o => (
                <label key={o.id}>
                  <input
                    type="checkbox"
                    checked={checked.includes(o.id)}
                    onChange={e =>
                      setChecked(prev =>
                        e.target.checked
                          ? [...prev, o.id]
                          : prev.filter(x => x !== o.id)
                      )
                    }
                  />
                  <span>
                    <strong>
                      {o.id} · {o.full}
                    </strong>
                    {o.check}
                  </span>
                </label>
              ))}
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
