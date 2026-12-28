import { ArrowDown } from 'lucide-react';
import { site } from '../../config/site';
import { rules } from '../../config/rules';
import { romanAt } from '../../config/services';
import { useBooking } from '../../lib/bookingContext';
import { FrameTicks, SectionHeading } from '../Ornaments';
import { Reveal } from '../Reveal';

export function Rules() {
  const copy = site.rules;
  const { openBooking } = useBooking();

  return (
    <section
      id="regras"
      aria-labelledby="regras-titulo"
      className="relative overflow-hidden bg-ink py-24 sm:py-28 lg:py-36"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-silver/25 to-transparent"
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(58%_52%_at_50%_100%,rgba(58,12,14,0.45)_0%,transparent_72%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(42%_42%_at_12%_6%,rgba(60,36,35,0.28)_0%,transparent_70%)]" />
      </div>

      <div className="relative mx-auto max-w-5xl px-5 sm:px-8">
        <Reveal>
          <SectionHeading id="regras-titulo" title={copy.title} subtitle={copy.subtitle} />
        </Reveal>

        {/* Página de grimório */}
        <Reveal delay={0.08} className="mt-12 lg:mt-16">
          <div className="paper-panel relative rounded-[3px] border border-silver/25 px-5 py-9 shadow-[0_55px_110px_-50px_rgba(0,0,0,0.95)] sm:px-12 sm:py-12 lg:px-16 lg:py-14">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-[9px] rounded-[2px] border border-silver/10"
            />
            <FrameTicks
              className="text-parchment/35"
              size="h-6 w-6 sm:h-8 sm:w-8"
            />

            <ol className="relative flex flex-col">
              {rules.map((rule, index) => (
                <li
                  key={index}
                  className={`flex items-start gap-4 sm:gap-7 ${
                    index === 0 ? '' : 'mt-6 border-t border-silver/12 pt-6 sm:mt-7 sm:pt-7'
                  }`}
                >
                  {/* Medalhão com numeral romano */}
                  <span
                    aria-hidden="true"
                    className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-parchment/45 bg-[radial-gradient(circle_at_35%_30%,#54161b_0%,#2c0b0d_70%,#190809_100%)] font-display text-[0.8rem] font-bold tracking-[0.08em] text-parchment shadow-[0_8px_16px_-8px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.08)] sm:h-11 sm:w-11 sm:text-[0.86rem]"
                  >
                    {romanAt(index)}
                  </span>
                  <p className="text-pretty font-serif text-[1.22rem] leading-relaxed text-bone sm:text-[1.44rem]">
                    <span className="sr-only">Regra {index + 1}: </span>
                    {rule}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </Reveal>

        {/* CTA */}
        <Reveal className="mt-10 flex flex-col items-center gap-4 text-center">
          <button
            type="button"
            onClick={() => openBooking()}
            className="btn btn-primary !px-8 !py-4 !text-[0.88rem]"
          >
            {copy.ctaLabel}
            <ArrowDown className="h-[1.1rem] w-[1.1rem]" strokeWidth={1.6} aria-hidden="true" />
          </button>
          <p className="max-w-md text-pretty text-[1.15rem] italic leading-relaxed text-silver-light">
            Você será direcionado ao WhatsApp com uma mensagem de agendamento já escrita.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
