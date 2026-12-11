export const metadata = {
  title: "Fill — demo",
  description:
    "How much did the DEX take? Leak versus the CoinGecko candle, then a 50 bps size cap.",
};

export default function Watch() {
  return (
    <main className="flex min-h-full flex-col items-center px-6 py-16">
      <div className="w-full max-w-[960px]">
        <p className="font-serif text-[13px] tracking-[0.22em] text-mute uppercase">Fill</p>
        <h1 className="font-serif mt-6 text-[36px] leading-[1.05] text-paper sm:text-[48px]">
          How much did the DEX take?
        </h1>
        <video
          className="mt-12 w-full bg-black"
          src="/fill-demo.mp4"
          poster="/demo-poster.png"
          controls
          playsInline
          preload="metadata"
        />
        <p className="mt-8 text-[14px] text-mute">
          Ninety-six seconds. Voice, title cards, the leak, then a 50 bps cap. Data provided by CoinGecko.
        </p>
        <a
          href="/"
          className="mt-8 inline-block text-[13px] tracking-[0.18em] text-paper uppercase"
        >
          Print a leak
        </a>
      </div>
    </main>
  );
}
