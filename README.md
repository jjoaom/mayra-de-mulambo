# Mayra de Mulambo — site de cartomancia e tarô

Site institucional de página única (React + TypeScript + Vite + Tailwind CSS v4), com estética gótica sombria, vitoriana e barroca-esotérica construída a partir da identidade visual da marca.

## Fluxo da página

1. **Hero** — abertura com a identidade da marca (nome em letra medieval, retábulo com sigilo, tridente, cartas e velas animadas).
2. **Regras de atendimento** — texto literal da especificação, antes de qualquer escolha.
3. **Catálogo de Tiragens / Marque sua consulta** (seção única `#consultas`) — começa como catálogo (cards com consultas, valores e adicional). O botão "Marque sua consulta" (ou um card "Tenho interesse") troca o catálogo por um painel de agendamento na mesma seção, com uma animação de cartas embaralhando e saindo; o link "Ver o catálogo de novo" volta sem perder o que já foi marcado.
4. **Sobre** — apresentação (placeholders editáveis) ao final.
5. **Rodapé** — navegação, Instagram e WhatsApp.

A navegação do topo (Início, Regras, Consultas, Agendar, Sobre) usa scrollspy; "Consultas" e "Agendar" apontam para a mesma seção, cada um abrindo a visão correspondente. O menu mobile e o rodapé seguem a mesma ordem. Não há mais seção de Contato separada nem galeria.

## Linguagem visual

- **Grimório editorial**: as seções têm o motivo das fases da lua, o título em fonte medieval e, quando necessário, um subtítulo — sem numerais romanos, tarjas ou excesso de ornamentos.
- **Tipografia**: o nome da marca, os títulos e os preços usam **Pirata One** (medieval blackletter, mais legível em tamanho grande); **UnifrakturCook** aparece só como acento decorativo (o "de" do Hero e a assinatura no Sobre). O corpo do texto fica em **Cormorant Garamond**, com serifa legível. Fonte só nos títulos e no nome, como pedido — nada de blackletter em textos corridos.
- **Hero como retábulo**: o nome "Mayra de Mulambo" é o elemento dominante. Ao lado (e no topo, no celular), um arco gótico emoldura o sigilo girando devagar, com o tridente, duas cartas de tarô que se embaralham de tempos em tempos e velas procedurais na base.
- **Velas animadas**: `src/components/Candles.tsx` desenha velas pretas e vinho em SVG, com chamas que oscilam, halo de luz pulsante e fios de fumaça que sobem.
- **Encruzilhada Viva (cena 3D)**: `src/components/sections/Ritual.tsx` é só a seção e os overlays; o motor Three.js fica em `src/components/sections/ritual/` (`scene.ts`, `textures.ts`, `fire.ts`, `post.ts`). A cena tem ambiente HDR procedural (PMREM) para refletir no tridente de aço forjado fincado no chão, luar frio com sombra, braseiro com luz pontual de chama trêmula, velas com poça de cera acesa, chamas e brasas procedurais em shader na GPU, sigilo de fogo animado no piso (a arte `logo-fogo.webp`, única no chão) e pós-processamento HDR (bloom seletivo no fogo + gradação com vinheta e grão fino) via `renderer.setEffects()`. Com `prefers-reduced-motion`, renderiza um quadro estático; fora da tela, a animação pausa; sem WebGL, cai no fallback com o sigilo.
- **Cartas em movimento**: `src/components/Deal.tsx` faz os cards de consultas e o card de adicional entrarem como cartas sendo distribuídas (giro e deslocamento curtos, só `transform` e `opacity`, uma vez por elemento). No Hero, as duas cartas trocam de lugar periodicamente.
- **Paleta**: fundo `#0C0706`, superfícies escuras (`#211B18`, `#3A0C0E`, `#3C2423`), prata envelhecida (`#6E6461`) e prata clara (`#B9ABA8`) em títulos, filetes e ornamentos; osso (`#EDE4DA`) e pergaminho (`#D9CAB8`) nos textos; vinho apenas como acento. Os tokens ficam em `src/index.css` (`@theme`).

## Marque sua consulta (agendamento)

- **Cards → painel**: o botão "Marque sua consulta" abre o painel vazio; o botão "Tenho interesse" de um card abre o painel já marcando a opção (serviços de uma opção, como "Dois caminhos" ou o adicional "Conselho opcional") ou levando o foco até as opções do serviço. A troca é animada (baralho de sigilos que embaralha e sai) e, com "reduzir movimento", vira troca direta.
- **Voltar sem perder**: "Ver o catálogo de novo" volta ao catálogo mantendo seleção, campos e total.
- **Escolha**: cada serviço aceita uma opção por vez (ex.: "1 hora" ou "30 minutos" em Tiragens livres). Tocar de novo desmarca. É possível combinar vários serviços e adicionais.
- **Adicionais**: "Conselho opcional" (+R$ 10) e "Atendimento de urgência" (+R$ 10, conforme a regra 4).
- **Campos livres**: nome, melhor dia/horário e perguntas/assunto — todos opcionais.
- **Resumo**: lista os itens com preços, o total estimado e só libera "Iniciar atendimento" quando há ao menos uma consulta escolhida. Abaixo ficam o aviso "Você será direcionado ao WhatsApp com uma mensagem de agendamento já escrita.", o botão "Limpar formulário" (quando há algo preenchido) e um link discreto para falar direto no WhatsApp.
- **Mensagem gerada**: `src/lib/booking.ts` monta o texto estruturado (`*Consultas:*`, `*Adicionais:*`, `*Total estimado:*`, `*Nome:*`, `*Melhor dia e horário:*`, `*Perguntas / assunto:*`) e `buildWhatsAppUrl` codifica para `https://wa.me/553198038935?text=...`. Os valores e cálculos vêm de `src/config/services.ts`.
- **Estado compartilhado**: visão catálogo/agendamento, foco e animação ficam em `src/lib/bookingContext.tsx`. O deep link `#agendar` abre direto no painel.

## Como rodar

Requer Node.js 20+.

```bash
npm install
npm run dev      # servidor local em http://localhost:5173
npm run build    # gera a versão de produção em dist/
npm run preview  # pré-visualiza a build de produção
npm run images   # regenera as imagens otimizadas a partir de images/
```

A pasta `dist/` é estática e pode ser publicada em qualquer hospedagem (Netlify, Vercel, Cloudflare Pages, Hostinger, etc.).

## Onde editar o conteúdo

Todo o texto editável fica separado dos componentes, em `src/config/`:

| Arquivo | Conteúdo |
| --- | --- |
| `src/config/site.ts` | Marca, WhatsApp, Instagram, navegação, textos do hero, regras, catálogo, formulário de agendamento, Sobre e rodapé. |
| `src/config/services.ts` | Consultas e valores (Pergunta complexa, Sim ou não, Tiragens livres, Conselho de direcionamento por área, Dois caminhos, Templo de Afrodite e Conselho opcional adicional). |
| `src/config/rules.ts` | Texto das regras de atendimento (mantido literalmente conforme a especificação). |

O Instagram já está configurado: `instagramUrl: 'https://www.instagram.com/mayra_cartomante/'` e `instagramHandle: '@mayra_cartomante'`. O link aparece no menu mobile e no rodapé. Para trocar, edite os dois campos em `src/config/site.ts`.

### O que ainda precisa ser preenchido

- **Sobre**: os parágrafos em `site.about.paragraphs` e o texto de destaque `site.about.lead` são placeholders. Enquanto `site.about.photo` estiver vazio, a seção exibe o sigilo da marca em um arco gótico com velas animadas na base; para usar uma foto, coloque o arquivo em `public/images/` e preencha `photo` e `photoAlt`.
- **Descrições das consultas** (opcional): os campos `description` em `src/config/services.ts` estão vazios para não inventar informações; se quiser, escreva uma breve descrição para cada serviço.
- **WhatsApp**: o link é montado a partir de `site.contact.whatsappNumber` (somente dígitos, com DDI) e o número exibido vem de `site.contact.whatsappDisplay`.

## Imagens

- Os arquivos originais em `images/` não são alterados nem servidos pelo site.
- `scripts/optimize-images.mjs` (executado por `npm run images`) recorta bordas transparentes, redimensiona e converte tudo para WebP em `public/images/`, além de gerar `public/favicon.png`, `public/apple-touch-icon.png` e o derivado `logo-fogo.webp` a partir de `public/logo-fogo.png`.
- O site usa apenas: `sigilo.webp` (cabeçalho, Hero, menu mobile, Sobre e rodapé), `sigilo-astral.webp` (fundo dos selos no Hero e no Sobre), `sigilo-fogo.webp` e `sigilo-rubro.webp` (cartas do Hero), `logo-fogo.webp` (sigilo de fogo no piso da cena 3D, derivado de `public/logo-fogo.png`), `tridente.webp` (Hero), `fumaca.webp` (fundo do formulário de agendamento) e `poster-catalogo.webp` (imagem de compartilhamento em `index.html`). As imagens da antiga galeria foram removidas de `public/images/`, mas continuam em `images/` e podem ser regeradas.
- Para trocar ou adicionar imagens, coloque os arquivos em `images/`, rode `npm run images` e ajuste os nomes/caminhos em `Hero.tsx`, `About.tsx`, `Services.tsx`, `BookingPanel.tsx`, `Header.tsx`, `Footer.tsx` ou `index.html` (a arte do sigilo da cena 3D é a exceção: o original fica em `public/logo-fogo.png` e o `npm run images` gera o WebP usado pela cena).

## Estrutura

```
images/                     originais (não publicados)
public/images/              imagens WebP otimizadas usadas pelo site
scripts/optimize-images.mjs
src/
  App.tsx                   composição das seções + BookingProvider + link "Pular para o conteúdo"
  index.css                 tokens de tema (Tailwind v4 @theme), utilitários e animações
  config/                   todo o conteúdo editável (site, services, rules)
  lib/
    booking.ts              seleção, totais e montagem da mensagem do WhatsApp
    bookingContext.tsx      visão catálogo/agendamento, foco, animação e estado do pedido
    bookingMotion.ts        durações da troca catálogo/agendamento
  components/
    Icons.tsx               ícones de WhatsApp e Instagram (SVG próprios)
    Ornaments.tsx           fases da lua, cabeçalho de seção e marcas de canto
    Candles.tsx             velas procedurais em SVG (chama, halo e fumaça animados)
    Deal.tsx                entrada em estilo de carta distribuída (cards de consulta)
    Reveal.tsx              animação de entrada discreta (respeita prefers-reduced-motion)
    TarotCard.tsx           carta decorativa (moldura + sigilo), usada no Hero e no baralho
    ShuffleDeck.tsx         baralho decorativo que embaralha na troca catálogo/agendamento
    layout/                 Header (com menu mobile) e Footer
    sections/               Hero, Rules, Services (seção unificada), Ritual (Encruzilhada Viva), BookingPanel, About
    sections/ritual/        cena 3D da Encruzilhada Viva (scene, textures, fire, post)
    cards/ServiceCard.tsx
```

## Acessibilidade e desempenho

- Link para pular direto ao conteúdo, foco visível, rótulos ARIA, menu mobile com trava de rolagem e fechamento por Esc.
- **Formulário acessível por teclado**: as opções são `<button type="button">` com `aria-pressed`; o resumo usa `<aside aria-labelledby>` e o total é anunciado em região `aria-live="polite"`. O botão desabilitado só aparece enquanto nenhuma consulta foi escolhida, com uma dica explícita ao lado.
- Suporte a `prefers-reduced-motion`: com a preferência ativa, a troca catálogo/agendamento é direta (sem baralho), as cartas entram sem giro/deslocamento, as velas ficam paradas, a fumaça some, rotações e pulsações decorativas são desativadas e o foco/rolagem até as opções é instantâneo.
- Movimento leve: as animações contínuas (selo girando, chamas, fumaça, embaralhada das cartas do Hero) usam apenas `transform`/`opacity`; a embaralhada acontece a cada ~19 s e as cartas entram uma única vez ao aparecer na tela.
- Imagens abaixo da primeira dobra com `loading="lazy"` e `decoding="async"`; fontes auto-hospedadas via `@fontsource` (apenas subconjunto latino: Pirata One 400, UnifrakturCook 700 e Cormorant Garamond 400–700 com itálicos).
- SEO básico no `index.html` (título, descrição, Open Graph, Twitter, favicon, theme-color, `lang="pt-BR"`).

## Observação sobre a grafia da marca

A grafia oficial confirmada é **Mayra de Mulambo**, usada em todos os textos do site. O selo circular da arte original (`mmname.png` → `sigilo.webp`) traz **MARYA DE MULAMBO** desenhado na própria arte; por isso o cabeçalho, o Hero, o Sobre, o menu mobile e o rodapé usam o sigilo sem letras (`sigilo.webp`) ao lado do nome correto, escrito em texto. Se quiser que a arte do selo também traga "MAYRA", é preciso gerar uma nova versão da imagem.

## Tipografia e legibilidade

- Texto base do site em 20px (Cormorant Garamond) e textos secundários com cor de prata mais clara (`--color-silver-light` em `src/index.css`) para melhor contraste no fundo escuro.
- Títulos de seção usam `clamp(2.45rem, 5.6vw, 4.2rem)` em Pirata One; o nome no Hero usa `clamp(4.4rem, 19vw, 9rem)` (primeiro nome) e `clamp(3.2rem, 14.4vw, 7rem)` (sobrenome). Preços e valores usam a mesma fonte medieval com o gradiente curto de "tinta prata" (`.metal-text`).
- `font-synthesis-weight: none` no `body`: Pirata One só tem o peso 400, então o navegador não "engorda" a fonte artificialmente.
- A logo do cabeçalho tem selo de 56px no celular e 72px no desktop. Para ajustar, edite as classes de tamanho em `src/components/layout/Header.tsx`, `src/components/sections/Hero.tsx` e `src/components/Ornaments.tsx`.
