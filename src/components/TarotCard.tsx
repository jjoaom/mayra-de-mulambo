type TarotCardProps = {
  src: string;
  className?: string;
  /** 'art' = sigilo dentro da moldura; 'cover' = arte ocupa a carta inteira. */
  variant?: 'art' | 'cover';
};

/** Carta de tarô decorativa. Puramente ilustrativa. */
export function TarotCard({ src, className = '', variant = 'art' }: TarotCardProps) {
  if (variant === 'cover') {
    return (
      <div
        className={`relative h-full w-full overflow-hidden rounded-[6px] border border-transparent bg-[#0c0706] shadow-[0_0_0_1px_oklch(1_0_0/0.12),0_10px_24px_-8px_rgba(0,0,0,0.75),0_26px_48px_-14px_rgba(0,0,0,0.95)] ${className}`}
      >
        <img
          src={src}
          alt=""
          width={832}
          height={1248}
          loading="eager"
          decoding="async"
          className="h-full w-full object-cover outline outline-1 -outline-offset-1 outline-[oklch(1_0_0/0.1)]"
        />
      </div>
    );
  }

  return (
    <div
      className={`h-full w-full overflow-hidden rounded-[5px] border border-parchment/45 bg-[linear-gradient(160deg,#34221f_0%,#1b1211_55%,#0f0a09_100%)] p-[6%] shadow-[0_22px_40px_-16px_rgba(0,0,0,0.95),inset_0_0_0_1px_rgba(0,0,0,0.65)] ${className}`}
    >
      <div className="flex h-full w-full flex-col items-center justify-between gap-[3%] rounded-[3px] border border-silver/35 bg-[radial-gradient(120%_80%_at_50%_0%,rgba(120,26,32,0.55),transparent_62%)] px-[9%] py-[8%]">
        <span
          aria-hidden="true"
          className="block aspect-square w-[7%] flex-none rotate-45 border border-parchment/70 bg-parchment/25"
        />
        <div className="flex min-h-0 w-full flex-1 items-center justify-center">
          <img
            src={src}
            alt=""
            width={200}
            height={200}
            loading="eager"
            decoding="async"
            className="h-full w-full object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]"
          />
        </div>
        <span
          aria-hidden="true"
          className="block aspect-square w-[7%] flex-none rotate-45 border border-parchment/70 bg-parchment/25"
        />
      </div>
    </div>
  );
}
