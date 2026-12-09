import { opening } from "./opening";

export const themes = {
  power: {
    cn: "权力与腐败",
    en: "Power & Corruption",
    color: "#2455c8",
    light: "#d4e2ff",
    faint: "#eef3ff",
    description:
      "关注礼物、款待与交易怎样模糊公职和私情。问一问：谁可以拒绝？拒绝要付出什么？",
    chapters: [1, 4, 7, 11, 12, 13],
  },
  voice: {
    cn: "叙述与反讽",
    en: "Voice & Irony",
    color: "#4678d0",
    light: "#dceaff",
    faint: "#f0f6ff",
    description:
      "区分奥迪利怎么讲、当时的他怎么想、读者现在知道什么。尤其留意他判断别人时无意透露的自身弱点。",
    chapters: [1, 3, 5, 6, 8, 13],
  },
  morality: {
    cn: "道德与共谋",
    en: "Morality & Complicity",
    color: "#236b9e",
    light: "#d4ecfa",
    faint: "#eff8fd",
    description:
      "把不同人物面对类似诱惑的选择放一起。拒绝金钱、接受帮助、利用权势，分别会怎样改变我们对人物的判断？",
    chapters: [2, 3, 8, 9, 11, 12],
  },
  gender: {
    cn: "性别与能动性",
    en: "Gender & Agency",
    color: "#4b56a0",
    light: "#e5e8ff",
    faint: "#f2f3ff",
    description:
      "留意谁说话、谁替别人说话。把奥迪利对埃尔茜或埃德娜动机的推断，与她们实际能决定的事分开。",
    chapters: [2, 5, 6, 7, 9, 10, 13],
  },
  postcolonial: {
    cn: "后殖民身份",
    en: "Postcolonial Identity",
    color: "#316b83",
    light: "#dceef4",
    faint: "#eff7fa",
    description:
      "观察独立后的官员怎样使用本地认同、英语或海外声望。要从当前选段的语言或行动出发，再联系历史背景。",
    chapters: [1, 2, 4, 5, 6, 13],
  },
} as const;
export type Theme = keyof typeof themes;
export const themeIds = Object.keys(themes) as Theme[];
export type Block = {
  passage: string;
  evidence: string;
  themes: Theme[];
  readingA: string;
  readingB: string;
  verdict: string;
  link: string;
};
export type Scene = {
  chapter: number;
  title: string;
  en: string;
  description: string;
  before: string;
  after: string;
  source: string;
  blocks: Block[];
  question: string;
  answer: string;
  checkpoints: string[];
  original?: boolean;
  location?: string;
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
  kind: string;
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
export const scenes: Scene[] = [opening, ...Object.values(loaded)].sort(
  (a, b) => a.chapter - b.chapter
);
export const bookURL =
  "https://www.penguinrandomhouse.com/books/407/a-man-of-the-people-by-chinua-achebe/";
export const encyclopediaURL =
  "https://www.britannica.com/biography/Chinua-Achebe";
export const criticismURL =
  "https://link.springer.com/chapter/10.1057/9780230375215_5";
export function chapterName(n: number) {
  return `第 ${String(n).padStart(2, "0")} 章`;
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
