# Refinamento do tridente de Pombagira

Data: 2026-12-28
Status: aprovado para especificação; implementação ainda não aprovada

## Contexto

O tridente atual em `src/components/sections/ritual/scene.ts` já tem barra transversal arqueada e hastes laterais curvas, mas as curvas atuais mudam de direção e parecem tortas. O usuário escolheu hastes laterais abrindo para fora, haste central reta e pediu reduzir a altura em mais 20%, usando como referência uma parábola de coeficiente 0,30.

## Decisões confirmadas

1. As duas hastes laterais abrem para fora.
2. A haste central permanece reta e vertical.
3. A curvatura lateral usa `offset(t) = ±0.30 * t²`, com `t` normalizado de 0 na base a 1 no topo. Isso representa deslocamento lateral total de 0,30 unidade por haste.
4. A altura visível do tridente será 80% da altura visível atual. O objeto será escalado verticalmente em torno do plano do chão (`y = 0`), preservando o contato da ferragem com o chão.
5. A largura, materiais, posição no altar, barra transversal suavemente arqueada e estrutura de duas geometrias fundidas por material permanecem.
6. Este refinamento não altera as velas, o braseiro ou os demais elementos da cena.

## Desenho

### Geometria do tridente

- Manter o eixo e a ponta central em linha vertical.
- Gerar cada haste lateral por amostragem uniforme da parábola `x(t) = xBase + lado * 0.30 * t²`, com altura interpolada linearmente entre sua base e o ponto de encontro com a ponta.
- Usar amostras suficientes para uma curva visualmente suave, construir o tubo pela `TubeGeometry` existente e orientar a ponta pela tangente terminal da haste.
- Reduzir o conjunto em `0.8` no eixo vertical, aplicado em torno de `y = 0`. A altura máxima atual, aproximadamente `3.62` unidades acima do chão, passa a aproximadamente `2.90`.
- Continuar fundindo as partes em duas geometrias, uma por material, para manter o número de draw calls atual.

### Integração

- Atualizar somente `buildPombagiraTrident` e a constante/transformação de altura diretamente necessária em `scene.ts`.
- Preservar a inserção do cabo abaixo do chão e a junção entre haste central, cubo e barra transversal.
- Não introduzir dependências, controles de usuário, animações ou parâmetros configuráveis.

## Critérios de aceitação

- As hastes laterais descrevem parábolas contínuas que se afastam monotonamente do centro; não apresentam inflexões onduladas.
- O deslocamento lateral no topo é 0,30 unidade por lado, com o sinal espelhado entre esquerda e direita.
- A haste central e sua ponta permanecem verticais.
- A altura visível total é reduzida em 20% em relação à geometria atualmente aprovada, sem deslocar o ponto de contato com o chão.
- O tridente continua conectado, visível e fundido em duas geometrias por material.
- `npm run lint` e `npm run build` passam.

## Validação

- Executar `npm run lint` e `npm run build`.
- Revisar a silhueta no tamanho desktop e mobile; confirmar abertura das laterais, eixo central reto, altura reduzida e contato com o chão.
