import {
  blockKind,
  scenes,
  type Block,
  type Discussion,
  type Scene,
} from "./catalog";

export type PracticeMode = "daily" | "short" | "understanding" | "exam";
export const skillNames = [
  "Evidence to inference",
  "Compare two readings",
  "Narrative choices",
  "Defend a judgement",
] as const;
export type Task = {
  key: string;
  scene: Scene;
  block: Block;
  skill: number;
  question: string;
  hint: string;
  model: string;
  studyPoints: string[];
  check: {
    stem: string;
    choices: string[];
    correct: number;
    explanation: string;
  };
};

// Task identities include the material and question revision, so saved work never
// follows a reused card offset into different evidence. Old keys remain stored.
export function practiceRevision(value: unknown): string {
  let hash = 2166136261;
  for (const char of JSON.stringify(value)) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return `curated-v2-${(hash >>> 0).toString(36)}`;
}

export function localPracticeDate(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
export function dayNumber(date: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date))
    throw new Error("Expected a YYYY-MM-DD practice date");
  const time = Date.parse(`${date}T00:00:00Z`);
  if (
    !Number.isFinite(time) ||
    new Date(time).toISOString().slice(0, 10) !== date
  )
    throw new Error("Invalid practice date");
  return Math.floor(time / 86400000);
}
const mod = (n: number, length: number) => ((n % length) + length) % length;

export function makeTask(
  index: number,
  skill: number,
  blockIndex?: number
): Task {
  const scene = scenes[mod(index, scenes.length)];
  const at = mod(
    blockIndex ?? Math.floor(index / scenes.length),
    scene.blocks.length
  );
  const block = scene.blocks[at];
  const kind = blockKind(block);
  const s = mod(skill, skillNames.length);
  const detail =
    kind === "achebe-quotation"
      ? `the supplied Achebe quotation “${block.evidence}”`
      : kind === "critical-paraphrase"
        ? `the secondary critical interpretation in “${block.group}”`
        : `the scene detail ‘${block.evidence}’ in the study paraphrase`;
  const questions =
    kind === "critical-paraphrase"
      ? [
          `Using ${detail}, explain the critic's argument in 2–3 sentences. Distinguish it from evidence about the novel's events.`,
          `Compare the two readings of ${detail}. Write 3–4 sentences testing the critical argument against the supplied scene context and identifying evidence you would check in your own copy.`,
          `Using ${detail}, explain how the critic interprets viewpoint, contrast or narrative order. Write 2–3 sentences; do not analyse the paraphrase's words as Achebe's language.`,
          `Make a qualified judgement about ${detail}. Write 3–4 sentences explaining what supports the argument and what primary evidence would test it.`,
        ]
      : [
          `Using ${detail}, explain what we can infer about a character or relationship. Write 2–3 sentences that separate the detail from your inference.`,
          `Compare the two study readings of ${detail}. Write 3–4 sentences deciding which is better supported, while recognising what the other reading adds.`,
          `Explain how viewpoint, contrast or the order of events shapes our response to ${detail}. Write 2–3 sentences. With a paraphrase, discuss narrative choices rather than invented wording from the novel.`,
          `Make a defensible personal judgement about ${detail}. Write 3–4 sentences that connect your judgement to evidence and acknowledge one qualification.`,
        ];
  const hints = [
    "Start with a specific detail. Use ‘suggests’ to make the inference explicit.",
    "Give each reading a fair hearing, then weigh the evidence rather than choosing by preference.",
    "Identify a narrative choice and explain the change it makes to the reader's expectations.",
    "A convincing judgement can include a limit. Explain why the detail earns your response.",
  ];
  // Every check belongs to the displayed card, including non-first cards.
  // The correct reading is the card's qualified model sentence, not an old
  // chapter-opening prompt. Distractors test attribution and inference limits.
  const authoredChoices = [
    block.verdict,
    kind === "critical-paraphrase"
      ? "The critic's interpretation is Achebe's exact wording and can be quoted as dialogue from the novel."
      : kind === "study-paraphrase"
        ? "The scene summary's vocabulary proves how Achebe phrases this moment in the novel."
        : "This quotation gives an objective account independent of its speaker and narrative context.",
    `The evidence in “${block.group}” settles every character's motives, so no qualification is needed.`,
    `The readings in “${block.group}” are equally persuasive regardless of the evidence or chapter context.`,
  ];
  const correct = mod(index + s + at, 4);
  const choices = authoredChoices.map(
    (_, i) => authoredChoices[mod(i - correct, 4)]
  );
  return {
    key: `ch${scene.chapter}:block${at}:skill${s}:${practiceRevision([block, scene.before, scene.after, questions[s], choices, correct])}`,
    scene,
    block,
    skill: s,
    question: questions[s],
    hint: hints[s],
    model: block.verdict,
    studyPoints: [block.readingA, block.readingB, block.link],
    check: {
      stem: `Which reading of “${block.group}” is best supported by this card?`,
      choices,
      correct,
      explanation: `${block.readingA} Alternative reading: ${block.readingB} Study judgement: ${block.verdict}`,
    },
  };
}
export function dailyTask(date: string): Task {
  const day = dayNumber(date);
  const task = makeTask(day, day);
  return { ...task, key: `daily:${date}:${task.key}` };
}
export type TaskProgress = {
  draft: string;
  choice: number | null;
  submittedChoice: number | null;
  revealed: boolean;
  checks: string[];
  reviewed: boolean;
  completed: boolean;
};
export function emptyProgress(): TaskProgress {
  return {
    draft: "",
    choice: null,
    submittedChoice: null,
    revealed: false,
    checks: [],
    reviewed: false,
    completed: false,
  };
}
export function progressSteps(state: TaskProgress): number {
  return (
    Number(state.submittedChoice !== null) +
    Number(!!state.draft.trim()) +
    Number(state.reviewed)
  );
}
export function updateProgress(
  state: TaskProgress,
  patch: Partial<TaskProgress>
): TaskProgress {
  const next = { ...state, ...patch };
  if (patch.draft !== undefined && patch.draft !== state.draft) {
    next.reviewed = false;
    next.completed = false;
  }
  if (patch.choice !== undefined && patch.choice !== state.choice) {
    if (patch.submittedChoice === undefined) next.submittedChoice = null;
    next.reviewed = false;
    next.completed = false;
  }
  if (next.completed && progressSteps(next) !== 3) next.completed = false;
  return next;
}
export function checkResponse(task: Task, state: TaskProgress): string {
  const selected = state.submittedChoice ?? state.choice;
  if (selected === null && !state.draft.trim()) return "";
  return `${selected === null ? "No choice selected" : `Selected ${"ABCD"[selected]}: ${task.check.choices[selected]}`}\n\nReasoning / revised response:\n${state.draft}`;
}
export function examClassSubmission(
  taskKey: string,
  section: "A" | "B",
  question: string,
  response: string
) {
  return {
    mode: "exam" as const,
    taskKey,
    question: `${section === "B" ? "Section B · Whole-text essay" : "Section A · Extract analysis"}\n${question}`,
    response,
  };
}
export function taskDiscussion(task: Task, draft: string): Discussion {
  return {
    title: `Draft analysis · Chapter ${task.scene.chapter} · ${skillNames[task.skill]}`,
    kind: blockKind(task.block),
    passage: task.block.passage,
    evidence: task.block.evidence,
    context: `Site-authored practice. Question: ${task.question}\nSource locator: ${task.block.locator}. Sources: ${(task.block.sources ?? []).map(source => `${source.author}, ${source.title}, ${source.locator}: ${source.support} (${source.url})`).join("; ")}\nCatalog reading: ${task.block.verdict}\nConnection: ${task.block.link}`,
    prompt: `Analyse my draft using AO1–AO4: evidence, meaning, writer's choices and informed personal response. Identify one strength and one gap, then suggest one revision. This is AI draft analysis, not an official mark, teacher assessment or automated plagiarism detection. Distinguish Achebe quotations, scene study paraphrases and secondary critical arguments.\n\nQuestion: ${task.question}\n\nMy draft:\n${draft}`,
  };
}
