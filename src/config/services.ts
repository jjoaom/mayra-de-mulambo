/**
 * Catálogo de consultas.
 * Os nomes e valores abaixo foram preservados exatamente como fornecidos.
 * "description" é opcional: preencha se quiser um texto de apoio em cada card.
 */

export type ServiceOption = {
  /** Rótulo da opção (ex.: "1 pergunta", "1 hora"). Vazio quando há apenas um preço. */
  label?: string;
  /** Valor em reais, sem símbolo. */
  price: number;
  /** Texto antes do valor, ex.: "+" para adicionais. */
  prefix?: string;
};

export type Service = {
  id: string;
  name: string;
  /** "adicional" recebe destaque visual diferente de uma consulta comum. */
  kind: 'consulta' | 'adicional';
  options: ServiceOption[];
  /** Descrição opcional (placeholder editável). Deixe vazia para não exibir. */
  description?: string;
};

export const services: Service[] = [
  {
    id: 'pergunta-complexa',
    name: 'Pergunta complexa',
    kind: 'consulta',
    options: [
      { label: '1 pergunta', price: 12 },
      { label: '2 perguntas', price: 20 },
      { label: '3 perguntas', price: 25 },
    ],
  },
  {
    id: 'perguntas-sim-ou-nao',
    name: 'Perguntas de sim ou não',
    kind: 'consulta',
    options: [{ price: 8 }],
  },
  {
    id: 'tiragens-livres',
    name: 'Tiragens livres',
    kind: 'consulta',
    options: [
      { label: '1 hora e 30 minutos', price: 125 },
      { label: '1 hora', price: 90 },
      { label: '30 minutos', price: 50 },
    ],
  },
  {
    id: 'conselho-por-area',
    name: 'Conselho de direcionamento por área',
    kind: 'consulta',
    options: [{ price: 30 }],
  },
  {
    id: 'dois-caminhos',
    name: 'Dois caminhos',
    kind: 'consulta',
    options: [{ price: 45 }],
  },
  {
    id: 'templo-de-afrodite',
    name: 'Templo de Afrodite',
    kind: 'consulta',
    options: [{ price: 50 }],
  },
  {
    id: 'conselho-opcional',
    name: 'Conselho opcional',
    kind: 'adicional',
    options: [{ price: 10, prefix: '+' }],
  },
];

/** Formata um valor em reais: 12 -> "R$ 12". */
export function formatPrice(value: number): string {
  return `R$ ${new Intl.NumberFormat('pt-BR').format(value)}`;
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

/** Numeral romano decorativo para a posição do card. */
export function romanAt(index: number): string {
  return ROMAN[index] ?? String(index + 1);
}
