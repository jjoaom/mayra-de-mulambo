import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { site } from '../../config/site';
import { useBooking } from '../../lib/bookingContext';
import { SectionHeading } from '../Ornaments';
import { Reveal } from '../Reveal';

export function Ritual() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const reduceMotion = useReducedMotion();
  const [webglFailed, setWebglFailed] = useState(false);
  const { openBooking } = useBooking();

  useEffect(() => {
    const host = canvasHostRef.current;
    const section = sectionRef.current;
    if (!host || !section) return;

    let disposed = false;
    let cleanup: (() => void) | null = null;
    const observer =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver(
            (entries) => {
              if (!entries.some((entry) => entry.isIntersecting)) return;
              observer?.disconnect();
              void loadScene();
            },
            { rootMargin: '300px' },
          );

    const loadScene = async () => {
      try {
        const { mountRitualScene } = await import('./ritual/scene');
        if (disposed) return;
        const fn = await mountRitualScene(host, section);
        if (disposed) {
          fn();
          return;
        }
        cleanup = fn;
      } catch {
        if (!disposed) setWebglFailed(true);
      }
    };

    if (observer) observer.observe(section);
    else void loadScene();

    return () => {
      disposed = true;
      observer?.disconnect();
      cleanup?.();
    };
  }, []);

  const { ritual } = site;

  return (
    <section
      ref={sectionRef}
      id="sobre"
      aria-labelledby="encruzilhada-titulo"
      className="relative isolate flex min-h-[82svh] flex-col justify-between overflow-hidden bg-ink pb-20 pt-4 sm:min-h-[90svh] sm:pb-24 sm:pt-6"
    >
      {/* Palco WebGL 3D (fundo vivo da Encruzilhada) */}
      <div
        ref={canvasHostRef}
        role="img"
        aria-label={ritual.canvasAlt}
        className="pointer-events-none absolute inset-0 -z-10"
      >
        {webglFailed && (
          <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(65%_55%_at_50%_62%,rgba(107,22,27,0.45),#0c0706_75%)]">
            <img
              src="/images/sigilo.webp"
              alt=""
              width={420}
              height={420}
              loading="lazy"
              decoding="async"
              className="h-56 w-56 object-contain opacity-35 drop-shadow-[0_24px_40px_rgba(0,0,0,0.85)] sm:h-72 sm:w-72"
            />
          </div>
        )}
      </div>

      {/* Vinhetas suaves para fundir a cena com o restante da página */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-ink via-ink/70 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink via-ink/75 to-transparent" />
        <div className="absolute inset-0 bg-[radial-gradient(75%_65%_at_50%_52%,transparent_38%,rgba(12,7,6,0.72)_100%)]" />
      </div>

      {/* Cabeçalho editorial acima da cena */}
      <div className="relative z-10 mx-auto w-full max-w-4xl px-5 text-center sm:px-8">
        <Reveal>
          <SectionHeading
            id="encruzilhada-titulo"
            title={ritual.title}
            subtitle={ritual.subtitle}
          />
        </Reveal>
      </div>

      {/* Rodapé atmosférico com invocação discreta e CTA */}
      <div className="relative z-10 mx-auto mt-auto w-full max-w-2xl px-5 pt-72 text-center sm:px-8 sm:pt-80">
        <Reveal delay={reduceMotion ? 0 : 0.12}>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <motion.button
              type="button"
              whileHover={reduceMotion ? undefined : { y: -2 }}
              whileTap={reduceMotion ? undefined : { scale: 0.98 }}
              onClick={() => openBooking()}
              className="group inline-flex items-center gap-2 rounded-[2px] border border-silver-light/55 bg-wine-deep/75 px-6 py-3 font-serif text-[1.08rem] tracking-wide text-bone backdrop-blur-[2px] transition-colors hover:border-bone/80 hover:bg-wine"
            >
              <span>{ritual.ctaLabel}</span>
              <ArrowUpRight className="h-4 w-4 text-parchment transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </motion.button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}