import { useMemo } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { formatPrice, type Service } from '../../config/services';
import { buildWhatsAppUrl, site } from '../../config/site';
import {
  URGENCY_FEE,
  addonLines,
  addonServices,
  buildBookingMessage,
  canSend,
  computeTotal,
  consultationLines,
  consultationServices,
  linePriceLabel,
  lineTitle,
  optionDomId,
} from '../../lib/booking';
import { useBooking } from '../../lib/bookingContext';
import { WhatsAppIcon } from '../Icons';
import { FrameTicks, MoonPhases, StarMark } from '../Ornaments';
import { Reveal } from '../Reveal';

/* ------------------------------------------------------------------ */
/* Linha de escolha: caixa de marcação + rótulo + preço                */
/* ------------------------------------------------------------------ */
type ToggleRowProps = {
  id: string;
  label: string;
  price: string;
  selected: boolean;
  flash?: boolean;
  onToggle: () => void;
};

function ToggleRow({ id, label, price, selected, flash = false, onToggle }: ToggleRowProps) {
  return (
    <button
      id={id}
      type="button"
      aria-pressed={selected}
      onClick={onToggle}
      className={`group/opt flex w-full items-center gap-3 rounded-[2px] border px-3.5 py-3 text-left transition-[background-color,border-color,box-shadow] duration-300 ease-out ${
        selected
          ? 'border-parchment/65 bg-[linear-gradient(180deg,rgba(96,22,28,0.82)_0%,rgba(48,12,14,0.92)_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_16px_30px_-22px_rgba(107,22,27,0.95)]'
          : 'border-silver/20 bg-[#120d0b] hover:border-parchment/40 hover:bg-[#17100e]'
      } ${flash ? 'ring-1 ring-parchment/55' : ''}`}
    >
      <span
        aria-hidden="true"
        className={`flex h-[1.2rem] w-[1.2rem] shrink-0 items-center justify-center rounded-[2px] border transition-colors duration-300 ${
          selected
            ? 'border-parchment bg-ember text-[#190708]'
            : 'border-parchment/45 bg-transparent text-transparent group-hover/opt:border-parchment/80'
        }`}
      >
        <Check className="h-3.5 w-3.5" strokeWidth={3.2} />
      </span>
      <span className="min-w-0 flex-1 font-serif text-[1.24rem] leading-snug text-bone">{label}</span>
      <span className="metal-text inline-block shrink-0 font-display text-[1.6rem] leading-none">
        {price}
      </span>
    </button>
  );
}

function OptionButton({
  service,
  optionIndex,
  label,
  flash,
}: {
  service: Service;
  optionIndex: number;
  label: string;
  flash?: boolean;
}) {
  const { selection, toggle } = useBooking();
  const option = service.options[optionIndex];
  if (!option) return null;
  const price = `${option.prefix ?? ''}${formatPrice(option.price)}`;
  return (
    <ToggleRow
      id={optionDomId(service.id, optionIndex)}
      label={label}
      price={price}
      selected={selection[service.id] === optionIndex}
      flash={flash}
      onToggle={() => toggle(service.id, optionIndex)}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Título interno de bloco do formulário                               */
/* ------------------------------------------------------------------ */
function BlockTitle({ children, hint }: { children: string; hint?: string }) {
  return (
    <div>
      <div className="flex items-center gap-3">
        <StarMark className="h-3 w-3 shrink-0 text-parchment/70" />
        <h3 className="font-display text-[1.95rem] leading-none text-bone sm:text-[2.15rem]">
          {children}
        </h3>
      </div>
      {hint && <p className="mt-2 text-[1.1rem] italic leading-snug text-silver-light">{hint}</p>}
    </div>
  );
}

const fieldLabel =
  'mb-2 block font-serif text-[0.82rem] font-semibold uppercase tracking-[0.22em] text-parchment/85';
const fieldInput =
  'w-full rounded-[2px] border border-silver/25 bg-[#0c0807] px-4 py-3 font-serif text-[1.22rem] leading-snug text-bone placeholder:italic placeholder:text-silver-light/45 transition-[border-color,box-shadow] duration-300 hover:border-silver/45 focus:border-parchment/70 focus:shadow-[0_0_0_3px_rgba(185,171,168,0.12)] focus:outline-none';

/* ------------------------------------------------------------------ */
/* Painel "Marque sua consulta": formulário + resumo                   */
/* ------------------------------------------------------------------ */
export function BookingPanel() {
  const copy = site.booking;
  const { selection, details, flashId, toggle, toggleUrgent, setName, setQuestions, setSchedule, reset } =
    useBooking();

  const multiGroups = consultationServices.filter((service) => service.options.length > 1);
  const singleGroups = consultationServices.filter((service) => service.options.length === 1);

  const consultas = consultationLines(selection);
  const adicionais = addonLines(selection);
  const total = computeTotal(selection, details.urgent);
  const ready = canSend(selection);
  const hasAnything =
    Object.keys(selection).length > 0 ||
    details.urgent ||
    details.name.trim() !== '' ||
    details.questions.trim() !== '' ||
    details.schedule.trim() !== '';

  const whatsappUrl = useMemo(
    () => buildWhatsAppUrl(buildBookingMessage(selection, details)),
    [selection, details],
  );
  const directUrl = buildWhatsAppUrl();

  return (
    <div className="mt-10 grid gap-6 lg:mt-14 lg:grid-cols-12 lg:gap-8">
      {/* Formulário */}
      <Reveal className="lg:col-span-7">
        <div className="paper-panel relative rounded-[3px] border border-silver/25 px-4 py-6 shadow-[0_45px_90px_-50px_rgba(0,0,0,0.95)] sm:px-7 sm:py-8">
          <FrameTicks className="text-parchment/35" />

          {/* 1. Tiragens */}
          <BlockTitle hint={copy.chooseHint}>{copy.chooseTitle}</BlockTitle>

          <div className="mt-5 flex flex-col gap-2.5">
            {multiGroups.map((service) => (
              <div
                key={service.id}
                className={`rounded-[3px] border bg-[#0f0a09] p-4 transition-[border-color,box-shadow] duration-500 sm:p-5 ${
                  flashId === service.id
                    ? 'border-parchment/55 shadow-[0_0_44px_-18px_rgba(120,28,32,0.95)]'
                    : 'border-silver/20'
                }`}
              >
                <h4 className="flex items-center gap-2.5 font-serif text-[0.86rem] font-semibold uppercase tracking-[0.22em] text-parchment/90">
                  <StarMark className="h-2 w-2 shrink-0 text-parchment/60" />
                  {service.name}
                </h4>
                <div className="mt-3.5 flex flex-col gap-2.5">
                  {service.options.map((option, optionIndex) => (
                    <OptionButton
                      key={option.label ?? option.price}
                      service={service}
                      optionIndex={optionIndex}
                      label={option.label ?? service.name}
                    />
                  ))}
                </div>
              </div>
            ))}

            <div className="grid gap-2.5 sm:grid-cols-2">
              {singleGroups.map((service) => (
                <OptionButton
                  key={service.id}
                  service={service}
                  optionIndex={0}
                  label={service.name}
                  flash={flashId === service.id}
                />
              ))}
            </div>
          </div>

          {/* 2. Adicionais e 3. Detalhes */}
          <div className="paper-panel relative mt-6 rounded-[3px] border border-silver/20 px-4 py-6 sm:mt-7 sm:px-6 sm:py-7">
            <FrameTicks className="text-parchment/25" />

            <BlockTitle>{copy.extrasTitle}</BlockTitle>
            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {addonServices.map((service) => {
                const option = service.options[0];
                if (!option) return null;
                return (
                  <ToggleRow
                    key={service.id}
                    id={optionDomId(service.id, 0)}
                    label={service.name}
                    price={`${option.prefix ?? '+'}${formatPrice(option.price)}`}
                    selected={selection[service.id] === 0}
                    flash={flashId === service.id}
                    onToggle={() => toggle(service.id, 0)}
                  />
                );
              })}
              <ToggleRow
                id="opcao-urgencia"
                label={copy.urgencyLabel}
                price={`+${formatPrice(URGENCY_FEE)}`}
                selected={details.urgent}
                flash={flashId === 'urgencia'}
                onToggle={toggleUrgent}
              />
            </div>

            <div className="mt-8 border-t border-silver/15 pt-7">
              <BlockTitle hint={copy.detailsHint}>{copy.detailsTitle}</BlockTitle>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className={fieldLabel}>{copy.nameLabel}</span>
                  <input
                    type="text"
                    name="nome"
                    autoComplete="name"
                    value={details.name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder={copy.namePlaceholder}
                    className={fieldInput}
                  />
                </label>
                <label className="block">
                  <span className={fieldLabel}>{copy.scheduleLabel}</span>
                  <input
                    type="text"
                    name="horario"
                    value={details.schedule}
                    onChange={(event) => setSchedule(event.target.value)}
                    placeholder={copy.schedulePlaceholder}
                    className={fieldInput}
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className={fieldLabel}>{copy.questionsLabel}</span>
                  <textarea
                    name="perguntas"
                    rows={3}
                    value={details.questions}
                    onChange={(event) => setQuestions(event.target.value)}
                    placeholder={copy.questionsPlaceholder}
                    className={`${fieldInput} resize-y`}
                  />
                </label>
              </div>
            </div>
          </div>
        </div>
      </Reveal>

      {/* Resumo e botão de iniciar atendimento */}
      <Reveal delay={0.1} className="lg:sticky lg:top-28 lg:col-span-5 lg:self-start">
        <aside
          aria-labelledby="resumo-titulo"
          className="paper-panel relative rounded-[3px] border border-parchment/30 px-5 py-7 shadow-[0_45px_90px_-50px_rgba(0,0,0,0.95)] sm:px-7 sm:py-8"
        >
          <FrameTicks className="text-parchment/40" />

          <h3
            id="resumo-titulo"
            className="metal-text font-display text-[2.05rem] leading-none sm:text-[2.25rem]"
          >
            {copy.summaryTitle}
          </h3>
          <MoonPhases className="mt-3.5 h-3.5 w-[9.5rem] text-parchment/55" />

          {consultas.length === 0 && adicionais.length === 0 && !details.urgent ? (
            <p className="mt-5 text-pretty text-[1.16rem] italic leading-relaxed text-silver-light">
              {copy.summaryEmpty}
            </p>
          ) : (
            <ul className="mt-5 flex flex-col gap-2.5" aria-label="Itens escolhidos">
              {consultas.map((line) => (
                <li key={line.service.id} className="flex items-baseline gap-2.5">
                  <span className="font-serif text-[1.18rem] leading-snug text-bone">
                    {lineTitle(line)}
                  </span>
                  <span
                    aria-hidden="true"
                    className="mb-1 min-w-3 flex-1 border-b border-dotted border-silver/35"
                  />
                  <span className="shrink-0 font-serif text-[1.14rem] font-semibold text-parchment">
                    {linePriceLabel(line)}
                  </span>
                </li>
              ))}
              {adicionais.map((line) => (
                <li key={line.service.id} className="flex items-baseline gap-2.5">
                  <span className="font-serif text-[1.18rem] leading-snug text-bone">
                    {lineTitle(line)}
                  </span>
                  <span
                    aria-hidden="true"
                    className="mb-1 min-w-3 flex-1 border-b border-dotted border-silver/35"
                  />
                  <span className="shrink-0 font-serif text-[1.14rem] font-semibold text-parchment">
                    {linePriceLabel(line)}
                  </span>
                </li>
              ))}
              {details.urgent && (
                <li className="flex items-baseline gap-2.5">
                  <span className="font-serif text-[1.18rem] leading-snug text-bone">
                    {copy.urgencyLabel}
                  </span>
                  <span
                    aria-hidden="true"
                    className="mb-1 min-w-3 flex-1 border-b border-dotted border-silver/35"
                  />
                  <span className="shrink-0 font-serif text-[1.14rem] font-semibold text-parchment">
                    +{formatPrice(URGENCY_FEE)}
                  </span>
                </li>
              )}
            </ul>
          )}

          {ready && (
            <div aria-live="polite" className="mt-5 flex items-end justify-between gap-4 border-t border-silver/20 pt-4">
              <span className="pb-1 font-serif text-[0.84rem] font-bold uppercase tracking-[0.22em] text-parchment/85">
                {copy.totalLabel}
              </span>
              <span className="metal-text font-display text-[2.75rem] leading-none">
                {formatPrice(total)}
              </span>
            </div>
          )}

          <div className="mt-6">
            {ready ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary w-full !py-4 !text-[0.9rem]"
              >
                <WhatsAppIcon className="h-[1.2rem] w-[1.2rem]" />
                {copy.submitLabel}
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="btn btn-primary w-full !py-4 !text-[0.9rem] opacity-45 disabled:cursor-not-allowed"
              >
                <WhatsAppIcon className="h-[1.2rem] w-[1.2rem]" />
                {copy.submitLabel}
              </button>
            )}

            <p className="mt-4 text-center text-pretty text-[1.1rem] italic leading-relaxed text-silver-light">
              {copy.submitNote}
            </p>
            {!ready && (
              <p className="mt-1.5 text-center text-pretty text-[1.06rem] leading-relaxed text-parchment/85">
                {copy.submitDisabledHint}
              </p>
            )}

            {hasAnything && (
              <button
                type="button"
                onClick={reset}
                className="mx-auto mt-4 flex items-center gap-2 font-serif text-[0.82rem] font-semibold uppercase tracking-[0.2em] text-silver-light transition-colors duration-300 hover:text-bone"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
                {copy.clearLabel}
              </button>
            )}
          </div>

          <p className="mt-6 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-silver/15 pt-4 text-center text-[1.08rem] text-silver-light">
            <span>{copy.directLabel}</span>
            <a
              href={directUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="link-ornate gap-1.5"
            >
              <WhatsAppIcon className="h-[1rem] w-[1rem] shrink-0" />
              {site.contact.whatsappDisplay}
            </a>
          </p>
        </aside>
      </Reveal>
    </div>
  );
}
