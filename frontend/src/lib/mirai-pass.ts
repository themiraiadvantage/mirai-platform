export const PASS_VERDICTS = ["Good", "Watch", "Moderate", "Information"] as const;
export type PassVerdict = (typeof PASS_VERDICTS)[number];

export type PassSuitability = {
  use: string;
  verdict: Extract<PassVerdict, "Good" | "Watch">;
  why: string;
};

export type PassFinding = {
  id: string;
  title: string;
  verdict: PassVerdict;
  finding: string;
  meaning: string;
  next: string;
};

export type MiraiPass = {
  id: string;
  reportNo: string;
  reportDate: string;
  surveyor: string;
  size: string;
  coordinate: string;
  summary: string;
  suitability: PassSuitability[];
  findings: PassFinding[];
  beforePayment: string[];
  disclaimer: string;
  published: boolean;
  version: number;
  updatedAt: string;
};
