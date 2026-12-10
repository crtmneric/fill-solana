import https from "node:https";
import { USDC } from "./quotes";
import { cgGet, num, type PoolsResponse } from "./coingecko";
import { parseSolanaAddress } from "./address";
import type { SizePayload, SizeStep } from "./types";

const SIZES = [100, 250, 500, 1000, 2500, 5000, 10000, 25000];
const USDC_DECIMALS = 6;
const CAP_BPS = 50;

type JupQuote = {
  outAmount: string;
};

type TokenMeta = {
  data: {
    attributes: {
      name?: string;
      symbol?: string;
      decimals?: number;
      price_usd?: string | null;
    };
  };
};

function jupGet(href: string): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = https.get(href, { timeout: 15_000, family: 4 }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk) => chunks.push(chunk as Buffer));
      res.on("end", () => {
        resolve({
          status: res.statusCode ?? 0,
          body: Buffer.concat(chunks).toString("utf8"),
        });
      });
    });
    req.on("timeout", () => {
      req.destroy();
      reject(new Error("timeout"));
    });
    req.on("error", reject);
  });
}

async function jupQuote(outputMint: string, usd: number): Promise<JupQuote | null> {
  const amount = Math.round(usd * 10 ** USDC_DECIMALS);
  const url = new URL("https://lite-api.jup.ag/swap/v1/quote");
  url.searchParams.set("inputMint", USDC);
  url.searchParams.set("outputMint", outputMint);
  url.searchParams.set("amount", String(amount));
  url.searchParams.set("slippageBps", String(CAP_BPS));
  url.searchParams.set("restrictIntermediateTokens", "true");
  try {
    const { status, body } = await jupGet(url.toString());
    if (status >= 400) return null;
    return JSON.parse(body) as JupQuote;
  } catch {
    return null;
  }
}

export async function loadSize(mintRaw: string, usdRaw: number): Promise<SizePayload> {
  const mint = parseSolanaAddress(mintRaw);
  if (!mint) throw new Error("Not a Solana mint");
  const usd = Math.min(Math.max(usdRaw || 1000, 10), 100_000);

  let symbol = mint.slice(0, 4);
  let cgPrice: number | null = null;
  let decimals = 6;
  try {
    const info = await cgGet<TokenMeta>(`/onchain/networks/solana/tokens/${mint}`);
    symbol = info.data?.attributes?.symbol || symbol;
    cgPrice = num(info.data?.attributes?.price_usd) || null;
    decimals = info.data?.attributes?.decimals ?? 6;
  } catch {
    /* unmatched price is allowed */
  }

  try {
    const simple = await cgGet<Record<string, { usd?: number }>>("/simple/token_price/solana", {
      contract_addresses: mint,
      vs_currencies: "usd",
    });
    const last = num(Object.values(simple)[0]?.usd);
    if (last > 0) cgPrice = last;
  } catch {
    /* keep on-chain token last */
  }

  let poolLiquidityUsd: number | null = null;
  try {
    const pools = await cgGet<PoolsResponse>(`/onchain/networks/solana/tokens/${mint}/pools`, {
      page: 1,
    });
    poolLiquidityUsd = pools.data?.[0] ? num(pools.data[0].attributes.reserve_in_usd) : null;
  } catch {
    poolLiquidityUsd = null;
  }

  const walk = [...new Set([usd, ...SIZES])].sort((a, b) => a - b);
  const steps: SizeStep[] = [];
  let maxUsdFor50bps: number | null = null;

  for (const size of walk) {
    const quote = await jupQuote(mint, size);
    if (!quote || !cgPrice || cgPrice <= 0) {
      steps.push({ usd: size, outAmount: null, impliedUsd: null, bps: null, ok: false });
      continue;
    }
    const tokens = Number(quote.outAmount) / 10 ** decimals;
    const implied = tokens > 0 ? size / tokens : null;
    const bps =
      implied && implied > 0 ? (Math.abs(implied - cgPrice) / cgPrice) * 10_000 : null;
    const ok = bps !== null && bps <= CAP_BPS;
    if (ok) maxUsdFor50bps = size;
    steps.push({
      usd: size,
      outAmount: Number(quote.outAmount),
      impliedUsd: implied,
      bps,
      ok,
    });
  }

  return {
    mint,
    symbol,
    usd,
    cgPrice,
    poolLiquidityUsd,
    maxUsdFor50bps,
    steps,
    inMint: USDC,
    inDecimals: USDC_DECIMALS,
  };
}
