import { scenes, type Block, type Discussion, type Scene } from "./catalog";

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

// These are site-authored understanding checks, matched to the first catalog
// annotation in each chapter. They are not Cambridge questions or mark schemes.
const checks = [
  {
    stem: "What is the strongest effect of the opening fragment ‘No one can deny’?",
    choices: [
      "It makes a personal judgement sound impossible to challenge.",
      "It proves that every villager has freely voted for Nanga.",
      "It removes Odili's viewpoint from the story.",
      "It establishes that Nanga never faces criticism.",
    ],
    why: "The absolute ‘No one’ excludes dissent. The fragment supplies rhetorical certainty, not evidence of a vote or the absence of criticism.",
  },
  {
    stem: "How should we read Odili's claim that teaching gives him independence?",
    choices: [
      "His career choice supports it, but later temptations will test it.",
      "His job proves that he can never depend on a patron.",
      "His account gives us direct access to every teacher's motives.",
      "The claim establishes that civil servants have no public duties.",
    ],
    why: "The career choice supplies evidence of a principle. Nanga's invitation creates a later test; a claim about one choice cannot guarantee every future decision.",
  },
  {
    stem: "What does Odili's envy of Peter's pleasure help us understand?",
    choices: [
      "His insecurity is exposed, while admitting it can build trust.",
      "Peter's earnings make him financially richer than Odili.",
      "Odili is incapable of valuing anything beyond money.",
      "The narrator conceals every unflattering feeling.",
    ],
    why: "Peter's satisfaction reverses the expected emotional advantage of employer over servant. Odili openly admits envy, so the passage supports both insecurity and candour.",
  },
  {
    stem: "What can Nanga's early start establish most securely?",
    choices: [
      "He makes an effort, though the purpose of his activity still needs scrutiny.",
      "His energy guarantees that every political decision serves the public.",
      "He is too lazy to leave the house for work.",
      "Odili's admiration gives an objective account of all government work.",
    ],
    why: "The early departure establishes effort. The later road discussion tests its purpose, while Odili's amazement shows how easily energy can impress him.",
  },
  {
    stem: "What does Jean's decision to keep the dinner invitation open support?",
    choices: [
      "She has practical authority as host; later intimacy does not prove an earlier plan.",
      "She has already told Odili she intends to become intimate with him.",
      "She cannot hold a gathering without her husband.",
      "John's departure ends every social arrangement.",
    ],
    why: "Continuing the invitation shows Jean acting independently. A later event cannot by itself establish her intention at this earlier moment.",
  },
  {
    stem: "Why does the placement of Odili's reassurance about Elsie matter?",
    choices: [
      "After his encounter with Jean, the reassurance can sound defensive.",
      "It proves that he has been consistently faithful to Elsie.",
      "It takes place before the reader has heard of Jean.",
      "It removes the reader's ability to question his intentions.",
    ],
    why: "The sequence places his claim after conduct that complicates it. Continued interest is more securely supported than fidelity; narration can manage an impression without settling it.",
  },
  {
    stem: "What do the compliments and request for Nanga's speech establish?",
    choices: [
      "They show favourable reception rather than proving intellectual merit.",
      "They confirm Odili's admiration for Nanga's literary expertise.",
      "They guarantee that the press is independent of the minister.",
      "They prevent the speech from reaching a wider audience.",
    ],
    why: "A request for the speech extends its circulation. Praise tells us about reception; the later recollection of payment makes the independence of that praise worth testing.",
  },
  {
    stem: "What is the most defensible reading of Nanga's standing and bodyguard?",
    choices: [
      "They create a real obstacle; Odili's response will reveal whom his resistance serves.",
      "They prove Odili has already developed a wholly public reform programme.",
      "They mean that leaving the house instantly restores Odili's power.",
      "They show Nanga has no protection against a direct attack.",
    ],
    why: "Official status and physical protection explain the unequal power. Odili's attention to striking back also leaves wounded pride in view; the obstacle alone does not establish a public motive.",
  },
  {
    stem: "What does the encounter with Josiah's boycott do to the narrative sequence?",
    choices: [
      "It interrupts the expected continuation of Odili's private revenge with a public moral test.",
      "It resolves Odili's relationship with Edna before he meets her.",
      "It proves that Odili returns only to help Josiah's customers.",
      "It removes the village's response to exploitation from the chapter.",
    ],
    why: "Odili leaves an invitation from friends and returns toward his private plan. The commotion at Josiah's shop redirects attention to another person's exploitation before that plan resumes.",
  },
  {
    stem: "What can Odili's two-hour wait tell us about his pursuit of Edna?",
    choices: [
      "It suggests persistence, while the setting keeps self-interest in view.",
      "It proves Edna has agreed to his plan.",
      "It shows Odili controls precisely when Edna arrives.",
      "It establishes that his earlier revenge motive never existed.",
    ],
    why: "Waiting can show commitment, but Edna's delayed arrival frustrates his arranged approach. His concealed purpose keeps the persistence open to a self-interested reading.",
  },
  {
    stem: "How should we test Odili's claim that he now wants Edna for her own sake?",
    choices: [
      "Recognise the reported change, then ask whether he listens to her own wishes.",
      "Accept the claim as proof that all earlier motives are erased.",
      "Treat his narration as Edna's direct account of her feelings.",
      "Conclude that Edna can no longer make her own decisions.",
    ],
    why: "Odili reports a change from the revenge plan, but he benefits from that account. Edna's subsequent letter provides a better test of whether he attends to her as a person.",
  },
  {
    stem: "What does the argument about refusing Nanga's money reveal?",
    choices: [
      "A real ethical difference remains entangled with defensive family pride.",
      "Father and son share exactly the same view of the offer.",
      "Refusal proves Odili has no personal feelings about his father.",
      "Party membership fully answers every practical concern about money.",
    ],
    why: "The father sees a practical opportunity while Odili invokes party commitment. His reply supports independence but leaves the older man's practical concern and their personal tensions unresolved.",
  },
  {
    stem: "Why is the Crier's announcement of unanimous support troubling?",
    choices: [
      "The decision precedes consultation, so unanimity looks manufactured.",
      "Every villager is shown debating and freely agreeing first.",
      "The announcement gives all dissenters an equal chance to speak.",
      "Pressure on the village proves its support is freely chosen.",
    ],
    why: "The Crier reports an already-made decision. Pressure may explain why leaders seek agreement, but the absence of consultation undermines the claim of freely chosen unanimity.",
  },
];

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

export function makeTask(index: number, skill: number, blockIndex = 0): Task {
  const scene = scenes[mod(index, scenes.length)];
  const block = scene.blocks[mod(blockIndex, scene.blocks.length)];
  const s = mod(skill, skillNames.length);
  const detail = block.original
    ? `the fragment “${block.evidence}”`
    : `the detail ‘${block.evidence}’ in the study paraphrase`;
  const questions = [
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
  const authored = checks[scene.chapter - 1];
  // Rotate the correct answer's position without randomising it on rerender.
  const correct = mod(index + s, 4);
  const choices = authored.choices.map(
    (_, i) => authored.choices[mod(i - correct, 4)]
  );
  return {
    key: `ch${scene.chapter}:block${mod(blockIndex, scene.blocks.length)}:skill${s}`,
    scene,
    block,
    skill: s,
    question: questions[s],
    hint: hints[s],
    model:
      s === 1
        ? `${block.readingA} ${block.readingB} ${block.verdict}`
        : `${block.readingA} ${block.verdict}`,
    studyPoints: [block.readingA, block.readingB, block.link],
    check: {
      stem: authored.stem,
      choices,
      correct,
      explanation: `${authored.why} Catalog study judgement: ${scene.blocks[0].verdict}`,
    },
  };
}
export function dailyTask(date: string): Task {
  const day = dayNumber(date);
  return {
    ...makeTask(day, day),
    key: `daily:${date}:${makeTask(day, day).key}`,
  };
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
    kind: task.block.original ? "achebe-quotation" : "study-paraphrase",
    passage: task.block.passage,
    evidence: task.block.evidence,
    context: `Site-authored practice. Question: ${task.question}\nCatalog reading: ${task.block.verdict}\nConnection: ${task.block.link}`,
    prompt: `Analyse my draft using AO1–AO4: evidence, meaning, writer's choices and informed personal response. Identify one strength and one gap, then suggest one revision. This is AI draft analysis, not an official mark, teacher assessment or automated plagiarism detection. Distinguish study paraphrases from exact quotations.\n\nQuestion: ${task.question}\n\nMy draft:\n${draft}`,
  };
}
