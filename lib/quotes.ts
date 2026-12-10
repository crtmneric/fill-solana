export const QUOTE_MINTS = new Set(
  [
    "So11111111111111111111111111111111111111112",
    "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
    "USD1ttGY1N17NEEHLmELoe9XG6C9czSW7nbmKcqeMUP",
    "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo",
  ].map((m) => m.toLowerCase()),
);

export const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

export function isQuoteMint(address: string | null | undefined): boolean {
  if (!address) return false;
  return QUOTE_MINTS.has(address.toLowerCase());
}
