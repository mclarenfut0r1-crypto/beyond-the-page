import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Practice } from "./Practice";
import { PracticeActivities } from "./PracticeActivities";
import { Tutor } from "./Tutor";
import { dailyTask, emptyProgress, taskDiscussion } from "./practiceTasks";

vi.stubGlobal("React", React);
const storage = vi.hoisted(() => new Map<string, unknown>());
vi.mock("./ui", () => ({
  useLocal: (key: string, initial: unknown) => [
    storage.get(key) ?? initial,
    () => {},
    false,
  ],
  ExtLink: ({ children }: { children: React.ReactNode }) =>
    React.createElement("a", null, children),
  Sheet: ({ children, title }: { children: React.ReactNode; title: string }) =>
    React.createElement("section", { "aria-label": title }, children),
}));
vi.mock("./classroom/Classroom", () => ({
  SubmitPractice: (props: Record<string, string>) =>
    React.createElement(
      "button",
      { "data-submit": JSON.stringify(props) },
      "Submit to class"
    ),
}));
const noop = () => {};
beforeEach(() => {
  storage.clear();
});
const decode = (text: string) =>
  text
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
function submission(html: string): Record<string, string> {
  const attr = html.match(/data-submit="([^"]+)"/);
  if (!attr) throw new Error("Missing explicit class submission control");
  return JSON.parse(decode(attr[1]));
}

describe("practice UI contracts without a browser", () => {
  it("defaults to the daily task rather than the exam", () => {
    const html = renderToStaticMarkup(
      React.createElement(Practice, {
        passages: [],
        onStudy: noop,
        onTutor: noop,
        onSyllabus: noop,
      })
    );
    expect(html).toContain("A little practice, every day.");
    expect(html).not.toContain("One question · 45 minutes");
    expect(submission(html).mode).toBe("daily");
  });
  it("renders four separately labeled radio choices below the stem", () => {
    const date = "2026-12-10";
    const html = renderToStaticMarkup(
      React.createElement(PracticeActivities, {
        mode: "understanding",
        date,
        onStudy: noop,
        onTutor: noop,
      })
    );
    expect((html.match(/type="radio"/g) ?? []).length).toBe(4);
    for (const letter of "ABCD") expect(html).toContain(`Choice ${letter}:`);
    expect(html.indexOf("practice-check-stem")).toBeLessThan(
      html.indexOf("practice-choices")
    );
    expect((html.match(/class="practice-choice /g) ?? []).length).toBe(4);
  });
  it("hands the full daily question, choices, editable answer and date to class submission", () => {
    const date = "2026-12-10";
    const task = dailyTask(date);
    storage.set("practice-daily", {
      [task.key]: {
        ...emptyProgress(),
        draft: "My complete editable draft\nA second paragraph",
        choice: 1,
        submittedChoice: 1,
      },
    });
    const html = renderToStaticMarkup(
      React.createElement(PracticeActivities, {
        mode: "daily",
        date,
        onStudy: noop,
        onTutor: noop,
      })
    );
    const props = submission(html);
    expect(props.taskKey).toBe(task.key);
    expect(props.practiceDate).toBe(date);
    expect(props.question).toContain(task.question);
    for (const choice of task.check.choices)
      expect(props.question).toContain(choice);
    expect(props.response).toContain("Selected B:");
    expect(props.response).toContain(
      "My complete editable draft\nA second paragraph"
    );
    expect(html).toContain("only Send shares it");
  });
  it.each(["short", "understanding"] as const)(
    "offers explicit class submission in %s mode",
    mode => {
      const html = renderToStaticMarkup(
        React.createElement(PracticeActivities, {
          mode,
          date: "2026-12-10",
          onStudy: noop,
          onTutor: noop,
        })
      );
      expect(submission(html).mode).toBe(mode);
      expect(submission(html).question.length).toBeGreaterThan(40);
      expect(submission(html).practiceDate).toBeUndefined();
      expect(html).toContain("stays private until you choose");
    }
  );
  it("prepares an editable tutor request without sending or replacing it with quick prompts", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const session = taskDiscussion(
      dailyTask("2026-12-10"),
      "My analysis draft"
    );
    const html = renderToStaticMarkup(
      React.createElement(Tutor, { session, onClose: noop, onSave: noop })
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(html).toContain("Nothing is sent until you select Send.");
    expect(html).toContain("My analysis draft");
    expect(html).toContain("Send to tutor");
    expect(html).not.toContain("What makes this moment powerful?");
    expect(html).toContain("not an official mark");
    expect(html).toContain("automated plagiarism detection");
    vi.unstubAllGlobals();
    vi.stubGlobal("React", React);
  });
});
