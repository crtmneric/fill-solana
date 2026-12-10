import "server-only";
import dns from "node:dns";
import https from "node:https";

dns.setDefaultResultOrder("ipv4first");

const BASE = "https://pro-api.coingecko.com/api/v3";
const SUCCESS_TTL_MS = 60_000;
const FETCH_TIMEOUT_MS = 20_000;

type CacheEntry = { expires: number; body: unknown };
const successCache = new Map<string, CacheEntry>();

export class CoinGeckoError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "CoinGeckoError";
    this.status = status;
  }
}

function apiKey(): string {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new CoinGeckoError("COINGECKO_API_KEY is not set", 500);
  return key;
}

export async function cgGet<T>(
  path: string,
  params?: Record<string, string | number | boolean | undefined>,
): Promise<T> {
  const url = new URL(path.startsWith("http") ? path : `${BASE}${path}`);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined) continue;
      url.searchParams.set(k, String(v));
    }
  }
  const cacheKey = url.toString();
  const hit = successCache.get(cacheKey);
  if (hit && hit.expires > Date.now()) return hit.body as T;

  try {
    const { status, body } = await httpsJson(url.toString(), {
      accept: "application/json",
      "x-cg-pro-api-key": apiKey(),
    });
    if (status >= 400) {
      throw new CoinGeckoError(
        `CoinGecko ${status} on ${path}`,
        status === 429 ? 429 : status === 404 ? 404 : 502,
      );
    }
    const parsed = JSON.parse(body) as T;
    successCache.set(cacheKey, { expires: Date.now() + SUCCESS_TTL_MS, body: parsed });
    return parsed;
  } catch (err) {
    if (err instanceof CoinGeckoError) throw err;
    const detail = err instanceof Error ? err.message : "unknown";
    throw new CoinGeckoError(`CoinGecko request failed on ${path}: ${detail}`, 504);
  }
}

function httpsJson(
  href: string,
  headers: Record<string, string>,
): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = https.get(href, { headers, timeout: FETCH_TIMEOUT_MS, family: 4 }, (res) => {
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

export type Trade = {
  id: string;
  attributes: {
    block_timestamp: string;
    kind: string;
    from_token_address: string;
    to_token_address: string;
    from_token_amount: string;
    to_token_amount: string;
    price_from_in_usd: string;
    price_to_in_usd: string;
    volume_in_usd: string;
    is_anomalous?: boolean;
  };
};

export type TradesResponse = {
  data: Trade[];
  meta: { next_cursor: string | null };
};

export type OhlcvResponse = {
  data: { attributes: { ohlcv_list: number[][] } };
};

export type TokenPriceResponse = {
  data: { attributes: { token_prices: Record<string, string> } };
};

export type PoolsResponse = {
  data: Array<{
    attributes: {
      name?: string;
      reserve_in_usd?: string;
      address?: string;
    };
  }>;
};

export type TokenResponse = {
  data: {
    attributes: {
      name?: string;
      symbol?: string;
      price_usd?: string | null;
    };
  };
};

export async function paginate<
  T extends { data: unknown[]; meta: { next_cursor: string | null } },
>(path: string, params: Record<string, string | number | boolean | undefined>, maxPages = 6) {
  const out: T["data"] = [];
  let cursor: string | undefined;
  for (let page = 0; page < maxPages; page += 1) {
    const body = await cgGet<T>(path, { ...params, cursor, per_page: 300 });
    out.push(...body.data);
    const next = body.meta?.next_cursor;
    if (!next) break;
    cursor = next;
  }
  return out;
}

export function num(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}
