"use client";

import { useEffect, useMemo, useState } from "react";
import { VersionedTransaction } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import type { LeakPayload, SizePayload } from "@/lib/types";
import { formatBps, formatUsd, shortAddress } from "@/lib/format";
import { USDC } from "@/lib/quotes";
import { Attribution } from "./attribution";

export function SizeView({ data }: { data: LeakPayload }) {
  const uniqueFills = (() => {
    const seen = new Set<string>();
    const out: LeakPayload["fills"] = [];
    for (const f of data.fills) {
      if (f.unmatched || seen.has(f.mint)) continue;
      seen.add(f.mint);
      out.push(f);
    }
    return out.sort((a, b) => b.volUsd - a.volUsd);
  })();
  const defaultMint = uniqueFills[0]?.mint ?? "";
  const [mint, setMint] = useState(defaultMint);
  const [usd, setUsd] = useState("1000");
  const [size, setSize] = useState<SizePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sig, setSig] = useState<string | null>(null);
  const { connection } = useConnection();
  const { publicKey, sendTransaction, connected } = useWallet();
  const { setVisible } = useWalletModal();

  const worst = uniqueFills.slice(0, 6);

  async function run(nextMint = mint, nextUsd = usd) {
    const parsed = Number(nextUsd);
    if (!nextMint) {
      setError("Pick a mint");
      return;
    }
    setBusy(true);
    setError(null);
    setSig(null);
    try {
      const res = await fetch(`/api/size?mint=${nextMint}&usd=${parsed || 1000}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Size failed");
      setSize(body as SizePayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Size failed");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (defaultMint) void run(defaultMint, "1000");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultMint]);

  async function swap() {
    if (!connected || !publicKey) {
      setVisible(true);
      return;
    }
    if (!size?.maxUsdFor50bps || !size.cgPrice) {
      setError("No size under 50 bps");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const amount = Math.round(size.maxUsdFor50bps * 10 ** size.inDecimals);
      const quoteRes = await fetch(
        `https://lite-api.jup.ag/swap/v1/quote?inputMint=${USDC}&outputMint=${size.mint}&amount=${amount}&slippageBps=50`,
      );
      if (!quoteRes.ok) throw new Error("Jupiter quote failed");
      const quoteResponse = await quoteRes.json();
      const swapRes = await fetch("https://lite-api.jup.ag/swap/v1/swap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quoteResponse,
          userPublicKey: publicKey.toBase58(),
          wrapAndUnwrapSol: true,
          dynamicComputeUnitLimit: true,
        }),
      });
      if (!swapRes.ok) throw new Error("Jupiter swap failed");
      const { swapTransaction } = (await swapRes.json()) as { swapTransaction: string };
      const tx = VersionedTransaction.deserialize(Buffer.from(swapTransaction, "base64"));
      const signature = await sendTransaction(tx, connection);
      setSig(signature);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Swap failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article>
      <p className="text-[11px] tracking-[0.22em] text-mute uppercase">Size</p>
      <h2 className="font-serif mt-3 text-[28px] leading-tight">Max size for 50 bps</h2>
      <p className="mt-4 text-[14px] leading-6 text-mute">
        Jupiter quote versus CoinGecko’s last. Cap is encoded as minOut. Paper trading is
        fine — you do not have to send.
      </p>

      <label className="mt-8 block text-[11px] tracking-[0.16em] text-mute uppercase">
        Mint
      </label>
      <input
        type="text"
        value={mint}
        onChange={(e) => setMint(e.target.value)}
        className="mt-2 w-full border-0 border-b border-ink/20 bg-transparent pb-2 text-[13px] outline-none"
      />
      {worst.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {worst.map((f) => (
            <button
              key={f.mint}
              type="button"
              onClick={() => {
                setMint(f.mint);
                void run(f.mint, usd);
              }}
              className="text-[11px] tracking-wide text-mute uppercase"
            >
              {f.symbol}
            </button>
          ))}
        </div>
      ) : null}

      <label className="mt-8 block text-[11px] tracking-[0.16em] text-mute uppercase">
        USD in USDC
      </label>
      <input
        type="number"
        min={10}
        value={usd}
        onChange={(e) => setUsd(e.target.value)}
        className="mt-2 w-full border-0 border-b border-ink/20 bg-transparent pb-2 text-[15px] outline-none"
      />
      <button
        type="button"
        onClick={() => void run()}
        disabled={busy}
        className="mt-6 text-[13px] tracking-[0.18em] uppercase disabled:opacity-50"
      >
        {busy ? "Quoting…" : "Size it"}
      </button>

      {error ? <p className="mt-4 text-[13px] text-loss">{error}</p> : null}

      {size ? (
        <div className="mt-10 border-t border-rule pt-8">
          <p className="text-[12px] tracking-[0.16em] text-mute uppercase">
            {size.symbol} · vs CoinGecko last
          </p>
          <p className="font-serif mt-3 text-[40px] leading-none">
            {size.maxUsdFor50bps ? formatUsd(size.maxUsdFor50bps) : "none"}
          </p>
          <p className="mt-3 text-[13px] text-mute">
            Last {size.cgPrice ? formatUsd(size.cgPrice, true) : "—"}. Pool{" "}
            {size.poolLiquidityUsd ? formatUsd(size.poolLiquidityUsd) : "—"}.
          </p>
          <ul className="mt-6 space-y-2 text-[12px]">
            {size.steps.map((s) => (
              <li key={s.usd} className="flex justify-between">
                <span className="tabular">{formatUsd(s.usd)}</span>
                <span className={s.ok ? "text-win" : "text-loss"}>
                  {s.bps === null ? "—" : formatBps(s.bps)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => void swap()}
        disabled={busy || !size?.maxUsdFor50bps}
        className="mt-10 w-full border border-ink py-3 text-[13px] tracking-[0.18em] uppercase disabled:opacity-50"
      >
        {busy ? "Signing…" : connected ? "Swap at 50 bps cap" : "Connect wallet"}
      </button>

      {sig ? (
        <a
          href={`https://solscan.io/tx/${sig}`}
          target="_blank"
          rel="noreferrer"
          className="mt-4 block text-[12px] text-mute"
        >
          Solscan {shortAddress(sig)}
        </a>
      ) : null}

      <div className="mt-8">
        <Attribution onPaper />
      </div>
    </article>
  );
}
