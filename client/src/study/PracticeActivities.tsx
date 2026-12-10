import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { blockKind, type Discussion } from "./catalog";
import { sourceLabels } from "@shared/study";
import { objectives } from "./exam";
import { useLocal } from "./ui";
import { SubmitPractice } from "./classroom/Classroom";
import {
  checkResponse,
  dailyTask,
  dayNumber,
  emptyProgress,
  makeTask,
  progressSteps,
  skillNames,
  taskDiscussion,
  updateProgress,
  type PracticeMode,
  type Task,
  type TaskProgress,
} from "./practiceTasks";

type ActivityMode = Exclude<PracticeMode, "exam">;
export function PracticeActivities({
  mode,
  date,
  onStudy,
  onTutor,
}: {
  mode: ActivityMode;
  date: string;
  onStudy: (chapter: number) => void;
  onTutor: (discussion: Discussion) => void;
}) {
  const [daily, setDaily, dailyError] = useLocal<Record<string, TaskProgress>>(
    "practice-daily",
    {}
  );
  const [drills, setDrills, drillError] = useLocal<
    Record<string, TaskProgress>
  >("practice-drills", {});
  const [shortIndex, setShortIndex] = useState(0);
  const [checkIndex, setCheckIndex] = useState(0);
  const day = dayNumber(date);
  const task =
    mode === "daily"
      ? dailyTask(date)
      : mode === "short"
        ? makeTask(
            day + shortIndex,
            day + shortIndex,
            Math.floor(shortIndex / 4) + 1
          )
        : makeTask(day + checkIndex, day + checkIndex);
  const key = mode === "daily" ? task.key : `${mode}:${task.key}`;
  const saved = mode === "daily" ? daily : drills;
  const state = { ...emptyProgress(), ...saved[key] };
  const setSaved = mode === "daily" ? setDaily : setDrills;
  function update(patch: Partial<TaskProgress>) {
    setSaved(all => ({
      ...all,
      [key]: updateProgress({ ...emptyProgress(), ...all[key] }, patch),
    }));
  }
  const steps = progressSteps(state);
  const showCheck = mode !== "short";
  const question =
    mode === "daily"
      ? `Understanding check: ${task.check.stem}\n\n${task.check.choices.map((c, i) => `${"ABCD"[i]}. ${c}`).join("\n")}\n\nWriting task: ${task.question}`
      : mode === "understanding"
        ? `${task.check.stem}\n\n${task.check.choices.map((c, i) => `${"ABCD"[i]}. ${c}`).join("\n")}\n\nExplain or revise your reasoning.`
        : task.question;
  const response = showCheck ? checkResponse(task, state) : state.draft;
  const completedDays = new Set(
    Object.entries(daily)
      .filter(([, p]) => p.completed)
      .map(([id]) => id.split(":")[1])
  ).size;
  const previousDrafts = Object.entries(saved).filter(
    ([id, progress]) => id !== key && !!progress.draft?.trim()
  );
  const words = state.draft.trim() ? state.draft.trim().split(/\s+/).length : 0;
  const feedbackTask = mode === "understanding" ? { ...task, question } : task;
  return (
    <div className="practice-activity">
      <div className="practice-overview">
        <div>
          <div className="eyebrow">
            {mode === "daily"
              ? "TODAY'S CLOSE READING · 8–10 MIN"
              : mode === "short"
                ? "ONE SKILL AT A TIME · 3–5 MIN"
                : "READ, CHOOSE, EXPLAIN · 2–4 MIN"}
          </div>
          <h2>
            {mode === "daily"
              ? "A little practice, every day."
              : mode === "short"
                ? "Build a sharper paragraph."
                : "Test your understanding."}
          </h2>
          <p>
            {mode === "daily"
              ? "Choose a reading, write a short response, then review it. Today's task stays the same when you return."
              : mode === "short"
                ? "A fresh detail and a focused writing task. Your draft stays editable when you move between drills."
                : "Choose the best-supported reading. Check the explanation, then write or revise your own reasoning."}
          </p>
        </div>
        {mode === "daily" ? (
          <div className="practice-daily-badge">
            <span>
              {new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              })}
            </span>
            <strong>{state.completed ? "Reviewed" : `${steps}/3 steps`}</strong>
            <small>
              {completedDays} {completedDays === 1 ? "day" : "days"} reviewed
            </small>
          </div>
        ) : (
          <button
            className="button outline"
            onClick={() =>
              mode === "short"
                ? setShortIndex(i => i + 1)
                : setCheckIndex(i => i + 1)
            }
          >
            <RotateCcw size={16} />
            {mode === "short" ? "Next drill" : "Next check"}
          </button>
        )}
      </div>
      {mode === "daily" && (
        <div
          className="practice-progress"
          aria-label={`Daily progress: ${steps} of 3 steps`}
        >
          <progress max={3} value={steps} />
          <ol>
            {["Choose a reading", "Write a response", "Review & revise"].map(
              (label, i) => (
                <li
                  key={label}
                  className={
                    [
                      state.submittedChoice !== null,
                      !!state.draft.trim(),
                      state.reviewed,
                    ][i]
                      ? "done"
                      : ""
                  }
                >
                  <span>{i + 1}</span>
                  {label}
                </li>
              )
            )}
          </ol>
        </div>
      )}
      {(dailyError || drillError) && (
        <p className="error" role="alert">
          This browser could not save your practice. Keep a copy of your draft
          before leaving.
        </p>
      )}
      <div className="practice-task-meta">
        <span>Chapter {String(task.scene.chapter).padStart(2, "0")}</span>
        <span>{skillNames[task.skill]}</span>
        <span>Site-authored practice</span>
      </div>
      <PracticeText task={task} onStudy={onStudy} />
      {previousDrafts.length > 0 && (
        <details className="paper-details">
          <summary>Previous practice drafts · Saved text only</summary>
          <p>
            These drafts belong to earlier practice tasks. Their original
            questions and choices are not available here; they are not answers
            to the current card.
          </p>
          {previousDrafts.map(([id, progress]) => (
            <article key={id}>
              <p className="eyebrow">{id}</p>
              <p style={{ whiteSpace: "pre-wrap" }}>{progress.draft}</p>
            </article>
          ))}
        </details>
      )}
      {showCheck && (
        <fieldset className="practice-understanding">
          <legend>
            <span className="eyebrow">
              {mode === "daily"
                ? "01 · CHOOSE A READING"
                : "UNDERSTANDING CHECK"}
            </span>
            <span className="practice-check-stem">{task.check.stem}</span>
          </legend>
          <div className="practice-choices">
            {task.check.choices.map((choice, i) => (
              <label
                key={`${key}:${i}`}
                className={`practice-choice ${state.choice === i ? "selected" : ""}`}
              >
                <input
                  type="radio"
                  name={`check-${key}`}
                  checked={state.choice === i}
                  onChange={() => update({ choice: i })}
                />
                <span className="practice-choice-letter" aria-hidden="true">
                  {"ABCD"[i]}
                </span>
                <span>
                  <strong className="sr-only">Choice {"ABCD"[i]}: </strong>
                  {choice}
                </span>
              </label>
            ))}
          </div>
          <button
            className="button primary"
            disabled={state.choice === null || state.submittedChoice !== null}
            onClick={() => update({ submittedChoice: state.choice })}
          >
            Check my choice <ArrowRight size={15} />
          </button>
          {state.submittedChoice !== null && (
            <div
              className={`practice-check-feedback ${state.submittedChoice === task.check.correct ? "correct" : "retry"}`}
              role="status"
            >
              <strong>
                {state.submittedChoice === task.check.correct
                  ? "That reading is best supported."
                  : "Reconsider this reading."}{" "}
                Best-supported choice: {"ABCD"[task.check.correct]}.
              </strong>
              <p>{task.check.explanation}</p>
              <small>
                This explanation is authored from the chapter catalog. You can
                change your choice and try again.
              </small>
            </div>
          )}
        </fieldset>
      )}
      <section
        className="practice-writing"
        aria-labelledby="practice-writing-title"
      >
        <div className="eyebrow">
          {mode === "daily"
            ? "02 · WRITE A RESPONSE"
            : mode === "short"
              ? skillNames[task.skill]
              : "EXPLAIN YOUR REASONING"}
        </div>
        <h3 id="practice-writing-title">
          {mode === "understanding"
            ? "What detail supports your choice?"
            : task.question}
        </h3>
        <p className="muted">
          {mode === "understanding"
            ? "Explain why your chosen reading fits the detail, or record how you changed your mind after checking."
            : task.hint}
        </p>
        {task.skill === 1 && mode !== "understanding" && (
          <details className="paper-details">
            <summary>
              Two catalog readings to compare <ChevronDown size={16} />
            </summary>
            <p>
              <strong>Reading 1.</strong> {task.block.readingA}
            </p>
            <p>
              <strong>Reading 2.</strong> {task.block.readingB}
            </p>
          </details>
        )}
        <label className="draft-label">
          My editable draft <span>{words} words · saved in this browser</span>
          <textarea
            rows={6}
            maxLength={8000}
            value={state.draft}
            onChange={e => update({ draft: e.target.value })}
            placeholder="Start with a specific detail, explain what it suggests, then make your judgement…"
          />
        </label>
      </section>
      <div className="button-set review-actions">
        <button
          className="button primary"
          onClick={() => update({ revealed: !state.revealed })}
        >
          {state.revealed ? <EyeOff size={16} /> : <Eye size={16} />}
          {state.revealed
            ? "Hide study points"
            : "Reveal authored study points"}
        </button>
        <button
          className="button outline"
          disabled={!state.draft.trim()}
          onClick={() => onTutor(taskDiscussion(feedbackTask, response))}
        >
          <Sparkles size={16} />
          Prepare AI draft analysis
        </button>
      </div>
      <p className="practice-feedback-note">
        Self-check is your own review. Study points and models are
        site-authored. AI draft analysis is optional AO1–AO4 guidance, not an
        official mark, teacher assessment or automated plagiarism detection.
        Opening the tutor prepares a message; only Send shares it with the AI
        service.
      </p>
      {state.revealed && (
        <section className="answer-panel practice-review">
          <div className="eyebrow">
            {mode === "daily" ? "03 · REVIEW & REVISE" : "SELF-CHECK"}
          </div>
          <h3>Study points, then your judgement</h3>
          <ul>
            {task.studyPoints.map(point => (
              <li key={point}>{point}</li>
            ))}
          </ul>
          <details className="paper-details">
            <summary>
              Authored model / study response <ChevronDown size={16} />
            </summary>
            <blockquote>{task.model}</blockquote>
            <p className="muted">
              One possible reading from the catalog, not a Cambridge model
              answer. Scene and critical paraphrases must not be quoted as
              Achebe's wording.
            </p>
          </details>
          <div className="ao-checks">
            {objectives.map(o => (
              <label key={o.id}>
                <input
                  type="checkbox"
                  checked={state.checks.includes(o.id)}
                  onChange={e =>
                    update({
                      checks: e.target.checked
                        ? [...state.checks, o.id]
                        : state.checks.filter(id => id !== o.id),
                    })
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
          <p className="muted">
            Tick only what your draft actually does. Unticked points can guide
            your next revision; these checks are not a score.
          </p>
          <button
            className="button outline"
            disabled={!state.draft.trim()}
            onClick={() => update({ reviewed: true })}
          >
            <CheckCircle2 size={16} />
            {state.reviewed ? "Response reviewed" : "I've reviewed my response"}
          </button>
        </section>
      )}
      <div className="practice-finish">
        {mode === "daily" && (
          <>
            <button
              className="button primary"
              disabled={steps !== 3 || state.completed}
              onClick={() => update({ completed: true })}
            >
              <CheckCircle2 size={16} />
              {state.completed
                ? "Today's practice reviewed"
                : "Finish today's practice"}
            </button>
            <p className="muted" role="status">
              {state.completed
                ? "Saved for today. You can still edit your draft; editing reopens your review."
                : "Complete the three steps to record today as reviewed. A wrong choice still counts as practice."}
            </p>
          </>
        )}
        <SubmitPractice
          mode={mode}
          taskKey={key}
          question={question}
          response={response}
          practiceDate={mode === "daily" ? date : undefined}
        />
        <p className="fine-print">
          Your practice stays private until you choose to submit it to a class.
          AI analysis does not submit your work.
        </p>
      </div>
    </div>
  );
}
function PracticeText({
  task,
  onStudy,
}: {
  task: Task;
  onStudy: (chapter: number) => void;
}) {
  return (
    <article className="practice-source-card">
      <div className="eyebrow">
        <BookOpen size={15} />
        {sourceLabels[blockKind(task.block)]}
      </div>
      <h3>{task.block.group}</h3>
      <p className="muted">{task.block.locator}</p>
      <p className="passage-text">
        {blockKind(task.block) === "achebe-quotation"
          ? `“${task.block.passage}”`
          : task.block.passage}
      </p>
      <ul className="muted">
        {(task.block.sources ?? []).map((source, i) => (
          <li key={i}>
            <a href={source.url} target="_blank" rel="noreferrer">
              {source.author} · {source.title}
            </a>{" "}
            · {source.locator}
            <br />
            {source.support}
          </li>
        ))}
      </ul>
      <details className="paper-details">
        <summary>
          Scene context <ChevronDown size={16} />
        </summary>
        <p>
          <strong>Before:</strong> {task.scene.before}
        </p>
        <p>
          <strong>After:</strong> {task.scene.after}
        </p>
      </details>
      <button
        className="text-button"
        onClick={() => onStudy(task.scene.chapter)}
      >
        Open the original chapter notes <ArrowRight size={15} />
      </button>
    </article>
  );
}
