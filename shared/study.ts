export const sourceKinds = [
  "achebe-quotation",
  "study-paraphrase",
  "student-extract",
] as const;

export type SourceKind = (typeof sourceKinds)[number];

export const sourceLabels: Record<SourceKind, string> = {
  "achebe-quotation": "Achebe quotation",
  "study-paraphrase": "Study paraphrase",
  "student-extract": "Your imported extract",
};
