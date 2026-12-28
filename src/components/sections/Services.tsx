import { ArrowLeft, Shuffle } from 'lucide-react';
import { services } from '../../config/services';
import { site } from '../../config/site';
import { useBooking } from '../../lib/bookingContext';
import { ServiceCard } from '../cards/ServiceCard';
import { MoonPhases, SectionHeading } from '../Ornaments';
import { Reveal } from '../Reveal';
import { ShuffleDeck } from '../ShuffleDeck';
import { BookingPanel } from './BookingPanel';

/**
 * Seção única de consultas: começa como Catálogo de Tiragens e vira o painel
 * "Marque sua consulta" com uma animação de cartas embaralhadas saindo.
 * Voltar ao catálogo preserva tudo o que já foi marcado no painel.
 */
export function Services() {
  const catalog = site.services;
  const booking = site.booking;
  const { view, transition, openBooking, openCatalog } = useBooking();

  const showingBooking = view === 'booking';
  const leavingCatalog = transition === 'opening';
  const leavingBooking = transition === 'closing';

  return (
    <section
      id="consultas"
      aria-labelledby={showingBooking ? 'agendar-titulo' : 'consultas-titulo'}
      className="relative scroll-mt-20 overflow-hidden bg-ink-2 py-24 sm:py-28 lg:scroll-mt-24 lg:py-36"
    >
      {/* Bordas do bloco */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-silver/30 to-transparent"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-silver/30 to-transparent"
      />

      {/* Fundo */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(60%_42%_at_50%_0%,rgba(58,12,14,0.42)_0%,transparent_70%)]" />
        <div className="absolute inset-0 bg-lattice opacity-40" />
        {!showingBooking && (
          <>
            <img
              src="/images/poster-catalogo.webp"
              alt=""
              width={1344}
              height={756}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover object-center opacity-[0.13] saturate-[0.7] mix-blend-lighten"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-ink-2/70 via-ink-2/35 to-ink-2/85" />
          </>
        )}
        {showingBooking && (
          <>
            <div className="absolute inset-0 bg-[radial-gradient(50%_50%_at_88%_82%,rgba(58,12,14,0.34)_0%,transparent_72%)]" />
            <img
              src="/images/fumaca.webp"
              alt=""
              width={1400}
              height={2489}
              loading="lazy"
              decoding="async"
              className="mask-fade-b absolute bottom-0 left-1/2 h-[120%] max-w-none -translate-x-1/2 object-cover object-bottom opacity-25"
            />
          </>
        )}
      </div>

      <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
        {showingBooking ? (
          /* ---------- Visão: painel de agendamento ---------- */
          <div
            key="booking"
            className={`transition-[opacity,transform] duration-300 ease-out ${
              leavingBooking ? 'pointer-events-none translate-y-2 opacity-0' : 'opacity-100'
            }`}
          >
            <Reveal>
              <SectionHeading id="agendar-titulo" title={booking.title} subtitle={booking.subtitle} />
            </Reveal>

            <div className="mt-8 flex justify-center lg:mt-10">
              <button
                type="button"
                onClick={openCatalog}
                className="group inline-flex items-center gap-2.5 rounded-[2px] border border-silver/25 bg-[#0f0a09]/70 px-5 py-2.5 font-serif text-[0.84rem] font-semibold uppercase tracking-[0.2em] text-silver-light transition-[color,border-color,background-color] duration-300 hover:border-parchment/50 hover:bg-[#17100e] hover:text-bone"
              >
                <ArrowLeft
                  className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1"
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
                {booking.backLabel}
              </button>
            </div>

            <BookingPanel />
          </div>
        ) : (
          /* ---------- Visão: catálogo de tiragens ---------- */
          <div
            key="catalog"
            className={`transition-[opacity,transform] duration-300 ease-out ${
              leavingCatalog
                ? 'pointer-events-none -translate-y-2 opacity-0'
                : 'opacity-100'
            }`}
          >
            <Reveal>
              <SectionHeading id="consultas-titulo" title={catalog.title} subtitle={catalog.subtitle} />
            </Reveal>

            {/* Grade do catálogo */}
            <div className="mt-14 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:mt-16 lg:gap-6 xl:grid-cols-3">
              {services.map((service, index) => (
                <ServiceCard key={service.id} service={service} index={index} />
              ))}
            </div>

            {/* Nota, atalho para as regras e botão que abre o agendamento */}
            <Reveal className="mt-14 flex flex-col items-center text-center">
              <MoonPhases className="h-4 w-[9.5rem] text-silver/70" />
              <p className="mx-auto mt-5 max-w-2xl text-pretty text-[1.2rem] leading-relaxed text-silver-light sm:text-[1.32rem]">
                {catalog.footnote}
              </p>
              <a
                href="#regras"
                className="link-ornate mt-4 font-serif text-[0.9rem] font-bold uppercase tracking-[0.22em]"
              >
                {catalog.footnoteLinkLabel}
              </a>
              <button
                id="abrir-agendamento"
                type="button"
                onClick={() => openBooking()}
                className="btn btn-primary mt-7 !px-8 !py-4 !text-[0.88rem]"
              >
                <Shuffle className="h-[1.1rem] w-[1.1rem]" strokeWidth={1.7} aria-hidden="true" />
                {catalog.bookingCta}
              </button>
            </Reveal>
          </div>
        )}
      </div>

      {/* Baralho decorativo da troca de visão */}
      {transition && <ShuffleDeck phase={transition} />}
    </section>
  );
}
