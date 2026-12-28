import { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { CLOSE_MS, OPEN_MS } from '../lib/bookingMotion';
import { TarotCard } from './TarotCard';

const CARD_BACK = '/images/carta-verso.webp';

const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const EASE_IN_OUT = [0.45, 0, 0.55, 1] as const;
const EASE_IN = [0.55, 0, 1, 0.45] as const;

/**
 * Baralho decorativo da troca catálogo <-> agendamento.
 * Fixo na viewport (fica visível mesmo rolando a seção), sem clique,
 * invisível para leitores de tela. Com "reduzir movimento" não monta.
 */
export function ShuffleDeck({ phase }: { phase: 'opening' | 'closing' }) {
  const reduce = useReducedMotion();
  const [vw] = useState(() => (typeof window === 'undefined' ? 1200 : window.innerWidth));
  if (reduce) return null;

  const narrow = vw < 640;
  const count = narrow ? 5 : 7;
  const mid = (count - 1) / 2;
  const opening = phase === 'opening';
  const spread = narrow ? 34 : 52;
  const lift = narrow ? 4 : 6;

  const cards = Array.from({ length: count }, (_, i) => {
    const k = i - mid;
    const abs = Math.abs(k);

    // posição "leque" (mão de cartas aberta)
    const fanX = k * spread;
    const fanY = abs * abs * lift * 0.35 - (narrow ? 2 : 4);
    const fanR = k * (narrow ? 6.5 : 7.5);

    // posição de pilha (quase fechado)
    const stackX = k * 1.5;
    const stackY = -i * 0.6;
    const stackR = k * 0.8;

    // riffle: metades alternadas sobem/descem e cruzam
    const upper = i % 2 === 0;
    const riffleA = {
      x: fanX + (upper ? -18 : 18),
      y: fanY + (upper ? -(narrow ? 34 : 48) : narrow ? 18 : 26),
      r: fanR + (upper ? -6 : 6),
    };
    const riffleB = {
      x: fanX + (upper ? 16 : -16),
      y: fanY + (upper ? (narrow ? 16 : 24) : -(narrow ? 30 : 44)),
      r: fanR + (upper ? 5 : -5),
    };

    // saída: voa para fora da tela, alternando lados
    const outSide = i < count / 2 ? -1 : 1;
    const outX = outSide * (vw * (narrow ? 0.78 : 0.68) + abs * 40);
    const outY = -60 + (i % 3) * 42;
    const outR = fanR + outSide * (22 + abs * 4);

    if (opening) {
      return {
        x: [stackX, fanX, riffleA.x, riffleB.x, fanX * 0.85, outX],
        y: [18, fanY, riffleA.y, riffleB.y, fanY - 6, outY],
        rotate: [stackR, fanR, riffleA.r, riffleB.r, fanR * 0.9, outR],
        opacity: [0, 1, 1, 1, 1, 0],
        scale: [0.92, 1, 1.02, 1.02, 1, 0.96],
      };
    }

    // fechamento: entra dos lados e pousa em pilha
    const inX = outSide * (vw * (narrow ? 0.72 : 0.62) + abs * 28);
    return {
      x: [inX, fanX * 0.9, stackX],
      y: [outY * 0.5, fanY - 10, stackY],
      rotate: [outR, fanR * 0.7, stackR],
      opacity: [0, 1, 0],
      scale: [0.96, 1, 0.94],
    };
  });

  const times = opening ? [0, 0.18, 0.38, 0.56, 0.72, 1] : [0, 0.58, 1];
  const duration = (opening ? OPEN_MS : CLOSE_MS) / 1000;

  return createPortal(
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {/* véu suave para destacar o baralho */}
      <motion.div
        className="absolute inset-0 bg-[radial-gradient(58%_52%_at_50%_48%,rgba(10,6,5,0.56)_0%,rgba(10,6,5,0.28)_55%,rgba(10,6,5,0.12)_100%)]"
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
        className="absolute left-1/2 top-1/2 h-[min(52vw,340px)] w-[min(52vw,340px)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(160,52,46,0.22)_0%,rgba(120,28,32,0.10)_38%,transparent_72%)] blur-2xl"
        initial={{ opacity: 0, scale: 0.7 }}
        animate={{ opacity: opening ? [0, 0.9, 0.9, 0] : [0, 0.7, 0], scale: opening ? [0.7, 1, 1.05, 0.9] : [0.9, 1, 0.7] }}
        transition={{ duration, times: opening ? [0, 0.18, 0.7, 1] : [0, 0.5, 1], ease: 'easeOut' }}
      />

      <div className="absolute inset-0 flex items-center justify-center">
        {cards.map((card, i) => (
          <motion.div
            key={i}
            className="absolute aspect-[10/17] w-[clamp(78px,19vw,130px)] origin-bottom"
            style={{ zIndex: i + 1 }}
            initial={{
              x: card.x[0],
              y: card.y[0],
              rotate: card.rotate[0],
              opacity: 0,
              scale: card.scale[0],
            }}
            animate={{
              x: card.x,
              y: card.y,
              rotate: card.rotate,
              opacity: card.opacity,
              scale: card.scale,
            }}
            transition={{
              duration,
              times,
              ease: opening ? [EASE_OUT, EASE_IN_OUT, EASE_IN_OUT, EASE_IN_OUT, EASE_IN] : EASE_OUT,
              delay: opening ? i * 0.022 : (count - 1 - i) * 0.028,
            }}
          >
            <TarotCard
              src={CARD_BACK}
              variant="cover"
              className="shadow-[0_28px_56px_-16px_rgba(0,0,0,0.95),0_0_0_1px_rgba(185,171,168,0.12)]"
            />
          </motion.div>
        ))}
      </div>
    </div>,
    document.body,
  );
}
