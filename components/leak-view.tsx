"use client";

import type { LeakPayload } from "@/lib/types";
import { formatBps, formatUsd, shortAddress } from "@/lib/format";
import { Attribution } from "./attribution";
import { useCountUp } from "./use-count-up";

export function LeakView({ data }: { data: LeakPayload }) {
  const counted = useCountUp(data.leakUsd);
  const empty = data.matched === 0 && data.unmatched === 0;

  return (
    <article>
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[11px] tracking-[0.22em] text-mute uppercase">Fill</p>
          <p className="mt-2 font-serif text-[15px]">{shortAddress(data.wallet)}</p>
        </div>
        <p className="text-right text-[11px] leading-5 text-mute">
          30-day fills
          <br />
          {data.windowStart} → {data.windowEnd}
        </p>
      </header>

      <div className="mt-12 border-t border-rule pt-8">
        <p className="text-[12px] tracking-[0.16em] text-mute uppercase">leaked vs candle</p>
        <p className="font-serif tabular mt-3 text-[56px] leading-none text-loss">
          {empty ? "—" : formatUsd(counted)}
        </p>
        {!empty ? (
          <p className="mt-3 text-[15px] text-loss">{formatBps(data.bps)}</p>
        ) : null}
      </div>

      {empty ? (
        <p className="mt-8 text-[13px] leading-6 text-mute">
          No quote-funded DEX swaps in this window. Paste another wallet, or print a
          preset.
        </p>
      ) : (
        <dl className="mt-10 space-y-3 text-[13px]">
          <div className="flex justify-between">
            <dt className="text-mute">Notional</dt>
            <dd className="tabular">{formatUsd(data.notionalUsd)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-mute">Matched fills</dt>
            <dd className="tabular">{data.matched}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-mute">Unmatched</dt>
            <dd className="tabular">{data.unmatched}</dd>
          </div>
        </dl>
      )}

      {data.fills.length ? (
        <div className="mt-10 border-t border-rule pt-8">
          <p className="text-[12px] tracking-[0.16em] text-mute uppercase">Worst fills</p>
          <ul className="mt-5 space-y-4">
            {data.fills.slice(0, 8).map((f) => (
              <li key={`${f.ts}-${f.mint}`} className="text-[13px]">
                <div className="flex items-baseline justify-between">
                  <span>
                    {f.symbol} {f.buy ? "buy" : "sell"}
                  </span>
                  <span className="tabular text-loss">
                    {f.unmatched ? "—" : formatUsd(f.leakUsd, true)}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-mute">
                  {f.unmatched
                    ? "no candle"
                    : `${formatUsd(f.volUsd, true)} · ${formatBps(f.bps ?? 0)}`}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="mt-10 text-[12px] leading-5 text-mute">{data.label}</p>
      <div className="mt-6">
        <Attribution onPaper />
      </div>
    </article>
  );
}
