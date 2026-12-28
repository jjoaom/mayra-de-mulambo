import { ArrowRight, Check, Plus } from 'lucide-react';
import { formatPrice, type Service } from '../../config/services';
import { site } from '../../config/site';
import { useBooking } from '../../lib/bookingContext';
import { Deal } from '../Deal';
import { FrameTicks, StarMark } from '../Ornaments';

type ServiceCardProps = {
  service: Service;
  /** Posição no catálogo (define o lado de onde a carta é distribuída). */
  index: number;
};

/**
 * Card de consulta com estética de página de livro antigo.
 * O botão não abre o WhatsApp direto: ele marca a consulta no formulário
 * "Marque sua consulta" (ou leva até as opções dele) e rola até lá.
 */
export function ServiceCard({ service, index }: ServiceCardProps) {
  const { selection, chooseService } = useBooking();
  const isAddon = service.kind === 'adicional';
  const isMulti = service.options.length > 1;
  const only = service.options[0];
  const selected = selection[service.id] !== undefined;

  if (isAddon) {
    return (
      <Deal className="h-full sm:col-span-2 xl:col-span-3" from="up" delay={0.1}>
        <article className="plate group relative flex h-full flex-col items-center gap-6 overflow-hidden rounded-[3px] border border-dashed border-silver/35 px-6 py-8 text-center transition-[border-color,box-shadow,transform] duration-500 ease-out hover:-translate-y-1 hover:border-parchment/55 hover:shadow-plate-hover sm:px-10 lg:flex-row lg:justify-between lg:gap-10 lg:px-12 lg:py-8">
          <FrameTicks className="text-silver/40 transition-colors duration-500 group-hover:text-parchment/65" />

          <div className="relative flex flex-col items-center gap-2 lg:items-start lg:gap-1.5 lg:text-left">
            <span className="inline-flex items-center gap-2 font-serif text-[1.08rem] italic text-parchment/85">
              <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rotate-45 border border-parchment/70" />
              {site.services.badgeAddon}
            </span>
            <h3 className="text-balance font-display text-[2rem] leading-tight tracking-[0.02em] text-bone sm:text-[2.2rem]">
              <span className="sr-only">Serviço adicional: </span>
              {service.name}
            </h3>
            {service.description && (
              <p className="mt-1 max-w-xl text-pretty text-[1.15rem] leading-relaxed text-silver-light sm:text-[1.3rem]">
                {service.description}
              </p>
            )}
          </div>

          <div className="relative flex shrink-0 flex-col items-center gap-4 sm:flex-row sm:gap-7">
            <p className="flex items-baseline gap-2.5">
              <span className="sr-only">Valor adicional de </span>
              <span className="metal-text inline-block font-display text-[2.9rem] leading-none sm:text-[3.2rem]">
                {only.prefix ?? '+'}
                {formatPrice(only.price)}
              </span>
            </p>
            <button
              type="button"
              onClick={() => chooseService(service.id)}
              className={`btn !px-6 !py-3.5 !text-[0.84rem] ${
                selected
                  ? 'border-parchment/60 bg-[rgba(58,12,14,0.5)] text-bone'
                  : 'btn-outline'
              }`}
            >
              {selected ? (
                <Check className="h-[1.05rem] w-[1.05rem] text-parchment" strokeWidth={2.4} aria-hidden="true" />
              ) : (
                <Plus className="h-[1.05rem] w-[1.05rem]" strokeWidth={1.8} aria-hidden="true" />
              )}
              {selected ? site.services.addonSelected : site.services.addonCta}
              <span className="sr-only">: {service.name}</span>
            </button>
          </div>
        </article>
      </Deal>
    );
  }

  return (
    <Deal className="h-full" from={index % 2 === 0 ? 'left' : 'right'} delay={Math.min(index, 5) * 0.08}>
      <article className="plate group relative flex h-full flex-col overflow-hidden rounded-[3px] border border-silver/20 px-6 pb-5 pt-8 text-center transition-[transform,border-color,box-shadow] duration-500 ease-out hover:-translate-y-1 hover:border-ember/35 hover:shadow-plate-hover sm:px-8">
        {/* marcas de canto discretas */}
        <FrameTicks className="text-silver/40 transition-colors duration-500 group-hover:text-parchment/70" />

        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-ember/45 to-transparent opacity-40 transition-opacity duration-500 group-hover:opacity-100"
        />

        <StarMark className="relative mx-auto h-2.5 w-2.5 text-parchment/55 transition-colors duration-500 group-hover:text-parchment/85" />

        <h3 className="relative mx-auto mt-4 max-w-[17rem] text-balance font-display text-[1.8rem] leading-[1.08] tracking-[0.02em] text-bone sm:text-[1.95rem]">
          {service.name}
        </h3>

        {service.description && (
          <p className="relative mt-3 text-center text-[1.15rem] leading-relaxed text-silver-light">
            {service.description}
          </p>
        )}

        {/* Valores */}
        <div className="relative flex flex-1 flex-col justify-center py-6">
          {isMulti ? (
            <ul className="flex flex-col gap-3 text-left" aria-label={`Valores de ${service.name}`}>
              {service.options.map((option) => (
                <li key={option.label ?? option.price} className="flex items-baseline gap-2.5">
                  <span className="font-serif text-[1.26rem] leading-snug text-bone">
                    {option.label}
                  </span>
                  <span aria-hidden="true" className="mb-1 flex-1 border-b border-dotted border-silver/45" />
                  <span className="metal-text inline-block font-display text-[1.65rem] leading-none">
                    {option.prefix}
                    {formatPrice(option.price)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex items-center justify-center gap-3">
              <span
                aria-hidden="true"
                className="hidden h-px w-6 bg-gradient-to-r from-transparent to-silver/60 sm:block"
              />
              <span className="metal-text inline-block font-display text-[3.3rem] leading-none sm:text-[3.6rem]">
                {only.prefix}
                {formatPrice(only.price)}
              </span>
              <span
                aria-hidden="true"
                className="hidden h-px w-6 bg-gradient-to-l from-transparent to-silver/60 sm:block"
              />
            </p>
          )}
        </div>

        {/* Escolher no formulário de agendamento */}
        <button
          type="button"
          onClick={() => chooseService(service.id)}
          className="relative inline-flex w-full items-center justify-center gap-2.5 border-t border-silver/12 pt-4 font-serif text-[0.84rem] font-bold uppercase tracking-[0.24em] text-silver-light transition-colors duration-300 hover:text-bone group-hover:text-parchment"
        >
          {selected && <Check className="h-[1.05rem] w-[1.05rem] text-parchment" strokeWidth={2.4} aria-hidden="true" />}
          {selected ? site.services.cardSelected : site.services.cardCta}
          <span className="sr-only">: {service.name}</span>
          {!selected && (
            <ArrowRight
              className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
              strokeWidth={1.6}
              aria-hidden="true"
            />
          )}
        </button>
      </article>
    </Deal>
  );
}
