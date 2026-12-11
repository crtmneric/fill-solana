# Fill

How much did the DEX take?

Fill prints a 30-day execution-quality receipt for any Solana wallet: each swap versus the CoinGecko candle close, then a next-trade sizer capped at 50 bps. One number. Optional Jupiter swap with minOut.

Built for the [Long Tail](https://superteam.fun/earn/hackathon/long-tail) hackathon, **Trading & Financial Markets** track only. Twin stays on Analytics.

- Live: [fill-solana.vercel.app](https://fill-solana.vercel.app)
- GitHub: [crtmneric/fill-solana](https://github.com/crtmneric/fill-solana)

**Data provided by [CoinGecko](https://www.coingecko.com/en/api).**

## Screenshots

| Land | Leak |
| --- | --- |
| ![Land](docs/land.png) | ![Leak](docs/leak.png) |

| Size | Cap |
| --- | --- |
| ![Size](docs/size.png) | ![Cap](docs/cap.png) |

## Setup

Windows / PowerShell:

```powershell
npm install
copy .env.example .env.local
# edit .env.local and paste your CoinGecko Analyst/Pro key
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Paste a Solana address, or print a preset. No wallet required to read a leak.

```
COINGECKO_API_KEY=          # required, server-only
SOLANA_RPC_URL=             # optional, public RPC is enough for one swap
```

Never commit `.env.local`. The key is read only in `app/api/*`.

### Deploy (Vercel)

```powershell
npx vercel login
npx vercel env add COINGECKO_API_KEY
npx vercel --prod
```

## How CoinGecko is used

Every fill and candle comes from the CoinGecko Pro API (`https://pro-api.coingecko.com/api/v3`, header `x-cg-pro-api-key`). Calls run on the server over IPv4 (`family: 4`). Successful responses are cached for 60 seconds. Failures are never cached. Unmatched fills are shown as unmatched — never invented.

| Endpoint | Why |
| --- | --- |
| `GET /onchain/networks/solana/wallets/{address}/trades` | 30-day DEX fills |
| `GET /onchain/networks/solana/tokens/{address}/ohlcv/minute` (then 15m / 1h if needed) | Candle close at fill time |
| `GET /onchain/networks/solana/tokens/{address}` | Symbol, decimals, last price |
| `GET /onchain/networks/solana/tokens/{address}/pools` | Top-pool liquidity for the sizer |
| `GET /simple/token_price/solana` | Live last used in the sizer |

**Leak:** quote-funded swaps only (SOL/USDC/USDT in or out). Fill USD versus the closest CoinGecko candle, preferring the 1-minute close. Buy overpay and sell underpay both count. Quote-to-quote skipped. The mid is labelled **vs CoinGecko candle close**, not a CLOB mid. Aggregator hops are not reconstructed.

## How Solana is used

- Receipts are Solana-address-scoped. CoinGecko’s Solana wallet and pool endpoints are the data layer.
- Size screen: Wallet Standard connect, then a Jupiter lite quote (`https://lite-api.jup.ag/swap/v1`) from USDC into the mint with `slippageBps=50` so minOut is on-chain. Paper trading is allowed — you do not have to send.

## Demo

Guest path: open the app → **Trader** → leak paper → **Size** → tap a mint (thin POPPY vs liquid WBTC) → Size it.

Swap path (optional): connect Phantom → Swap at 50 bps cap.

Sales cut (voice + title cards): [fill-solana.vercel.app/watch](https://fill-solana.vercel.app/watch) (also `/fill-demo.mp4`). Built like Twin: Edge TTS + Ken Burns stills. Superteam wants YouTube, Loom, or X — upload `docs/fill-demo.mp4` and paste that link.

Submit only on the [Trading listing](https://superteam.fun/earn/listing/long-tail-trading-and-financial-markets-with-coingecko-data/). Do not enter Analytics, Consumer, Agents, or Seeker with this repo.

## Risks

- CoinGecko’s 1-minute close is not a CLOB mid. We label it.
- Aggregator routes span several pools; we match the wallet trade’s token OHLCV, not every hop.
- Prop AMMs can quote rich and fill poor — Fill measures the fill, which is the point.
- Minute candles only cover ~16 hours per request. Older fills fall back to 15m / 1h. If no candle, the row is unmatched.

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind v4 · CoinGecko Pro API · Jupiter · Solana Wallet Adapter · Vercel
