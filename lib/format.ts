const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const moneyFine = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

export function formatUsd(value: number, fine = false): string {
  if (!Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  if (fine && abs > 0 && abs < 0.01) {
    const compact = `$${Number(abs.toPrecision(3))}`;
    return value < 0 ? `−${compact}` : compact;
  }
  const formatted = (fine && abs < 1000 ? moneyFine : money).format(abs);
  if (value < 0) return `−${formatted}`;
  return formatted;
}

export function formatSignedUsd(value: number): string {
  const abs = Math.abs(value);
  const formatted = (abs < 1000 ? moneyFine : money).format(abs);
  if (value > 0) return `+${formatted}`;
  if (value < 0) return `−${formatted}`;
  return formatted;
}

export function formatBps(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return `${Math.round(value)} bps`;
}

export function shortAddress(address: string): string {
  if (address.length < 10) return address;
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}
