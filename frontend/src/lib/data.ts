export type VerifStatus = "verified" | "in_progress" | "pending" | "unchecked";
export type CheckResult = "ok" | "further" | "nodata";

export type MapPlot = {
  code: string;
  location: string;
  size: number;
  beacons: { id: string; lat: number; lng: number }[];
  shape: [number, number][];
  centre: [number, number];
};

export const ANNUAL_ACCESS_FEE = 30000;
export const naira = (n: number) => "₦" + Math.round(n).toLocaleString("en-NG");
