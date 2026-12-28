import { motion, useReducedMotion } from 'framer-motion';
import type { ReactNode } from 'react';

type DealFrom = 'left' | 'right' | 'up';

type DealProps = {
  children: ReactNode;
  className?: string;
  /** Atraso em segundos (para distribuir as cartas em leque). */
  delay?: number;
  /** De onde a "carta" é distribuída: esquerda, direita ou centro. */
  from?: DealFrom;
  /** Rotação inicial em graus (padrão depende de "from"). */
  rotate?: number;
  /** Deslocamento horizontal inicial (px). */
  distance?: number;
  once?: boolean;
};

const INITIAL: Record<DealFrom, (distance: number, rotate: number) => Record<string, number>> = {
  left: (distance, rotate) => ({ opacity: 0, x: -distance, y: 26, rotate, scale: 0.96 }),
  right: (distance, rotate) => ({ opacity: 0, x: distance, y: 26, rotate, scale: 0.96 }),
  up: (_distance, rotate) => ({ opacity: 0, x: 0, y: 30, rotate, scale: 0.97 }),
};

const DEFAULT_ROTATE: Record<DealFrom, number> = { left: -5, right: 5, up: -2.5 };

/**
 * Entrada em estilo de carta sendo distribuída: chega levemente girada e
 * deslocada, assenta com uma mola curta e para. Anima só transform/opacity
 * e roda uma única vez por elemento. Com "reduzir movimento", aparece direto.
 */
export function Deal({
  children,
  className,
  delay = 0,
  from = 'up',
  rotate,
  distance = 46,
  once = true,
}: DealProps) {
  const reduce = useReducedMotion();

  if (reduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={INITIAL[from](distance, rotate ?? DEFAULT_ROTATE[from])}
      whileInView={{ opacity: 1, x: 0, y: 0, rotate: 0, scale: 1 }}
      viewport={{ once, amount: 0.15 }}
      transition={{
        delay,
        type: 'spring',
        stiffness: 110,
        damping: 17,
        mass: 0.8,
        opacity: { duration: 0.45, delay, ease: 'easeOut' },
      }}
    >
      {children}
    </motion.div>
  );
}
