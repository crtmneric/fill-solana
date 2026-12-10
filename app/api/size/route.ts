import { NextResponse } from "next/server";
import { CoinGeckoError } from "@/lib/coingecko";
import { loadSize } from "@/lib/size";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const mint = url.searchParams.get("mint") ?? "";
  const usd = Number(url.searchParams.get("usd") ?? "1000");
  try {
    const size = await loadSize(mint, usd);
    return NextResponse.json(size);
  } catch (err) {
    if (err instanceof CoinGeckoError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const message = err instanceof Error ? err.message : "Size failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
