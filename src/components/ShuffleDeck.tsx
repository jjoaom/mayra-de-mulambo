import { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion, type Easing } from 'framer-motion';
import { CLOSE_MS, OPEN_MS } from '../lib/bookingMotion';
import { TarotCard } from './TarotCard';

const CARD_BACK = '/images/carta-verso-card.webp';

type ShuffleStyle = 'riffle' | 'spiral' | 'cut';
const STYLES: ShuffleStyle[] = ['riffle', 'spiral', 'cut'];

/** Memória de módulo para nunca repetir a mesma coreografia duas vezes seguidas. */
let lastPickedStyle: ShuffleStyle | null = null;

function pickNextStyle(): ShuffleStyle {
  const pool = lastPickedStyle ? STYLES.filter((s) => s !== lastPickedStyle) : STYLES;
  const chosen = pool[Math.floor(Math.random() * pool.length)] ?? 'riffle';
  lastPickedStyle = chosen;
  return chosen;
}

const EASE_OUT: Easing = [0.22, 1, 0.36, 1];
const EASE_IN_OUT: Easing = [0.45, 0, 0.55, 1];
const EASE_BACK: Easing = [0.34, 1.38, 0.64, 1];
const EASE_IN: Easing = [0.55, 0, 1, 0.45];

type CardKeyframes = {
  x: number[];
  y: number[];
  rotate: number[];
  rotateX: number[];
  rotateY: number[];
  scale: number[];
  opacity: number[];
  times: number[];
  ease: Easing[];
  delay: number;
};

function buildRiffleMotion(
  i: number,
  count: number,
  opening: boolean,
  vw: number,
  narrow: boolean,
): CardKeyframes {
  const mid = (count - 1) / 2;
  const k = i - mid;
  const abs = Math.abs(k);
  const side = i % 2 === 0 ? -1 : 1; // esquerda / direita alternadas
  const sideRank = Math.floor(i / 2);

  const splitX = side * (narrow ? 68 : 118) + (sideRank - 1) * side * 3;
  const splitY = (sideRank - 1) * (narrow ? -4 : -6);
  const fanX = k * (narrow ? 34 : 56);
  const fanY = abs * abs * (narrow ? 2.4 : 3.2) - (narrow ? 6 : 12);
  const fanR = k * (narrow ? 7.2 : 8.5);
  const outX = (i < count / 2 ? -1 : 1) * (vw * (narrow ? 0.78 : 0.68) + abs * 42);
  const outY = -40 + (i % 3) * 34 - abs * 10;

  if (!opening) {
    return {
      x: [outX, fanX * 0.75, k * 2],
      y: [outY * 0.45, fanY - 14, -i * 0.6],
      rotate: [fanR + side * 24, fanR * 0.7, k * 0.9],
      rotateX: [16, 6, 0],
      rotateY: [side * -28, side * -10, 0],
      scale: [0.92, 1.03, 0.94],
      opacity: [0, 1, 0],
      times: [0, 0.56, 1],
      ease: [EASE_OUT, EASE_IN_OUT],
      delay: (count - 1 - i) * 0.022,
    };
  }

  return {
    x: [k * 1.4, splitX, splitX * 0.48, k * 2.1, fanX, outX],
    y: [16, splitY - (narrow ? 12 : 18), -(narrow ? 54 : 78) + sideRank * 7, -i * 0.8, fanY, outY],
    rotate: [k * 0.8, side * 14, side * 5, k * 0.5, fanR, fanR + (i < count / 2 ? -24 : 24)],
    rotateX: [8, 12, -10, 4, 2, 14],
    rotateY: [0, side * -28, side * 24, 0, k * -3.5, (i < count / 2 ? 1 : -1) * 32],
    scale: [0.9, 1, 1.08, 0.97, 1.02, 0.94],
    opacity: [0, 1, 1, 1, 1, 0],
    times: [0, 0.18, 0.36, 0.52, 0.72, 1],
    ease: [EASE_OUT, EASE_IN_OUT, EASE_BACK, EASE_OUT, EASE_IN],
    delay: i * 0.026,
  };
}

function buildSpiralMotion(
  i: number,
  count: number,
  opening: boolean,
  vw: number,
  narrow: boolean,
): CardKeyframes {
  const angle0 = (i / count) * Math.PI * 2 - Math.PI / 2;
  const r = narrow ? 96 : 158;
  const p = (offsetRad: number, radiusScale = 1) => ({
    x: Math.cos(angle0 + offsetRad) * r * radiusScale,
    y: Math.sin(angle0 + offsetRad) * r * (narrow ? 0.82 : 0.76) * radiusScale,
    rot: ((angle0 + offsetRad) * 180) / Math.PI + 90,
  });

  const a1 = p(0.65, 0.92);
  const a2 = p(1.85, 1.12);
  const a3 = p(3.15, 0.84);
  const exit = p(4.35, (vw / r) * (narrow ? 0.78 : 0.62));

  if (!opening) {
    return {
      x: [exit.x * 0.75, a2.x * 0.68, 0],
      y: [exit.y * 0.75, a2.y * 0.68, 0],
      rotate: [a3.rot + 20, a2.rot, (i - count / 2) * 1.4],
      rotateX: [18, 8, 0],
      rotateY: [32, 12, 0],
      scale: [0.9, 1.02, 0.92],
      opacity: [0, 1, 0],
      times: [0, 0.54, 1],
      ease: [EASE_OUT, EASE_IN_OUT],
      delay: (count - 1 - i) * 0.02,
    };
  }

  return {
    x: [0, a1.x, a2.x, a3.x, 0, exit.x],
    y: [12, a1.y, a2.y, a3.y, -i * 0.7, exit.y],
    rotate: [(i - count / 2) * 2, a1.rot, a2.rot, a3.rot, (i - count / 2) * 3, exit.rot + 28],
    rotateX: [10, 14, -8, 12, 0, 18],
    rotateY: [0, -24, 26, -18, 0, 34],
    scale: [0.88, 0.96, 1.06, 0.98, 1.02, 0.9],
    opacity: [0, 1, 1, 1, 1, 0],
    times: [0, 0.2, 0.42, 0.62, 0.78, 1],
    ease: [EASE_OUT, EASE_IN_OUT, EASE_IN_OUT, EASE_BACK, EASE_IN],
    delay: i * 0.02,
  };
}

function buildCutMotion(
  i: number,
  opening: boolean,
  vw: number,
  narrow: boolean,
): CardKeyframes {
  const packet = (i % 3) - 1; // -1 esquerda, 0 centro, +1 direita
  const depthInPacket = Math.floor(i / 3) - 0.5;
  const spread = narrow ? 88 : 148;
  const swapTarget = packet === -1 ? 1 : packet === 1 ? -1 : 0;
  const liftY = packet === 0 ? -(narrow ? 48 : 68) : packet * (narrow ? 12 : 18);
  const outX = (packet === 0 ? (i % 2 === 0 ? -1 : 1) : packet) * vw * (narrow ? 0.78 : 0.66);
  const outY = packet === 0 ? -(narrow ? 180 : 220) : packet * 22;

  if (!opening) {
    return {
      x: [outX * 0.85, packet * spread * 0.62, depthInPacket * 2],
      y: [outY * 0.45, liftY * 0.35, -i * 0.6],
      rotate: [packet * 20, packet * 9, depthInPacket * 1.2],
      rotateX: [12, 4, 0],
      rotateY: [packet * -20, packet * -8, 0],
      scale: [0.94, 1.02, 0.94],
      opacity: [0, 1, 0],
      times: [0, 0.56, 1],
      ease: [EASE_BACK, EASE_IN_OUT],
      delay: Math.abs(packet) * 0.035 + Math.max(0, depthInPacket) * 0.02,
    };
  }

  return {
    x: [
      depthInPacket * 1.5,
      packet * spread + depthInPacket * 4,
      swapTarget * spread * 0.85 + depthInPacket * 3,
      depthInPacket * 2,
      packet * spread * 0.46,
      outX,
    ],
    y: [
      12,
      depthInPacket * -3,
      liftY,
      -i * 0.8,
      depthInPacket * -5 - 10,
      outY,
    ],
    rotate: [
      depthInPacket * 1,
      packet * 12,
      swapTarget * -10,
      depthInPacket * 1.4,
      packet * 10,
      packet * 26,
    ],
    rotateX: [6, 8, -8, 2, 4, 14],
    rotateY: [0, packet * -22, swapTarget * 22, 0, packet * -14, packet * -30],
    scale: [0.92, 1.01, 1.05, 0.98, 1.03, 0.92],
    opacity: [0, 1, 1, 1, 1, 0],
    times: [0, 0.2, 0.44, 0.62, 0.76, 1],
    ease: [EASE_BACK, EASE_IN_OUT, EASE_BACK, EASE_OUT, EASE_IN],
    delay: (packet + 1) * 0.028 + Math.max(0, depthInPacket) * 0.016,
  };
}

/**
 * Baralho decorativo da troca catálogo <-> agendamento.
 * Escolhe aleatoriamente entre 3 coreografias 3D fluidas (riffle, espiral e corte)
 * sem repetir a última usada. Com "reduzir movimento" não monta.
 */
export function ShuffleDeck({ phase }: { phase: 'opening' | 'closing' }) {
  const reduce = useReducedMotion();
  const [vw] = useState(() => (typeof window === 'undefined' ? 1200 : window.innerWidth));
  const [style] = useState<ShuffleStyle>(() => pickNextStyle());

  if (reduce) return null;

  const narrow = vw < 640;
  const count = narrow ? 5 : 7;
  const opening = phase === 'opening';
  const duration = (opening ? OPEN_MS : CLOSE_MS) / 1000;

  const cards = Array.from({ length: count }, (_, i) => {
    if (style === 'spiral') return buildSpiralMotion(i, count, opening, vw, narrow);
    if (style === 'cut') return buildCutMotion(i, opening, vw, narrow);
    return buildRiffleMotion(i, count, opening, vw, narrow);
  });

  return createPortal(
    <div
      aria-hidden="true"
      data-shuffle-style={style}
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
    >
      {/* véu suave para destacar o baralho */}
      <motion.div
        className="absolute inset-0 bg-[radial-gradient(58%_52%_at_50%_48%,rgba(10,6,5,0.58)_0%,rgba(10,6,5,0.30)_55%,rgba(10,6,5,0.12)_100%)]"
        initial={{ opacity: 0 }}
        animate={{ opacity: opening ? [0, 1, 1, 0] : [0, 1, 0] }}
        transition={{
          duration,
          times: opening ? [0, 0.12, 0.72, 1] : [0, 0.2, 1],
          ease: 'easeInOut',
        }}
      />

      {/* brilho quente atrás do baralho */}
      <motion.div
        className="absolute left-1/2 top-1/2 h-[min(52vw,340px)] w-[min(52vw,340px)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(160,52,46,0.26)_0%,rgba(120,28,32,0.12)_38%,transparent_72%)] blur-2xl"
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{
          opacity: opening ? [0, 0.95, 0.9, 0] : [0, 0.75, 0],
          scale: opening ? [0.7, 1.06, 1.1, 0.88] : [0.9, 1.04, 0.7],
        }}
        transition={{ duration, times: opening ? [0, 0.2, 0.72, 1] : [0, 0.5, 1], ease: 'easeOut' }}
      />

      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{ perspective: 1100 }}
      >
        {cards.map((card, i) => (
          <motion.div
            key={i}
            className="absolute aspect-[2/3] w-[clamp(84px,20vw,138px)] origin-center will-change-transform"
            style={{ zIndex: i + 1, transformStyle: 'preserve-3d' }}
            initial={{
              x: card.x[0],
              y: card.y[0],
              rotate: card.rotate[0],
              rotateX: card.rotateX[0],
              rotateY: card.rotateY[0],
              scale: card.scale[0],
              opacity: 0,
            }}
            animate={{
              x: card.x,
              y: card.y,
              rotate: card.rotate,
              rotateX: card.rotateX,
              rotateY: card.rotateY,
              scale: card.scale,
              opacity: card.opacity,
            }}
            transition={{
              duration,
              times: card.times,
              ease: card.ease,
              delay: card.delay,
            }}
          >
            <TarotCard
              src={CARD_BACK}
              variant="cover"
              className="shadow-[0_28px_56px_-16px_rgba(0,0,0,0.95),0_0_0_1px_rgba(185,171,168,0.14)]"
            />
          </motion.div>
        ))}
      </div>
    </div>,
    document.body,
  );
}
