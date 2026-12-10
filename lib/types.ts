export type FillRow = {
  ts: string;
  mint: string;
  symbol: string;
  buy: boolean;
  volUsd: number;
  fillUsd: number;
  candleUsd: number | null;
  leakUsd: number;
  bps: number | null;
  unmatched: boolean;
  timeframe: "1m" | "15m" | "1h" | null;
};

export type LeakPayload = {
  wallet: string;
  windowStart: string;
  windowEnd: string;
  leakUsd: number;
  notionalUsd: number;
  bps: number;
  matched: number;
  unmatched: number;
  fills: FillRow[];
  label: string;
};

export type SizeStep = {
  usd: number;
  outAmount: number | null;
  impliedUsd: number | null;
  bps: number | null;
  ok: boolean;
};

export type SizePayload = {
  mint: string;
  symbol: string;
  usd: number;
  cgPrice: number | null;
  poolLiquidityUsd: number | null;
  maxUsdFor50bps: number | null;
  steps: SizeStep[];
  inMint: string;
  inDecimals: number;
};
