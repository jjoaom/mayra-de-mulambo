# Catálogo de Tiragens + Marque sua consulta em uma seção só

Data: 2026-12-27
Status: aprovado (usuário aprovou o desenho e pediu implementação direta)

## Problema

Hoje o site tem duas seções vizinhas: "Catálogo de Tiragens" (`#consultas`) e "Marque sua consulta" (`#agendar`). O visitante vê os cards, é levado para um formulário longo logo abaixo e a página fica com duas telas parecidas competindo. A proposta é unificar: uma seção só, que começa como catálogo e vira o painel de agendamento com uma animação de cartas sendo embaralhadas e saindo.

## Decisões (confirmadas com o usuário)

1. O catálogo dá lugar ao painel de agendamento (opções, adicionais, campos livres, resumo e botão do WhatsApp). Não são duas seções: é uma seção (`id="consultas"`) com duas visões.
2. Os botões "Tenho interesse" dos cards continuam: clicar num card abre o agendamento já com a consulta marcada (ou com foco nas opções, quando o serviço tem várias), como funciona hoje.
3. Dentro do agendamento há um link "Ver o catálogo de novo", no topo do painel, que volta ao catálogo mantendo tudo o que já foi marcado e escrito.
4. O menu do topo mantém 5 itens: "Consultas" abre o catálogo; "Agendar" abre o agendamento. Os dois apontam para a mesma seção. O botão "Agendar" do topo e os CTAs do Hero e das Regras abrem direto o agendamento.
5. Animação: um baralho com as artes dos sigilos (as mesmas cartas do Hero: `sigilo-fogo.webp`, `sigilo-rubro.webp`, `sigilo-astral.webp`) aparece centralizado sobre a página, embaralha num leve leque e sai voando pelos lados; o catálogo some e o painel de agendamento entra como cartas distribuídas. Voltar é mais curto: o painel some e as cartas entram voando dos lados e se acomodam no centro.

## Desenho

### Estado (`src/lib/bookingContext.tsx`)

- `view: 'catalog' | 'booking'` (inicial: `'booking'` se a URL já vier com `#agendar`, senão `'catalog'`).
- `transition: 'opening' | 'closing' | null`.
- `openBooking(serviceId?)`: rola até o topo da seção; se veio de um card, marca a opção única e destaca o serviço; com `prefers-reduced-motion` troca de visão na hora; senão define `transition='opening'` e, depois de `OPEN_MS` (1000 ms), troca para `view='booking'`.
- `openCatalog()`: com `prefers-reduced-motion` troca na hora; senão `transition='closing'` e, depois de `CLOSE_MS` (500 ms), volta para `view='catalog'`.
- Foco: depois da troca, o foco vai para a opção do serviço escolhido no card (centralizada na tela) ou, ao voltar, para o botão "Marque sua consulta".
- `chooseService` vira um apelido de `openBooking(serviceId)`; `selection`, `details`, `flashId`, `toggle`, `reset` continuam iguais.
- Um temporizador só; cliques durante a animação são ignorados.

### Seção unificada (`src/components/sections/Services.tsx`)

- Mantém `id="consultas"`, fundo, bordas e ornamentos do catálogo; `scroll-mt` para o cabeçalho fixo.
- Visão catálogo: título "Catálogo de Tiragens", grade de cards (com Deal), nota das regras e botão **"Marque sua consulta"** (`id="abrir-agendamento"`, ícone de embaralhar) que chama `openBooking()`.
- Visão agendamento: título "Marque sua consulta", link "Ver o catálogo de novo" (com `ArrowLeft`) e o `BookingPanel` (o formulário + resumo que antes eram a seção `Booking`), com a mesma fumaça de fundo.
- `aria-labelledby` alterna entre `consultas-titulo` e `agendar-titulo`.
- O conteúdo que está saindo ganha `opacity-0`/deslocamento curto; o que entra usa `Reveal` (e o Deal dos cards do catálogo ao voltar).

### Animação (`src/components/ShuffleDeck.tsx`)

- Overlay `position: fixed`, `pointer-events: none`, `aria-hidden`, renderizado em portal no `body`, acima do conteúdo (`z-40`, abaixo do cabeçalho).
- 7 cartas no desktop, 5 no celular; largura `clamp(74px, 19vw, 128px)`; visual `TarotCard` (extraído do Hero para `src/components/TarotCard.tsx`).
- Abertura (1000 ms): surgem empilhadas, abrem num leque curto, embaralham em dois tempos (metades indo e voltando) e voam pelos lados girando e sumindo, com atraso de 30 ms entre cartas.
- Fechamento (500 ms): entram voando dos lados, se juntam no centro e somem.
- Com `prefers-reduced-motion`, o overlay nunca é montado.

### Navegação

- `Header`: scrollspy em `inicio, regras, consultas, sobre`; quando a seção ativa é `consultas`, o destaque vai para "Agendar" se `view === 'booking'`, senão para "Consultas". Links "Consultas"/"Agendar" (desktop, mobile e botão do topo) chamam `openCatalog()`/`openBooking()`.
- `Footer`: "Consultas" e "Agendar consulta" com o mesmo comportamento; demais links seguem âncoras.
- `Hero`: CTA principal chama `openBooking()`; "Ver consultas" chama `openCatalog()`.
- `Rules`: CTA "Entendi, quero agendar" chama `openBooking()`.
- `About` volta para `bg-ink` para alternar com a seção unificada (`bg-ink-2`).

### Conteúdo (`src/config/site.ts`)

- `services.bookingCta`: "Marque sua consulta".
- `services.subtitle`: passa a explicar que dá para montar o pedido ali mesmo, ao marcar.
- Novo `booking.backLabel`: "Ver o catálogo de novo".

## Erros e limites

- Clique repetido durante a animação é ignorado; o temporizador é limpo ao desmontar.
- Sem JavaScript não há troca de visão; o catálogo continua visível com todos os preços e o link do WhatsApp segue disponível pelo rodapé e pelo menu mobile.
- A animação é só decorativa: nenhum conteúdo depende dela e leitores de tela não a anunciam.

## Testes

- Playwright em 1440, 820 e 390: abrir pelo botão, abrir por card de opção única e de várias opções, voltar mantendo seleção, atalhos do menu e do rodapé, `#agendar` na URL, `prefers-reduced-motion`, ausência de rolagem horizontal e de erros de console, capturas de quadros da animação.
- `npm run build` sem erros de tipo.
