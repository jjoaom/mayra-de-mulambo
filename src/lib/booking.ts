import { formatPrice, services, type Service, type ServiceOption } from '../config/services';
import { site } from '../config/site';

/**
 * Lógica do formulário "Marque sua consulta".
 * O visitante escolhe no máximo uma opção por serviço (ex.: "2 perguntas")
 * e pode combinar quantos serviços quiser. O texto abaixo é o que segue
 * para o WhatsApp, já estruturado para facilitar o atendimento.
 */

/** Mapa serviceId -> índice da opção escolhida naquele serviço. */
export type Selection = Record<string, number>;

export type BookingDetails = {
  name: string;
  questions: string;
  schedule: string;
  urgent: boolean;
};

type BookingLine = {
  service: Service;
  option: ServiceOption;
  optionIndex: number;
};

/** Taxa de urgência prevista nas regras de atendimento. */
export const URGENCY_FEE = 10;

/** Serviços de consulta (tudo que não é adicional). */
export const consultationServices = services.filter((service) => service.kind === 'consulta');
export const addonServices = services.filter((service) => service.kind === 'adicional');

/** Id no DOM do botão de uma opção (usado para levar o foco até ela). */
export function optionDomId(serviceId: string, optionIndex: number): string {
  return `opcao-${serviceId}-${optionIndex}`;
}

/** Marca ou desmarca uma opção; escolher outra opção do mesmo serviço substitui a anterior. */
export function toggleOption(selection: Selection, serviceId: string, optionIndex: number): Selection {
  const next = { ...selection };
  if (next[serviceId] === optionIndex) {
    delete next[serviceId];
  } else {
    next[serviceId] = optionIndex;
  }
  return next;
}

function selectedLines(selection: Selection): BookingLine[] {
  return services.flatMap((service) => {
    const optionIndex = selection[service.id];
    if (optionIndex === undefined) return [];
    const option = service.options[optionIndex];
    if (!option) return [];
    return [{ service, option, optionIndex }];
  });
}

export function consultationLines(selection: Selection): BookingLine[] {
  return selectedLines(selection).filter((line) => line.service.kind === 'consulta');
}

export function addonLines(selection: Selection): BookingLine[] {
  return selectedLines(selection).filter((line) => line.service.kind === 'adicional');
}

/** Nome do serviço com a opção escolhida: "Pergunta complexa (2 perguntas)". */
export function lineTitle(line: BookingLine): string {
  return line.option.label ? `${line.service.name} (${line.option.label})` : line.service.name;
}

/** Preço da linha com prefixo, quando houver: "R$ 20" ou "+R$ 10". */
export function linePriceLabel(line: BookingLine): string {
  return `${line.option.prefix ?? ''}${formatPrice(line.option.price)}`;
}

export function computeTotal(selection: Selection, urgent: boolean): number {
  const items = selectedLines(selection).reduce((sum, line) => sum + line.option.price, 0);
  return items + (urgent ? URGENCY_FEE : 0);
}

/** O atendimento só pode ser iniciado com pelo menos uma consulta escolhida. */
export function canSend(selection: Selection): boolean {
  return consultationLines(selection).length > 0;
}

/**
 * Monta a mensagem que abre no WhatsApp.
 * Usa *negrito* do WhatsApp nos rótulos e bullets "•" nas listas.
 */
export function buildBookingMessage(selection: Selection, details: BookingDetails): string {
  const consultas = consultationLines(selection);
  const adicionais = addonLines(selection);
  const name = details.name.trim();
  const questions = details.questions.trim();
  const schedule = details.schedule.trim();

  const blocks: string[] = ['Olá, Mayra! Vim pelo site e gostaria de agendar uma consulta.'];

  if (consultas.length > 0) {
    blocks.push(
      ['*Consultas:*', ...consultas.map((line) => `• ${lineTitle(line)} — ${linePriceLabel(line)}`)].join(
        '\n',
      ),
    );
  }

  const extras: string[] = [];
  if (adicionais.length > 0) {
    extras.push(...adicionais.map((line) => `• ${lineTitle(line)} — ${linePriceLabel(line)}`));
  }
  if (details.urgent) {
    extras.push(`• ${site.booking.urgencyLabel} — +${formatPrice(URGENCY_FEE)}`);
  }
  if (extras.length > 0) {
    blocks.push(['*Adicionais:*', ...extras].join('\n'));
  }

  if (consultas.length > 0) {
    blocks.push(`*Total estimado:* ${formatPrice(computeTotal(selection, details.urgent))}`);
  }

  const personal: string[] = [];
  if (name) personal.push(`*Nome:* ${name}`);
  if (schedule) personal.push(`*Melhor dia e horário:* ${schedule}`);
  if (questions) personal.push('*Perguntas / assunto:*', questions);
  if (personal.length > 0) blocks.push(personal.join('\n'));

  return blocks.join('\n\n');
}
