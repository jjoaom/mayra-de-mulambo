import { motion, useReducedMotion, type Transition } from 'framer-motion';
import { ArrowDown } from 'lucide-react';
import { site } from '../../config/site';
import { useBooking } from '../../lib/bookingContext';
import { Candles } from '../Candles';
import { TarotCard } from '../TarotCard';

const EASE = [0.22, 1, 0.36, 1] as const;

/* Troca orbital em 3D: uma carta mergulha por trás em arco baixo e a outra
   contorna pela frente com leve perspectiva (rotateY + scale + anticipation). */
const SHUFFLE_TIMES = [0, 0.08, 0.2, 0.32, 0.5, 0.58, 0.7, 0.82, 1];

const SHUFFLE_BACK = {
  x: ['0%', '-6%', '34%', '70%', '68%', '74%', '36%', '-3%', '0%'],
  y: [0, 6, 16, 4, 0, -14, -32, -8, 0],
  rotate: [-7, -11, 2, 12, 10, 13, 2, -9, -7],
  rotateY: [0, 12, -22, 6, 0, -10, 20, -6, 0],
  scale: [1, 0.96, 0.9, 1.02, 1, 1.04, 1.08, 0.99, 1],
};

const SHUFFLE_FRONT = {
  x: ['0%', '6%', '-32%', '-72%', '-68%', '-74%', '-34%', '4%', '0%'],
  y: [0, -10, -34, -6, 0, 8, 18, 4, 0],
  rotate: [10, 14, -2, -10, -7, -11, 2, 12, 10],
  rotateY: [0, -14, 24, -6, 0, 12, -20, 6, 0],
  scale: [1, 1.03, 1.09, 1.02, 1, 0.96, 0.9, 1.02, 1],
};

const shuffleTransition: Transition = {
  delay: 3.2,
  duration: 9.2,
  times: SHUFFLE_TIMES,
  ease: [0.42, 0, 0.58, 1],
  repeat: Infinity,
  repeatDelay: 2.8,
};

export function Hero() {
  const reduce = useReducedMotion();
  const { openBooking, openCatalog } = useBooking();
  const fade = (delay: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 24 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.85, delay, ease: EASE },
        };

  return (
    <section
      id="inicio"
      aria-label="Apresentação de Mayra de Mulambo"
      className="relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-ink"
    >
      {/* Camadas de fundo */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_78%_36%,rgba(96,22,26,0.36)_0%,rgba(58,12,14,0.12)_45%,transparent_72%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(110%_60%_at_40%_112%,rgba(107,22,27,0.34)_0%,transparent_70%)]" />
        <div className="absolute inset-0 bg-lattice opacity-60" />
      </div>

      <div className="relative z-10 mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 items-center gap-8 px-5 pb-20 pt-28 sm:px-8 sm:pt-32 lg:grid-cols-12 lg:gap-8 lg:pb-24 lg:pt-36">
        {/* Altar em arco gótico: selo, tridente, cartas e velas */}
        <motion.div
          {...fade(0.15)}
          className="order-1 mx-auto w-full max-w-[330px] sm:max-w-[400px] lg:order-2 lg:col-span-5 lg:max-w-[430px] xl:max-w-[470px]"
        >
          <div className="relative mb-12 sm:mb-14">
            <div className="relative aspect-[5/6]">
              {/* halo atrás do arco */}
              <div
                aria-hidden="true"
                className="anim-glow absolute -inset-8 -z-10 rounded-t-full rounded-b-3xl bg-[radial-gradient(55%_45%_at_50%_50%,rgba(120,28,24,0.5),transparent_72%)] blur-2xl"
              />

              {/* garfos cruzados ao fundo */}
              <img
                src="/images/garfos-cruzados.webp"
                alt=""
                width={615}
                height={632}
                loading="eager"
                decoding="async"
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-[47%] w-[152%] max-w-none -translate-x-1/2 -translate-y-1/2 opacity-[0.3] select-none"
              />

              {/* janela em arco */}
              <div className="absolute inset-0 overflow-hidden rounded-t-[999px] rounded-b-[6px] border border-silver/45 bg-[linear-gradient(180deg,#1d0c0d_0%,#150c0b_52%,#0a0605_100%)] shadow-[0_50px_100px_-45px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.06)]">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-[radial-gradient(85%_55%_at_50%_26%,rgba(107,22,27,0.62)_0%,rgba(58,12,14,0.2)_48%,transparent_74%)]"
                />
                {/* filete interno */}
                <span
                  aria-hidden="true"
                  className="absolute inset-[10px] rounded-t-[999px] rounded-b-[2px] border border-silver/20"
                />
                {/* anel astral apagado */}
                <img
                  src="/images/sigilo-astral.webp"
                  alt=""
                  width={800}
                  height={803}
                  loading="eager"
                  decoding="async"
                  className="anim-spin-slow-reverse absolute left-1/2 top-[44%] h-[88%] w-[88%] -translate-x-1/2 -translate-y-1/2 object-contain opacity-[0.16]"
                />
                {/* selo principal */}
                <img
                  src="/images/logo-oficial.webp"
                  alt={site.hero.sealAlt}
                  width={900}
                  height={900}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  className="absolute left-1/2 top-[44%] h-[74%] w-[74%] -translate-x-1/2 -translate-y-1/2 object-contain drop-shadow-[0_24px_44px_rgba(0,0,0,0.85)]"
                />
                {/* base escura para apoiar as velas */}
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[24%] bg-gradient-to-t from-[#080504] via-[#080504]/80 to-transparent"
                />
              </div>

              {/* tridente de pombagira */}
              <img
                src="/images/tridente-pombagira.webp"
                alt=""
                width={344}
                height={1200}
                loading="eager"
                decoding="async"
                className="anim-float pointer-events-none absolute bottom-[13%] left-[-8%] z-10 h-[62%] w-auto opacity-95 drop-shadow-[0_16px_26px_rgba(0,0,0,0.85)] sm:left-[-10%]"
              />

              {/* cartas de tarô: entram e, de tempos em tempos, se embaralham */}
              <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ perspective: 900 }}>
                <motion.div
                  className="absolute bottom-[14%] right-[18%] z-10 w-[22%] aspect-[2/3]"
                  animate={reduce ? undefined : SHUFFLE_BACK}
                  transition={shuffleTransition}
                >
                  <div className={reduce ? 'h-full w-full -rotate-[7deg]' : 'h-full w-full'}>
                    <TarotCard src="/images/carta-verso-card.webp" variant="cover" />
                  </div>
                </motion.div>
                <motion.div
                  className="absolute bottom-[14%] right-[3%] z-20 w-[22%] aspect-[2/3]"
                  animate={reduce ? undefined : SHUFFLE_FRONT}
                  transition={shuffleTransition}
                >
                  <div className={reduce ? 'h-full w-full rotate-[10deg]' : 'h-full w-full'}>
                    <TarotCard src="/images/carta-verso-card.webp" variant="cover" />
                  </div>
                </motion.div>
              </div>

              {/* velas procedurais: chamas que oscilam e fumaça que sobe */}
              <Candles className="pointer-events-none absolute -bottom-[12%] left-1/2 z-30 w-[116%] max-w-none -translate-x-1/2 drop-shadow-[0_18px_26px_rgba(0,0,0,0.55)]" />
            </div>
          </div>
        </motion.div>

        {/* Texto */}
        <div className="order-2 text-center lg:order-1 lg:col-span-7 lg:pr-6 lg:text-left">
          <motion.h1 {...fade(0)} className="font-display font-bold leading-[1] tracking-[0.02em]">
            <span className="sr-only">{site.brand.name}</span>
            <span aria-hidden="true" className="block">
              <span className="metal-text block pb-2 text-[clamp(3.5rem,16.5vw,7.6rem)] leading-[1]">
                {site.brand.firstName}
              </span>
              <span className="mt-0.5 flex items-baseline justify-center gap-3 sm:gap-5 lg:justify-start">
                <span className="ember-text font-blackletter text-[clamp(1.9rem,7vw,3.4rem)] font-normal leading-none tracking-normal">
                  {site.brand.connector}
                </span>
                <span className="metal-text text-[clamp(2.65rem,12.4vw,5.95rem)] leading-[1.1]">
                  {site.brand.lastName}
                </span>
              </span>
            </span>
          </motion.h1>

          <motion.div {...fade(0.18)}>
            <p className="mx-auto mt-7 max-w-xl text-pretty font-serif text-[1.5rem] italic leading-snug text-bone/95 sm:text-[1.72rem] lg:mx-0">
              {site.hero.tagline}
            </p>
            <p className="mx-auto mt-3 max-w-xl text-pretty text-[1.22rem] leading-relaxed text-silver-light sm:text-[1.36rem] lg:mx-0">
              {site.hero.description}
            </p>
          </motion.div>

          <motion.div
            {...fade(0.26)}
            className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center lg:justify-start"
          >
            <button
              type="button"
              onClick={() => openBooking()}
              className="btn btn-primary !px-8 !py-4 !text-[0.88rem]"
            >
              {site.hero.primaryCta}
            </button>
            <button
              type="button"
              onClick={() => openCatalog()}
              className="btn btn-outline !px-8 !py-4 !text-[0.88rem]"
            >
              {site.hero.secondaryCta}
              <ArrowDown className="h-[1.1rem] w-[1.1rem]" strokeWidth={1.6} aria-hidden="true" />
            </button>
          </motion.div>

          <motion.ul
            {...fade(0.34)}
            aria-label="Destaques dos atendimentos"
            className="mt-8 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 font-serif text-[1.2rem] italic leading-snug text-silver-light lg:justify-start"
          >
            {site.hero.highlights.map((item, index) => (
              <li key={item} className="flex items-center gap-3">
                {index > 0 && (
                  <span aria-hidden="true" className="inline-block h-1 w-1 rotate-45 bg-parchment/60" />
                )}
                <span>{item}</span>
              </li>
            ))}
          </motion.ul>
        </div>
      </div>

      {/* Indicador de rolagem (apenas desktop) */}
      <a
        href="#regras"
        aria-label="Rolar para as regras de atendimento"
        className="absolute bottom-6 left-1/2 z-20 hidden -translate-x-1/2 flex-col items-center gap-3 text-silver-light transition-colors hover:text-bone lg:flex"
      >
        <span className="font-serif text-[0.78rem] uppercase tracking-[0.34em]">Descer</span>
        <span className="relative block h-12 w-px overflow-hidden bg-silver/25">
          <span className="anim-scroll-cue absolute left-0 top-0 block h-6 w-px bg-parchment" />
        </span>
      </a>

      {/* Transição suave para a próxima seção */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[15] h-20 bg-gradient-to-t from-ink to-transparent"
      />
    </section>
  );
}
