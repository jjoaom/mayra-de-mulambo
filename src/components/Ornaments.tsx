import type { ReactNode } from 'react';

/* ------------------------------------------------------------------ */
/* Fases da lua — motivo recorrente da marca                           */
/* (lua crescente, quarto, cheia, quarto, crescente)                   */
/* ------------------------------------------------------------------ */
export function MoonPhases({ className = '' }: { className?: string }) {
  const moon = (x: number, body: ReactNode, mirrored = false) => (
    <g transform={`translate(${x} 12)`}>
      <g transform={mirrored ? 'scale(-1 1)' : undefined}>{body}</g>
    </g>
  );

  const crescent = <path d="M 0 -7 A 7 7 0 1 0 0 7 A 5.2 7 0 1 1 0 -7 Z" fill="currentColor" />;
  const halfOutline = (
    <circle cx="0" cy="0" r="7" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.5" />
  );

  return (
    <svg
      viewBox="0 0 248 24"
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="xMidYMid meet"
      className={`overflow-visible ${className}`}
      fill="none"
    >
      {/* luas crescentes nas pontas */}
      {moon(26, crescent)}
      {moon(222, crescent, true)}

      {/* quartos */}
      {moon(
        75,
        <>
          {halfOutline}
          <path d="M 0 -7 A 7 7 0 0 1 0 7 Z" fill="currentColor" />
        </>,
      )}
      {moon(
        173,
        <>
          {halfOutline}
          <path d="M 0 -7 A 7 7 0 0 0 0 7 Z" fill="currentColor" />
        </>,
        true,
      )}

      {/* lua cheia central, com anel tênue */}
      <g transform="translate(124 12)">
        <circle cx="0" cy="0" r="10.5" stroke="currentColor" strokeWidth="0.9" opacity="0.32" />
        <circle cx="0" cy="0" r="6.4" fill="currentColor" />
        <path
          d="M 0 -13.5 L 0.9 -11.4 L 3 -10.5 L 0.9 -9.6 L 0 -7.5 L -0.9 -9.6 L -3 -10.5 L -0.9 -11.4 Z"
          fill="currentColor"
          opacity="0.85"
        />
      </g>

      {/* pontinhos entre as fases */}
      {[50.5, 99, 149, 198].map((cx) => (
        <circle key={cx} cx={cx} cy="12" r="0.9" fill="currentColor" opacity="0.55" />
      ))}
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Estrela de quatro pontas                                            */
/* ------------------------------------------------------------------ */
export function StarMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={className} fill="currentColor">
      <path d="M12 0c.6 6.6 4.8 10.8 12 12-7.2 1.2-11.4 5.4-12 12-.6-6.6-4.8-10.8-12-12C7.2 10.8 11.4 6.6 12 0Z" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Marcas de canto discretas (como as de uma placa gravada)            */
/* ------------------------------------------------------------------ */
export function FrameTicks({
  className = 'text-silver/45',
  size = 'h-3 w-3',
}: {
  className?: string;
  size?: string;
}) {
  const base = `pointer-events-none absolute ${size} border-current ${className}`;
  return (
    <>
      <span aria-hidden="true" className={`${base} left-1.5 top-1.5 border-l border-t`} />
      <span aria-hidden="true" className={`${base} right-1.5 top-1.5 border-r border-t`} />
      <span aria-hidden="true" className={`${base} bottom-1.5 left-1.5 border-b border-l`} />
      <span aria-hidden="true" className={`${base} bottom-1.5 right-1.5 border-b border-r`} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Cabeçalho de seção: fases da lua, título e subtítulo                */
/* ------------------------------------------------------------------ */
type SectionHeadingProps = {
  title: ReactNode;
  subtitle?: ReactNode;
  align?: 'center' | 'left';
  className?: string;
  titleClassName?: string;
  subtitleClassName?: string;
  id?: string;
};

export function SectionHeading({
  title,
  subtitle,
  align = 'center',
  className = '',
  titleClassName = '',
  subtitleClassName = '',
  id,
}: SectionHeadingProps) {
  const centered = align === 'center';
  return (
    <div
      className={`${
        centered
          ? 'mx-auto flex max-w-3xl flex-col items-center text-center'
          : 'flex flex-col items-start text-left'
      } ${className}`}
    >
      <MoonPhases className="h-[1.15rem] w-[11.5rem] text-parchment/70" />

      <h2
        id={id}
        tabIndex={id ? -1 : undefined}
        className={`metal-text mt-5 text-balance font-display text-[clamp(2.45rem,5.6vw,4.2rem)] leading-[1.05] tracking-[0.02em] focus:outline-none ${titleClassName}`}
      >
        {title}
      </h2>

      {subtitle && (
        <p
          className={`mt-6 max-w-2xl text-pretty text-[1.22rem] leading-relaxed text-silver-light sm:text-[1.38rem] ${subtitleClassName}`}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}
