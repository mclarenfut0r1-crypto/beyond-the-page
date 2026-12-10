export const sourceKinds = [
  "achebe-quotation",
  "study-paraphrase",
  "critical-paraphrase",
  "student-extract",
] as const;

export type SourceKind = (typeof sourceKinds)[number];

export const sourceLabels: Record<SourceKind, string> = {
  "achebe-quotation": "Achebe quotation",
  "study-paraphrase": "Scene study paraphrase",
  "critical-paraphrase": "Critical paraphrase · Secondary source",
  "student-extract": "Your imported extract",
};
