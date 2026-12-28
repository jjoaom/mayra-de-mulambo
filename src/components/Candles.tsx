import { useId, type CSSProperties } from 'react';

function seeded(seed: number) {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

type Candle = {
  x: number;
  base: number;
  w: number;
  h: number;
  tone: 'black' | 'wine';
};

const CANDLES: Candle[] = [
  { x: 98, base: 198, w: 28, h: 98, tone: 'wine' },
  { x: 262, base: 198, w: 28, h: 90, tone: 'black' },
  { x: 322, base: 199, w: 25, h: 68, tone: 'wine' },
  { x: 158, base: 199, w: 25, h: 74, tone: 'black' },
  { x: 52, base: 200, w: 24, h: 58, tone: 'black' },
  { x: 372, base: 200, w: 23, h: 50, tone: 'black' },
  { x: 206, base: 201, w: 23, h: 48, tone: 'wine' },
];

const TONES = {
  black: {
    body: ['#0c0908', '#2e2521', '#3b312b', '#1d1714', '#080605'],
    top: '#4a3c35',
    pool: '#15100d',
    drip: '#6f5d52',
    dripDark: '#2a211d',
    dripHi: '#b5a193',
  },
  wine: {
    body: ['#1c0607', '#681a20', '#7d2229', '#3d0d10', '#130506'],
    top: '#8f2e37',
    pool: '#1a090a',
    drip: '#b04750',
    dripDark: '#4a1216',
    dripHi: '#e69397',
  },
} as const;

function dripPath(x: number, topY: number, length: number, width: number) {
  const endY = topY + length;
  const neck = width * 0.8;
  const bulb = width * 1.25;
  return [
    `M ${x - width} ${topY}`,
    `C ${x - width * 0.95} ${topY + length * 0.32}, ${x - neck} ${endY - bulb * 2.1}, ${x - neck} ${endY - bulb * 1.25}`,
    `C ${x - bulb} ${endY - bulb * 0.45}, ${x - bulb * 0.6} ${endY}, ${x} ${endY}`,
    `C ${x + bulb * 0.6} ${endY}, ${x + bulb} ${endY - bulb * 0.45}, ${x + neck} ${endY - bulb * 1.25}`,
    `C ${x + neck} ${endY - bulb * 2.1}, ${x + width * 0.95} ${topY + length * 0.32}, ${x + width} ${topY}`,
    'Z',
  ].join(' ');
}

function rimPath(cx: number, topY: number, half: number, seed: number) {
  const steps = 9;
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = cx - half + t * half * 2;
    const edge = Math.sin(t * Math.PI); // 0 at edges, 1 at center
    const wobble = (seeded(seed + i * 3) - 0.5) * 2.2 * (0.4 + edge * 0.6);
    const sag = (1 - edge) * 1.4;
    pts.push({ x, y: topY + wobble + sag });
  }
  let d = `M ${cx - half} ${topY + 3.2}`;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (i === 0) d += ` L ${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
    else {
      const prev = pts[i - 1];
      const mx = ((prev.x + p.x) / 2).toFixed(2);
      const my = ((prev.y + p.y) / 2).toFixed(2);
      d += ` Q ${prev.x.toFixed(2)} ${prev.y.toFixed(2)} ${mx} ${my}`;
    }
  }
  const last = pts[pts.length - 1];
  d += ` L ${last.x.toFixed(2)} ${last.y.toFixed(2)}`;
  d += ` L ${cx + half} ${topY + 3.2}`;
  return d;
}

function CandleGroup({ candle, index, uid }: { candle: Candle; index: number; uid: string }) {
  const { x, base, w, h, tone } = candle;
  const colors = TONES[tone];
  const top = base - h;
  const half = w / 2;
  const r = 4.5;
  const scale = (w / 24) * (0.96 + seeded(index * 7 + 1) * 0.1);

  const flameDur = 2.1 + seeded(index * 11 + 2) * 0.9;
  const flameDelay = -(seeded(index * 13 + 3) * 3.2);
  const coreDur = 1.5 + seeded(index * 17 + 4) * 0.8;
  const coreDelay = -(seeded(index * 19 + 5) * 2.4);
  const glowDur = 2.8 + seeded(index * 23 + 6) * 1.3;
  const glowDelay = -(seeded(index * 29 + 7) * 3.6);
  const smokeDur = 5.4 + seeded(index * 31 + 8) * 2.2;
  const smokeDelay = -(seeded(index * 37 + 9) * 6.5);
  const drift = (seeded(index * 41 + 10) * 2 - 1) * 14;
  const flameH = 19 * scale;

  const bodyPath = [
    `M ${x - half} ${top + 2}`,
    `L ${x + half} ${top + 2}`,
    `L ${x + half} ${base - r}`,
    `Q ${x + half} ${base} ${x + half - r} ${base}`,
    `L ${x - half + r} ${base}`,
    `Q ${x - half} ${base} ${x - half} ${base - r}`,
    'Z',
  ].join(' ');

  const drips = [
    { dx: -half * 0.68, len: h * (0.34 + seeded(index * 43 + 11) * 0.18), ww: w * 0.1 },
    { dx: half * 0.55, len: h * (0.22 + seeded(index * 47 + 12) * 0.16), ww: w * 0.085 },
    { dx: -half * 0.14, len: h * (0.14 + seeded(index * 53 + 13) * 0.12), ww: w * 0.075 },
    { dx: half * 0.2, len: h * (0.08 + seeded(index * 67 + 15) * 0.07), ww: w * 0.06 },
  ];

  const poolR = half + 3.5 + seeded(index * 59 + 14) * 2.5;
  const poolY = base + 1.5;

  return (
    <g>
      {/* poça de cera na base */}
      <ellipse cx={x - 2} cy={poolY + 1.5} rx={poolR} ry={3.8} fill={colors.pool} opacity={0.85} />
      <ellipse cx={x + poolR * 0.35} cy={poolY + 1} rx={poolR * 0.55} ry={2.4} fill={colors.pool} opacity={0.55} />
      <ellipse cx={x - poolR * 0.45} cy={poolY + 2.2} rx={poolR * 0.4} ry={1.8} fill={colors.pool} opacity={0.45} />

      {/* sombra de contato */}
      <ellipse cx={x} cy={base + 0.5} rx={w * 0.95} ry={4.2} fill="#000" opacity={0.55} />

      {/* corpo de cera */}
      <path d={bodyPath} fill={`url(#${uid}-body-${tone})`} />

      {/* borda lateral levemente irregular (realce) */}
      <path
        d={`M ${x - half + 0.6} ${top + 8} C ${x - half + 0.2} ${top + h * 0.35}, ${x - half + 1} ${top + h * 0.65}, ${x - half + 0.8} ${base - 5}`}
        fill="none"
        stroke="#000"
        strokeWidth={1.2}
        opacity={0.18}
      />
      <path
        d={`M ${x + half - 0.6} ${top + 10} C ${x + half - 0.2} ${top + h * 0.35}, ${x + half - 0.8} ${top + h * 0.7}, ${x + half - 0.6} ${base - 5}`}
        fill="none"
        stroke="#fff"
        strokeWidth={0.8}
        opacity={0.06}
      />

      {/* brilho vertical e escurecimento da base */}
      <rect
        x={x - half + w * 0.2}
        y={top + 8}
        width={Math.max(2, w * 0.09)}
        height={h - 16}
        rx={1.5}
        fill="#fff"
        opacity={0.08}
      />
      <rect x={x - half} y={base - 16} width={w} height={16} rx={r} fill="#000" opacity={0.24} />

      {/* escorridos de cera (gotas com brilho e sombra) */}
      {drips.map((d, di) => {
        const dx = x + d.dx;
        const dPath = dripPath(dx, top + 1.5, d.len, d.ww);
        const tipY = top + 1.5 + d.len;
        return (
          <g key={di}>
            <path d={dPath} fill={colors.drip} opacity={0.86} />
            <path d={dPath} fill="none" stroke={colors.dripDark} strokeWidth={0.55} opacity={0.4} />
            <path
              d={`M ${dx - d.ww * 0.35} ${top + 5} C ${dx - d.ww * 0.3} ${top + d.len * 0.45}, ${dx - d.ww * 0.3} ${tipY - d.ww * 2}, ${dx - d.ww * 0.15} ${tipY - d.ww * 1.1}`}
              fill="none"
              stroke={colors.dripHi}
              strokeWidth={Math.max(0.6, d.ww * 0.24)}
              strokeLinecap="round"
              opacity={0.6}
            />
            <ellipse
              cx={dx + d.ww * 0.25}
              cy={tipY - d.ww * 0.95}
              rx={d.ww * 0.3}
              ry={d.ww * 0.5}
              fill={colors.dripHi}
              opacity={0.45}
            />
          </g>
        );
      })}

      {/* borda superior derretida */}
      <path d={rimPath(x, top - 1, half, index * 71 + 20)} fill={colors.top} opacity={0.95} />
      <ellipse cx={x} cy={top + 2.2} rx={half} ry={3.8} fill={colors.top} />
      <ellipse cx={x - half * 0.15} cy={top + 1.2} rx={half * 0.72} ry={2.2} fill={colors.drip} opacity={0.35} />
      {/* cera derretida transbordando a borda */}
      <path
        d={`M ${x - half * 0.92} ${top + 2.6} C ${x - half * 0.55} ${top + 5.2}, ${x - half * 0.2} ${top + 3.4}, ${x + half * 0.12} ${top + 4.6} C ${x + half * 0.45} ${top + 5.6}, ${x + half * 0.72} ${top + 3.2}, ${x + half * 0.94} ${top + 2.8} L ${x + half * 0.9} ${top + 1.2} L ${x - half * 0.9} ${top + 1.2} Z`}
        fill={colors.drip}
        opacity={0.9}
      />
      {/* cavidade da poça de cera no topo */}
      <ellipse cx={x + 1} cy={top + 2.8} rx={half - 5} ry={1.9} fill={colors.pool} opacity={0.9} />
      <ellipse cx={x + 0.5} cy={top + 2.6} rx={half - 7} ry={1.1} fill="#000" opacity={0.35} />

      {/* pavio */}
      <path
        d={`M ${x + 0.5} ${top + 1.2} q 0.8 -4 -0.4 -8.5`}
        stroke="#120d0b"
        strokeWidth={1.6}
        strokeLinecap="round"
        fill="none"
      />

      {/* halo de luz */}
      <circle
        cx={x}
        cy={top - 9 - flameH * 0.45}
        r={w * 1.2}
        fill={`url(#${uid}-glow)`}
        className="candle-glow"
        style={{ animationDuration: `${glowDur.toFixed(2)}s`, animationDelay: `${glowDelay.toFixed(2)}s` }}
      />

      {/* chama */}
      <g transform={`translate(${x + 0.5} ${top - 5.5}) scale(${scale.toFixed(3)})`}>
        <g
          className="candle-flame"
          style={{ animationDuration: `${flameDur.toFixed(2)}s`, animationDelay: `${flameDelay.toFixed(2)}s` }}
        >
          <path
            d="M 0 0 C -6 -2 -7.6 -9 -1.6 -19 C -0.8 -15 1.6 -14.5 2.6 -18 C 6.2 -10.5 5.8 -2.5 0 0 Z"
            fill={`url(#${uid}-flame)`}
          />
          <path
            d="M 0 -5 C -3 -6.5 -3.6 -10 -0.9 -15.5 C 0.4 -12.8 1.4 -12.4 2.2 -14 C 4 -9.6 3.4 -6.6 0 -5 Z"
            fill={`url(#${uid}-flame-outer)`}
            opacity={0.75}
          />
        </g>
        <g
          className="candle-core"
          style={{ animationDuration: `${coreDur.toFixed(2)}s`, animationDelay: `${coreDelay.toFixed(2)}s` }}
        >
          <path
            d="M 0 -1.6 C -3 -3 -3.6 -8 -0.6 -14 C -0.2 -11 1 -10.8 1.6 -13.4 C 3.4 -8.6 3.2 -3.6 0 -1.6 Z"
            fill={`url(#${uid}-core)`}
          />
        </g>
      </g>

      {/* fumaça */}
      <g transform={`translate(${x + 1} ${top - 27})`}>
        <path
          d="M 0 0 C 4 -9 -4 -15 0 -24 C 4 -33 -3 -40 1 -50"
          fill="none"
          stroke={`url(#${uid}-smoke)`}
          strokeWidth={1.7}
          strokeLinecap="round"
          className="candle-smoke"
          style={
            {
              animationDuration: `${smokeDur.toFixed(2)}s`,
              animationDelay: `${smokeDelay.toFixed(2)}s`,
              '--mm-drift': `${drift.toFixed(1)}px`,
            } as CSSProperties
          }
        />
        <path
          d="M 0 0 C -4 -7 3 -13 -1 -21 C -4 -28 2 -34 0 -42"
          fill="none"
          stroke={`url(#${uid}-smoke)`}
          strokeWidth={1.2}
          strokeLinecap="round"
          className="candle-smoke"
          style={
            {
              animationDuration: `${(smokeDur * 0.82).toFixed(2)}s`,
              animationDelay: `${(smokeDelay - 2.4).toFixed(2)}s`,
              '--mm-drift': `${(-drift * 0.7).toFixed(1)}px`,
            } as CSSProperties
          }
        />
      </g>
    </g>
  );
}

export function Candles({ className = '' }: { className?: string }) {
  const uid = useId().replace(/:/g, '');

  return (
    <svg
      viewBox="0 0 420 210"
      role="presentation"
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="xMidYMax meet"
      className={`overflow-visible select-none ${className}`}
    >
      <defs>
        <linearGradient id={`${uid}-body-black`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={TONES.black.body[0]} />
          <stop offset="0.18" stopColor={TONES.black.body[1]} />
          <stop offset="0.42" stopColor={TONES.black.body[2]} />
          <stop offset="0.66" stopColor={TONES.black.body[3]} />
          <stop offset="1" stopColor={TONES.black.body[4]} />
        </linearGradient>
        <linearGradient id={`${uid}-body-wine`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={TONES.wine.body[0]} />
          <stop offset="0.18" stopColor={TONES.wine.body[1]} />
          <stop offset="0.42" stopColor={TONES.wine.body[2]} />
          <stop offset="0.66" stopColor={TONES.wine.body[3]} />
          <stop offset="1" stopColor={TONES.wine.body[4]} />
        </linearGradient>

        <radialGradient id={`${uid}-glow`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffc56e" stopOpacity="0.5" />
          <stop offset="0.4" stopColor="#e2712f" stopOpacity="0.22" />
          <stop offset="1" stopColor="#e2712f" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={`${uid}-flame`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ffb347" />
          <stop offset="0.45" stopColor="#f07a2e" />
          <stop offset="1" stopColor="#c23a2b" />
        </linearGradient>
        <linearGradient id={`${uid}-flame-outer`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ffd88a" />
          <stop offset="1" stopColor="#f59a3c" />
        </linearGradient>
        <linearGradient id={`${uid}-core`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#fff7dd" />
          <stop offset="0.6" stopColor="#ffe093" />
          <stop offset="1" stopColor="#ffbb55" />
        </linearGradient>

        <linearGradient id={`${uid}-smoke`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#d9cabd" stopOpacity="0.55" />
          <stop offset="0.4" stopColor="#c9b9ad" stopOpacity="0.24" />
          <stop offset="1" stopColor="#c9b9ad" stopOpacity="0" />
        </linearGradient>
      </defs>

      {CANDLES.map((candle, index) => (
        <CandleGroup key={`${candle.x}-${candle.h}`} candle={candle} index={index} uid={uid} />
      ))}
    </svg>
  );
}
