"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { LeakPayload } from "@/lib/types";
import { PaperFrame } from "./paper-frame";
import { LeakView } from "./leak-view";
import { SizeView } from "./size-view";
import { WalletProviders } from "./wallet-providers";

type View = "leak" | "size";

export function LeakShell({ address }: { address: string }) {
  const [data, setData] = useState<LeakPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>("leak");
  const [rpcUrl, setRpcUrl] = useState<string | undefined>();

  const load = useCallback(async () => {
    setError(null);
    setData(null);
    try {
      const res = await fetch(`/api/leak/${address}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "CoinGecko timed out");
      setData(body as LeakPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "CoinGecko timed out");
    }
  }, [address]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    fetch("/api/rpc")
      .then((r) => r.json())
      .then((b) => setRpcUrl(b.rpcUrl))
      .catch(() => setRpcUrl(undefined));
  }, []);

  return (
      <div className="flex min-h-full flex-col">
        <header className="flex items-center justify-between px-6 py-5 text-[12px] tracking-[0.16em] text-paper/60 uppercase">
          <Link href="/" className="text-paper/80">
            Fill
          </Link>
          <button type="button" onClick={() => void load()} className="text-paper/50">
            Reprint
          </button>
        </header>

        <div className="flex-1">
          {error ? (
            <PaperFrame>
              <p className="font-serif text-[28px] leading-tight">CoinGecko timed out</p>
              <p className="mt-4 text-[14px] text-mute">{error}</p>
              <button
                type="button"
                onClick={() => void load()}
                className="mt-8 text-[13px] tracking-[0.18em] uppercase"
              >
                Retry
              </button>
            </PaperFrame>
          ) : null}

          {!data && !error ? (
            <PaperFrame printing>
              <p className="text-[11px] tracking-[0.22em] text-mute uppercase">Fill</p>
              <p className="font-serif mt-10 text-[40px] leading-none text-mute">····</p>
              <p className="mt-6 text-[13px] text-mute">Matching candles…</p>
            </PaperFrame>
          ) : null}

          {data ? (
            <PaperFrame printing>
              {view === "leak" ? (
                <LeakView data={data} />
              ) : (
                <WalletProviders rpcUrl={rpcUrl}>
                  <SizeView data={data} />
                </WalletProviders>
              )}
            </PaperFrame>
          ) : null}
        </div>

        {data ? (
          <nav className="sticky bottom-0 flex justify-center gap-8 bg-ink/90 px-6 py-4 text-[12px] tracking-[0.18em] text-mute uppercase backdrop-blur">
            {(
              [
                ["leak", "Leak"],
                ["size", "Size"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={view === id ? "text-paper" : ""}
              >
                {label}
              </button>
            ))}
          </nav>
        ) : null}
      </div>
  );
}
