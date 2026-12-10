import { isQuoteMint } from "./quotes";
import {
  cgGet,
  num,
  paginate,
  CoinGeckoError,
  type OhlcvResponse,
  type TokenResponse,
  type TradesResponse,
} from "./coingecko";
import type { FillRow, LeakPayload } from "./types";

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function candleClose(list: number[][], tsSec: number, maxDist: number): number | null {
  if (!list.length) return null;
  let best: number[] | null = null;
  let bestDist = Infinity;
  for (const row of list) {
    const dist = Math.abs(row[0] - tsSec);
    if (dist < bestDist) {
      bestDist = dist;
      best = row;
    }
  }
  if (!best || bestDist > maxDist) return null;
  const close = best[4];
  return close > 0 ? close : null;
}

type CandlePack = {
  list: number[][];
  timeframe: "1m" | "15m" | "1h";
  maxDist: number;
};

const OHLCV_SPECS: Array<{
  timeframe: CandlePack["timeframe"];
  tf: "minute" | "hour";
  aggregate: number;
  maxDist: number;
}> = [
  { timeframe: "1m", tf: "minute", aggregate: 1, maxDist: 120 },
  { timeframe: "15m", tf: "minute", aggregate: 15, maxDist: 15 * 60 * 2 },
  { timeframe: "1h", tf: "hour", aggregate: 1, maxDist: 3600 * 2 },
];

async function fetchOhlcv(
  mint: string,
  newestSec: number,
  spec: (typeof OHLCV_SPECS)[number],
): Promise<CandlePack> {
  try {
    const body = await cgGet<OhlcvResponse>(
      `/onchain/networks/solana/tokens/${mint}/ohlcv/${spec.tf}`,
      {
        aggregate: spec.aggregate,
        currency: "usd",
        limit: 1000,
        before_timestamp: newestSec + 60,
      },
    );
    return {
      list: body.data?.attributes?.ohlcv_list ?? [],
      timeframe: spec.timeframe,
      maxDist: spec.maxDist,
    };
  } catch (err) {
    if (err instanceof CoinGeckoError && (err.status === 404 || err.status === 502)) {
      return { list: [], timeframe: spec.timeframe, maxDist: spec.maxDist };
    }
    throw err;
  }
}

function closeFromPacks(packs: CandlePack[], tsSec: number) {
  for (const pack of packs) {
    const close = candleClose(pack.list, tsSec, pack.maxDist);
    if (close) return { close, timeframe: pack.timeframe };
  }
  return { close: null, timeframe: null };
}

export async function loadLeak(wallet: string): Promise<LeakPayload> {
  const end = new Date();
  const start = new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
  const windowStart = isoDate(start);
  const windowEnd = isoDate(end);

  const trades = await paginate<TradesResponse>(
    `/onchain/networks/solana/wallets/${wallet}/trades`,
    { from: windowStart, to: windowEnd, include_anomalous: false },
    6,
  );

  type Raw = {
    ts: string;
    mint: string;
    buy: boolean;
    vol: number;
    fill: number;
  };
  const raw: Raw[] = [];
  for (const t of trades) {
    const a = t.attributes;
    if (a.is_anomalous) continue;
    const fromQ = isQuoteMint(a.from_token_address);
    const toQ = isQuoteMint(a.to_token_address);
    if (fromQ && toQ) continue;
    if (!fromQ && !toQ) continue;
    const vol = num(a.volume_in_usd);
    if (vol <= 0) continue;
    const buy = fromQ && !toQ;
    const mint = buy ? a.to_token_address : a.from_token_address;
    const fill = buy ? num(a.price_to_in_usd) : num(a.price_from_in_usd);
    if (fill <= 0) continue;
    raw.push({ ts: a.block_timestamp, mint, buy, vol, fill });
  }

  const byMint = new Map<string, Raw[]>();
  for (const r of raw) {
    const list = byMint.get(r.mint) ?? [];
    list.push(r);
    byMint.set(r.mint, list);
  }

  const symbols = new Map<string, string>();
  const fills: FillRow[] = [];
  let leakUsd = 0;
  let notionalUsd = 0;
  let matched = 0;
  let unmatched = 0;

  await Promise.all(
    [...byMint.entries()].map(async ([mint, list]) => {
      const times = list.map((r) => Math.floor(new Date(r.ts).getTime() / 1000));
      const newest = Math.max(...times);
      const packs: CandlePack[] = [];
      for (const spec of OHLCV_SPECS) {
        const stillOpen = list.some((r) => {
          const ts = Math.floor(new Date(r.ts).getTime() / 1000);
          return !closeFromPacks(packs, ts).close;
        });
        if (packs.length && !stillOpen) break;
        packs.push(await fetchOhlcv(mint, newest, spec));
      }
      let symbol = mint.slice(0, 4);
      try {
        const info = await cgGet<TokenResponse>(`/onchain/networks/solana/tokens/${mint}`);
        symbol = info.data?.attributes?.symbol || symbol;
        symbols.set(mint, symbol);
      } catch {
        symbols.set(mint, symbol);
      }
      for (const r of list) {
        const ts = Math.floor(new Date(r.ts).getTime() / 1000);
        const { close, timeframe } = closeFromPacks(packs, ts);
        if (!close) {
          unmatched += 1;
          fills.push({
            ts: r.ts,
            mint,
            symbol,
            buy: r.buy,
            volUsd: r.vol,
            fillUsd: r.fill,
            candleUsd: null,
            leakUsd: 0,
            bps: null,
            unmatched: true,
            timeframe: null,
          });
          continue;
        }
        const overpay = r.buy ? r.fill > close : r.fill < close;
        const slip = Math.abs(r.fill - close) / close;
        const leak = overpay ? r.vol * slip : 0;
        leakUsd += leak;
        notionalUsd += r.vol;
        matched += 1;
        fills.push({
          ts: r.ts,
          mint,
          symbol,
          buy: r.buy,
          volUsd: r.vol,
          fillUsd: r.fill,
          candleUsd: close,
          leakUsd: leak,
          bps: slip * 10_000,
          unmatched: false,
          timeframe,
        });
      }
    }),
  );

  fills.sort((a, b) => b.leakUsd - a.leakUsd);
  const bps = notionalUsd > 0 ? (leakUsd / notionalUsd) * 10_000 : 0;

  return {
    wallet,
    windowStart,
    windowEnd,
    leakUsd,
    notionalUsd,
    bps,
    matched,
    unmatched,
    fills: fills.slice(0, 40),
    label: "vs CoinGecko candle close — not a CLOB mid",
  };
}
