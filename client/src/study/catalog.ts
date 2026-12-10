import type { SourceKind } from "@shared/study";

export const themes = {
  power: {
    en: "Power & Corruption",
    color: "#873313",
    light: "#DCC4BC",
    faint: "#E2DAD7",
    description:
      "Notice when hospitality, a gift or a favour crosses into public business. Who can afford to refuse?",
  },
  voice: {
    en: "Voice & Irony",
    color: "#713B2B",
    light: "#D8CEC7",
    faint: "#E1DCDA",
    description:
      "Separate what Odili thought at the time from what he says in hindsight. Where does his account invite you to judge him differently from how he judges himself?",
  },
  morality: {
    en: "Morality & Complicity",
    color: "#303030",
    light: "#C9C9C9",
    faint: "#DFDFDF",
    description:
      "Compare the choices people make when offered money, help or protection. The cost of holding to a principle can differ from one character to another.",
  },
  gender: {
    en: "Gender & Agency",
    color: "#444444",
    light: "#D2D2D2",
    faint: "#E4E4E4",
    description:
      "Ask who speaks, who acts and who gets spoken for. Compare what Elsie or Edna can decide with what Odili assumes each woman wants.",
  },
  postcolonial: {
    en: "Postcolonial Identity",
    color: "#55483F",
    light: "#D2CBC5",
    faint: "#E0DDDA",
    description:
      "Notice when politicians appeal to local loyalties, foreign recognition or different ways of speaking. Start with the detail in the extract before bringing in history.",
  },
} as const;
export type Theme = keyof typeof themes;
export const themeIds = Object.keys(themes) as Theme[];
export type CardSource = {
  author: string;
  title: string;
  url: string;
  locator: string;
  support: string;
};
export type Block = {
  kind: "primary" | "scene" | "critic";
  locator: string;
  sources: CardSource[];
  group: string;
  passage: string;
  evidence: string;
  themes: Theme[];
  readingA: string;
  readingB: string;
  verdict: string;
  link: string;
  original?: true;
};
export type Scene = {
  chapter: number;
  title: string;
  description: string;
  before: string;
  after: string;
  source: string;
  blocks: Block[];
  question: string;
  answer: string;
  checkpoints: string[];
};
export type Note = {
  id: string;
  quote: string;
  text: string;
  themes: Theme[];
  at?: number;
  visibility?: "private" | "class" | "public";
  classId?: number | null;
  location?: string;
  reference?: string;
};
export type PrivatePassage = {
  id: string;
  title: string;
  meta: string;
  text: string;
};
export type Discussion = {
  title: string;
  kind: SourceKind;
  passage: string;
  evidence: string;
  context: string;
  prompt?: string;
  notebook?: { key: string; at?: number; tags?: Theme[] };
};
const loaded: Record<string, Scene> = import.meta.glob("./scene-*.json", {
  import: "default",
  eager: true,
});
export const scenes = Object.values(loaded).sort(
  (a, b) => a.chapter - b.chapter
);
export const annotationCount = scenes.reduce(
  (count, scene) => count + scene.blocks.length,
  0
);
export const bookURL =
  "https://www.penguinrandomhouse.com/books/407/a-man-of-the-people-by-chinua-achebe/";
export const encyclopediaURL =
  "https://www.britannica.com/biography/Chinua-Achebe";
export const criticismURL =
  "https://link.springer.com/chapter/10.1057/9780230375215_5";
export function chapterName(n: number) {
  return `Chapter ${String(n).padStart(2, "0")}`;
}

export function blockKind(block: Block): SourceKind {
  if (block.kind === "critic") return "critical-paraphrase";
  return block.kind === "primary" ? "achebe-quotation" : "study-paraphrase";
}

export function chapterDiscussion(scene: Scene, index: number): Discussion {
  const block = scene.blocks[index] ?? scene.blocks[0];
  const sources = (block.sources ?? []).map(
    s => `${s.author}: ${s.title}, ${s.locator}. ${s.support} ${s.url}`
  );
  return {
    title: `${chapterName(scene.chapter)} · ${block.group}`,
    kind: blockKind(block),
    passage: block.passage,
    evidence: block.evidence,
    notebook: {
      key: `chapter:${scene.chapter}`,
      at: scene.blocks.indexOf(block),
      tags: block.themes,
    },
    context: [block.locator, block.link, ...sources].filter(Boolean).join("\n"),
  };
}

export function useableThemes(list: unknown): Theme[] {
  return Array.isArray(list)
    ? [
        ...new Set(
          list.filter(
            (x): x is Theme =>
              typeof x === "string" && themeIds.includes(x as Theme)
          )
        ),
      ]
    : [];
}

export function splitPassage(text: string): { text: string; start: number }[] {
  const paragraphs = Array.from(
    text.matchAll(/\S[\s\S]*?(?=\r?\n\s*\r?\n|$)/g)
  );
  return paragraphs.flatMap(p => {
    const base = p.index!;
    const segmenter =
      typeof Intl.Segmenter === "function"
        ? new Intl.Segmenter("en", { granularity: "sentence" })
        : null;
    const all = segmenter
      ? Array.from(segmenter.segment(p[0]), s => ({
          segment: s.segment,
          index: s.index,
        }))
      : Array.from(p[0].matchAll(/[^.!?]+[.!?]*|[.!?]+/g), m => ({
          segment: m[0],
          index: m.index!,
        }));
    const segments = all.filter(s => s.segment.trim());
    const chunks = [];
    for (let i = 0; i < segments.length; ) {
      const remaining = segments.length - i;
      const size = remaining === 4 ? 2 : Math.min(3, remaining);
      const a = segments[i];
      const b = segments[i + size - 1];
      const raw = p[0].slice(a.index, b.index + b.segment.length);
      if (raw.trim())
        chunks.push({
          text: raw.trim(),
          start: base + a.index + raw.length - raw.trimStart().length,
        });
      i += size;
    }
    return chunks;
  });
}
