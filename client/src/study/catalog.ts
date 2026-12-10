import type { SourceKind } from "@shared/study";

export const themes = {
  power: {
    en: "Power & Corruption",
    color: "#2455c8",
    light: "#d4e2ff",
    faint: "#eef3ff",
    description:
      "Notice when hospitality, a gift or a favour crosses into public business. Who can afford to refuse?",
  },
  voice: {
    en: "Voice & Irony",
    color: "#4678d0",
    light: "#dceaff",
    faint: "#f0f6ff",
    description:
      "Separate what Odili thought at the time from what he says in hindsight. Where does his account invite you to judge him differently from how he judges himself?",
  },
  morality: {
    en: "Morality & Complicity",
    color: "#236b9e",
    light: "#d4ecfa",
    faint: "#eff8fd",
    description:
      "Compare the choices people make when offered money, help or protection. The cost of holding to a principle can differ from one character to another.",
  },
  gender: {
    en: "Gender & Agency",
    color: "#4b56a0",
    light: "#e5e8ff",
    faint: "#f2f3ff",
    description:
      "Ask who speaks, who acts and who gets spoken for. Compare what Elsie or Edna can decide with what Odili assumes each woman wants.",
  },
  postcolonial: {
    en: "Postcolonial Identity",
    color: "#316b83",
    light: "#dceef4",
    faint: "#eff7fa",
    description:
      "Notice when politicians appeal to local loyalties, foreign recognition or different ways of speaking. Start with the detail in the extract before bringing in history.",
  },
} as const;
export type Theme = keyof typeof themes;
export const themeIds = Object.keys(themes) as Theme[];
export type Block = {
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
export const openingAttribution =
  "Chinua Achebe, A Man of the People, Chapter 1, opening paragraph. The excerpts are not consecutive. Page numbers vary by edition.";

export function chapterName(n: number) {
  return `Chapter ${String(n).padStart(2, "0")}`;
}

export function chapterDiscussion(scene: Scene, index: number): Discussion {
  const block = scene.blocks[index] ?? scene.blocks[0];
  const nearby = block.original
    ? scene.blocks.filter(b => b.original)
    : scene.blocks.filter(b => b.group === block.group && !b.original);
  return {
    title: `${chapterName(scene.chapter)} · ${scene.title}`,
    kind: block.original ? "achebe-quotation" : "study-paraphrase",
    passage: nearby.map(b => b.passage).join("\n"),
    evidence: block.evidence,
    notebook: { key: `chapter:${scene.chapter}`, tags: block.themes },
    context: `Scene: ${block.group}\nBefore: ${scene.before}\nAfter: ${scene.after}\nReading note: ${block.link}`,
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
