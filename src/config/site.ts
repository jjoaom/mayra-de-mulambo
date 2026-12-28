/**
 * Conteúdo e dados de contato do site.
 * Edite este arquivo para atualizar textos, links e informações da marca
 * sem precisar mexer nos componentes.
 */

export type NavItem = { id: string; label: string };

export const site = {
  brand: {
    name: 'Mayra de Mulambo',
    firstName: 'Mayra',
    connector: 'de',
    lastName: 'Mulambo',
    role: 'Cartomancia & Leituras com baralho de Pombagira',
  },

  contact: {
    /**
     * Número do WhatsApp no formato internacional, só dígitos.
     * Este número foi extraído do link wa.me informado na proposta.
     */
    whatsappNumber: '553198038935',
    whatsappDisplay: '+55 31 98038-9352',
    defaultMessage: 'Olá, Mayra! Vim pelo site e gostaria de saber mais sobre as consultas.',
    /**
     * Instagram da marca. Enquanto estiver vazio, o link não aparece no site.
     * Exemplo: instagramUrl: 'https://www.instagram.com/seu-perfil'
     */
    instagramUrl: 'https://www.instagram.com/mayra_cartomante/',
    instagramHandle: '@mayra_cartomante',
    /**
     * TikTok da marca. Enquanto estiver vazio, o link não aparece no site.
     */
    tiktokUrl: 'https://www.tiktok.com/@mayra.dmulambo',
    tiktokHandle: '@mayra.dmulambo',
  },

  /** Navegação principal do topo (ordem das seções na página). */
  nav: [
    { id: 'inicio', label: 'Início' },
    { id: 'regras', label: 'Regras' },
    { id: 'consultas', label: 'Consultas' },
    { id: 'agendar', label: 'Agendar' },
    { id: 'sobre', label: 'Encruzilhada' },
  ] as NavItem[],

  /** Links de navegação do rodapé. */
  footerNav: [
    { id: 'inicio', label: 'Início' },
    { id: 'regras', label: 'Regras de atendimento' },
    { id: 'consultas', label: 'Consultas' },
    { id: 'agendar', label: 'Agendar consulta' },
    { id: 'sobre', label: 'Encruzilhada' },
  ] as NavItem[],

  hero: {
    tagline: 'Entre o mistério e a clareza, as cartas dizem o que precisa ser ouvido.',
    description:
      'Consultas de cartomancia e leituras com baralho de Pombagira, com atendimento reservado e agendamento pelo WhatsApp.',
    primaryCta: 'Agendar consulta',
    secondaryCta: 'Ver consultas',
    highlights: ['Cartomancia', 'leituras com baralho de Pombagira', 'Horário marcado'],
    sealAlt: 'Selo circular de Mayra de Mulambo com tridente, luas e estrelas em metal envelhecido',
  },

  rules: {
    title: 'Regras de atendimento',
    subtitle: 'Leia com atenção antes de agendar a sua consulta.',
    ctaLabel: 'Entendi, quero agendar',
  },

  services: {
    title: 'Catálogo de Tiragens',
    subtitle:
      'Cada atendimento é reservado com horário marcado. Veja as tiragens e os valores; ao marcar, o catálogo dá lugar ao pedido, que você monta na mesma tela.',
    footnote: 'O agendamento só é confirmado após o pagamento da consulta e o envio do comprovante.',
    footnoteLinkLabel: 'Rever regras de atendimento',
    cardCta: 'Tenho interesse',
    cardSelected: 'Selecionado',
    addonCta: 'Adicionar à consulta',
    addonSelected: 'Adicionado',
    badgeAddon: 'Adicional',
    bookingCta: 'Marque sua consulta',
  },

  booking: {
    title: 'Marque sua consulta',
    backLabel: 'Ver o catálogo de novo',
    subtitle:
      'Monte o seu pedido no seu ritmo: escolha as tiragens, acrescente os adicionais e conte um pouco do que procura. O resumo vira uma mensagem organizada para enviar à Mayra pelo WhatsApp.',
    chooseTitle: 'Escolha suas tiragens',
    chooseHint: 'Você pode combinar mais de uma. Toque de novo para desmarcar.',
    extrasTitle: 'Adicionais',
    detailsTitle: 'Conte um pouco mais',
    detailsHint: 'Opcional. Escreva com as suas palavras.',
    nameLabel: 'Seu nome',
    namePlaceholder: 'Seu nome',
    questionsLabel: 'Suas perguntas ou assunto',
    questionsPlaceholder: 'Ex.: o que preciso enxergar sobre...',
    scheduleLabel: 'Melhor dia e horário',
    schedulePlaceholder: 'Ex.: terça à noite, sábado à tarde',
    urgencyLabel: 'Atendimento de urgência',
    summaryTitle: 'Resumo do pedido',
    summaryEmpty: 'Nenhuma tiragem escolhida ainda. Selecione acima para montar a sua mensagem.',
    totalLabel: 'Total estimado',
    submitLabel: 'Iniciar atendimento',
    submitNote: 'Você será direcionado ao WhatsApp com uma mensagem de agendamento já escrita.',
    submitDisabledHint: 'Escolha ao menos uma tiragem para iniciar o atendimento.',
    clearLabel: 'Limpar formulário',
    directLabel: 'Prefere falar direto?',
    mobileMenuCta: 'Agendar consulta',
  },

  ritual: {
    title: 'Encruzilhada Viva',
    subtitle: 'Onde o ferro, a brasa e os caminhos se encontram em silêncio.',
    caption:
      'Toda consulta começa num ponto de força: o respeito à encruzilhada, à proteção e à verdade que as cartas revelam.',
    ctaLabel: 'Agendar minha leitura',
    canvasAlt:
      'Cena 3D atmosférica com um tridente de Exu em aço forjado fincado no chão, com um braseiro aceso ao pé, sigilo de fogo no piso, velas, brasas e fumaça suave.',
  },

  about: {
    title: 'Uma leitura feita com presença',
    lead: 'Mayra de Mulambo dedica-se à cartomancia e às leituras com baralho de Pombagira.',
    /**
     * Textos de apresentação (placeholders editáveis).
     * Substitua pelos textos reais da Mayra. Nenhuma informação biográfica
     * foi inventada.
     */
    paragraphs: [
      'Escreva aqui a apresentação de Mayra: quem ela é, como começou a ler as cartas e o que move o seu trabalho.',
      'Use este espaço para falar da sua abordagem de atendimento e do cuidado com cada consulta.',
    ],
    /**
     * Foto opcional (ex.: '/images/retrato.jpg').
     * Enquanto estiver vazia, o espaço mostra o selo da marca.
     */
    photo: '',
    photoAlt: 'Retrato de Mayra de Mulambo',
  },

  footer: {
    tagline: 'Cartomancia e leituras com baralho de Pombagira.',
    builtNote: 'Todos os direitos reservados.',
  },
};

/** Monta um link wa.me com mensagem pré-preenchida. */
export function buildWhatsAppUrl(message: string = site.contact.defaultMessage): string {
  const number = site.contact.whatsappNumber.replace(/\D/g, '');
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
