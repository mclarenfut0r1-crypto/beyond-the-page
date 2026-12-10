import { describe, expect, it } from "vitest";
import { blockKind, scenes } from "./catalog";
import {
  checkResponse,
  dailyTask,
  dayNumber,
  emptyProgress,
  examClassSubmission,
  localPracticeDate,
  makeTask,
  progressSteps,
  skillNames,
  taskDiscussion,
  updateProgress,
} from "./practiceTasks";

describe("date-stable daily practice", () => {
  it("uses a local calendar date, including midnight and year boundaries", () => {
    expect(localPracticeDate(new Date(2026, 11, 31, 23, 59))).toBe(
      "2026-12-31"
    );
    expect(localPracticeDate(new Date(2027, 0, 1, 0, 0))).toBe("2027-01-01");
    expect(dayNumber("2027-01-01") - dayNumber("2026-12-31")).toBe(1);
    expect(dayNumber("2028-03-01") - dayNumber("2028-02-29")).toBe(1);
    for (const invalid of [
      "2026-02-29",
      "2026-13-01",
      "not-a-date",
      "2026-2-01",
    ])
      expect(() => dayNumber(invalid)).toThrow();
  });
  it("keeps the same task on a date and rotates both text and skill the next day", () => {
    const today = dailyTask("2026-12-10");
    expect(dailyTask("2026-12-10")).toEqual(today);
    const tomorrow = dailyTask("2026-12-11");
    expect(tomorrow.key).not.toBe(today.key);
    expect(tomorrow.scene.chapter).not.toBe(today.scene.chapter);
    expect(tomorrow.skill).not.toBe(today.skill);
    const tasks = Array.from({ length: 52 }, (_, i) => {
      const date = new Date(Date.UTC(2026, 11, 1 + i))
        .toISOString()
        .slice(0, 10);
      return dailyTask(date);
    });
    expect(new Set(tasks.map(t => t.scene.chapter)).size).toBe(13);
    expect(new Set(tasks.map(t => t.skill)).size).toBe(skillNames.length);
    expect(new Set(tasks.map(t => `${t.scene.chapter}:${t.skill}`)).size).toBe(
      52
    );
  });
  it("separates yesterday's editable draft and completed state from today's", () => {
    const yesterday = dailyTask("2026-12-09");
    const today = dailyTask("2026-12-10");
    const saved = {
      [yesterday.key]: {
        ...emptyProgress(),
        draft: "My earlier response",
        submittedChoice: 1,
        reviewed: true,
        completed: true,
      },
    };
    expect(saved[yesterday.key].draft).toBe("My earlier response");
    expect(saved[today.key] ?? emptyProgress()).toEqual(emptyProgress());
  });
});

describe("site-authored catalog exercises", () => {
  it("offers four distinct choices and a grounded explanation for every chapter and answer position", () => {
    const positions = new Set<number>();
    for (let chapterIndex = 0; chapterIndex < scenes.length; chapterIndex++) {
      for (let skill = 0; skill < 4; skill++) {
        const task = makeTask(chapterIndex, skill);
        expect(scenes[chapterIndex].blocks).toContain(task.block);
        expect(task.check.choices).toHaveLength(4);
        expect(new Set(task.check.choices).size).toBe(4);
        expect(task.check.correct).toBeGreaterThanOrEqual(0);
        expect(task.check.correct).toBeLessThan(4);
        expect(task.check.choices[task.check.correct].length).toBeGreaterThan(
          20
        );
        expect(task.check.explanation).toContain(task.block.verdict);
        expect(task.model).toBe(task.block.verdict);
        expect(task.studyPoints).toContain(task.block.link);
        expect(task.question).not.toBe(task.scene.question);
        positions.add(task.check.correct);
      }
    }
    expect(positions.size).toBe(4);
  });
  it("varies short writing tasks and preserves the exact catalog text", () => {
    const tasks = Array.from({ length: 24 }, (_, i) =>
      makeTask(i, i, Math.floor(i / 4) + 1)
    );
    expect(new Set(tasks.map(t => t.question)).size).toBe(24);
    for (const task of tasks) {
      expect(task.scene.blocks).toContain(task.block);
      if (blockKind(task.block) === "achebe-quotation")
        expect(task.block.passage).toContain(task.block.evidence);
      if (blockKind(task.block) === "study-paraphrase")
        expect(task.question).toContain("study paraphrase");
      if (blockKind(task.block) === "critical-paraphrase")
        expect(task.question).toContain("critical");
    }
  });
  it("prepares editable AO1–AO4 analysis without a network call or official mark", () => {
    const task = makeTask(0, 0);
    const discussion = taskDiscussion(task, "A student's complete draft");
    expect(discussion.kind).toBe(blockKind(task.block));
    expect(discussion.passage).toBe(task.block.passage);
    expect(discussion.prompt).toContain("AO1–AO4");
    expect(discussion.prompt).toContain(
      "not an official mark, teacher assessment or automated plagiarism detection"
    );
    expect(discussion.prompt).toContain(task.question);
    expect(discussion.prompt).toContain("A student's complete draft");
    const other = makeTask(1, 1);
    expect(taskDiscussion(other, "draft").kind).toBe(blockKind(other.block));
  });
});

describe("editable draft and honest review progress", () => {
  it("counts attempted checks rather than requiring the correct answer", () => {
    let state = emptyProgress();
    expect(progressSteps(state)).toBe(0);
    state = updateProgress(state, { choice: 3, submittedChoice: 3 });
    expect(progressSteps(state)).toBe(1);
    state = updateProgress(state, { draft: "My response" });
    expect(progressSteps(state)).toBe(2);
    state = updateProgress(state, { reviewed: true });
    expect(progressSteps(state)).toBe(3);
    state = updateProgress(state, { completed: true });
    expect(state.completed).toBe(true);
    expect(state.checks).toEqual([]); // Self-check boxes are not a score.
  });
  it("reopens review after editing, while retaining selected AO checks", () => {
    const state = {
      ...emptyProgress(),
      draft: "First draft",
      choice: 2,
      submittedChoice: 2,
      reviewed: true,
      completed: true,
      checks: ["AO1"],
    };
    const changed = updateProgress(state, { draft: "Revised draft" });
    expect(changed.completed).toBe(false);
    expect(changed.reviewed).toBe(false);
    expect(changed.checks).toEqual(["AO1"]);
    expect(state.draft).toBe("First draft");
    const choiceChanged = updateProgress(state, { choice: 1 });
    expect(choiceChanged.submittedChoice).toBeNull();
    expect(choiceChanged.completed).toBe(false);
  });
  it("does not complete empty work and includes full choice and reasoning for class submission", () => {
    expect(updateProgress(emptyProgress(), { completed: true }).completed).toBe(
      false
    );
    const task = makeTask(5, 2);
    const state = {
      ...emptyProgress(),
      choice: 2,
      submittedChoice: 2,
      draft: "My full reasoning\nSecond paragraph",
    };
    expect(checkResponse(task, state)).toContain(
      `Selected C: ${task.check.choices[2]}`
    );
    expect(checkResponse(task, state)).toContain(state.draft);
    expect(checkResponse(task, emptyProgress())).toBe("");
    expect(
      checkResponse(task, {
        ...emptyProgress(),
        draft: "Reasoning without a selected choice",
      })
    ).toContain("No choice selected");
  });
  it.each(["A", "B"] as const)(
    "preserves the entire submitted Section %s question and answer",
    section => {
      const question =
        "Full question? Include all its qualifications and instructions.";
      const answer = "Paragraph with exact student wording.\n\n".repeat(150);
      const result = examClassSubmission(
        "exam:original",
        section,
        question,
        answer
      );
      expect(result.mode).toBe("exam");
      expect(result.taskKey).toBe("exam:original");
      expect(result.question).toContain(`Section ${section}`);
      expect(result.question.endsWith(question)).toBe(true);
      expect(result.response).toBe(answer);
    }
  );
});

// Exercise the new contract even while the chapter bank is being populated.
describe("curated card integrity", () => {
  it("grounds non-first-card quizzes in the card actually displayed", () => {
    for (let chapter = 0; chapter < scenes.length; chapter++) {
      for (let at = 0; at < scenes[chapter].blocks.length; at++) {
        const task = makeTask(chapter, at, at);
        expect(task.block).toBe(scenes[chapter].blocks[at]);
        expect(task.check.stem).toContain(task.block.group);
        expect(task.check.choices[task.check.correct]).toBe(task.block.verdict);
        expect(task.check.explanation).toContain(task.block.readingB);
        expect(task.check.stem).not.toContain("No one can deny");
      }
    }
  });
  it("rotates through every actual card count rather than only chapter openings", () => {
    for (let chapter = 0; chapter < scenes.length; chapter++) {
      const seen = new Set(
        Array.from(
          { length: scenes[chapter].blocks.length },
          (_, cycle) => makeTask(chapter + cycle * scenes.length, 0).block
        )
      );
      expect(seen.size).toBe(scenes[chapter].blocks.length);
    }
  });
  it("treats critical cards as secondary even if a legacy original flag is present", () => {
    const scene = scenes[0];
    const old = scene.blocks[1];
    scene.blocks[1] = {
      ...old,
      kind: "critic",
      original: true,
      group: "Critical argument about patronage",
      passage: "A critic interprets patronage as a test of independence.",
      evidence: "The critical interpretation of patronage",
      locator: "Chapter 1 · Critical perspective",
      sources: [
        {
          author: "Named critic",
          title: "Critical essay",
          url: "https://example.com/essay",
          locator: "Section 2",
          support: "An argument about patronage",
        },
      ],
    };
    try {
      for (let skill = 0; skill < 4; skill++) {
        const task = makeTask(0, skill, 1);
        const request = taskDiscussion(task, "My draft");
        expect(request.kind).toBe("critical-paraphrase");
        expect(request.passage).toBe(scene.blocks[1].passage);
        expect(task.question).toContain("critical");
        expect(task.question).not.toContain("supplied Achebe quotation");
        expect(request.context).toContain("Named critic");
        expect(request.context).toContain("An argument about patronage");
      }
    } finally {
      scene.blocks[1] = old;
    }
  });
  it("versions evidence, judgements and rotated choices without modifying saved attempts", () => {
    const scene = scenes[0];
    const original = scene.blocks[0];
    const before = makeTask(0, 0, 0);
    const saved = {
      [before.key]: { ...emptyProgress(), draft: "Original saved words" },
    };
    try {
      scene.blocks[0] = {
        ...original,
        verdict: "A changed qualified judgement.",
      };
      const changed = makeTask(0, 0, 0);
      expect(changed.key).not.toBe(before.key);
      expect(saved[changed.key]).toBeUndefined();
      expect(saved[before.key].draft).toBe("Original saved words");
    } finally {
      scene.blocks[0] = original;
    }
    const rotated = makeTask(scenes.length, 0, 0);
    expect(rotated.key).not.toBe(before.key);
    expect(before.key).toContain("curated-v2-");
  });
});
