import { motion, useReducedMotion } from 'framer-motion';
import type { ReactNode } from 'react';

type RevealProps = {
  children: ReactNode;
  className?: string;
  /** Atraso em segundos para efeito em cascata. */
  delay?: number;
  /** Deslocamento vertical inicial (px). */
  y?: number;
  duration?: number;
  /** Se true, anima apenas na primeira vez que entra na tela. */
  once?: boolean;
};

/** Fade-in suave ao entrar na viewport, respeitando "reduzir movimento". */
export function Reveal({ children, className, delay = 0, y = 26, duration = 0.75, once = true }: RevealProps) {
  const reduce = useReducedMotion();

  if (reduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once, amount: 0.15 }}
      transition={{ duration, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
