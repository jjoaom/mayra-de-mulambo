# Refinamento do tridente de Pombagira

Data: 2026-12-28
Status: revisado após feedback visual do usuário

## Contexto

O tridente atual em `src/components/sections/ritual/scene.ts` tinha uma barra transversal que cortava a haste central, além de pontas exteriores muito abertas. Após experimentar uma parábola, o usuário pediu para substituí-la por um semicírculo contínuo, ligado à haste central reta e sem barra transversal.

## Decisões confirmadas

1. As pontas exteriores formam um semicírculo inferior simétrico de raio `1.33`, com o vértice inferior em `baseY = BAR_Y + 0.035`. Os extremos ficam em `x = ±1.33`, `y = baseY + 1.33`.
2. A haste central permanece reta e vertical e se encontra com o vértice do semicírculo.
3. Remover a barra transversal e os acabamentos em suas extremidades, evitando uma linha que corte a haste central.
4. A altura visível do tridente será 80% da altura visível atual. O objeto será escalado verticalmente em torno do plano do chão (`y = 0`), preservando o contato da ferragem com o chão.
5. Manter materiais, posição no altar, cubo de junção central e estrutura de duas geometrias fundidas por material.
6. Este refinamento não altera as velas, o braseiro ou os demais elementos da cena.

## Desenho

### Geometria do tridente

- Manter o eixo e a ponta central em linha vertical, encontrando o vértice inferior do semicírculo.
- Gerar uma única curva exterior contínua por amostragem angular: `x(θ) = r sin(θ)` e `y(θ) = baseY + r(1 - cos(θ))`, para `θ` entre `-π/2` e `π/2`, com `r = 1.33` e `baseY = BAR_Y + 0.035`.
- Usar amostras suficientes para uma curva visualmente suave, construir o tubo pela `TubeGeometry` existente e orientar cada ponta pela tangente da extremidade correspondente.
- Não construir barra transversal: o semicírculo exterior e a haste central formam a silhueta do garfo.
- Reduzir o conjunto em `0.8` no eixo vertical, aplicado em torno de `y = 0`. A altura máxima atual, aproximadamente `3.62` unidades acima do chão, passa a aproximadamente `2.90`.
- Continuar fundindo as partes em duas geometrias, uma por material, para manter o número de draw calls atual.

### Integração

- Atualizar somente `buildPombagiraTrident` e a constante/transformação de altura diretamente necessária em `scene.ts`.
- Preservar a inserção do cabo abaixo do chão e a junção entre haste central, cubo e semicírculo.
- Não introduzir dependências, controles de usuário, animações ou parâmetros configuráveis.

## Critérios de aceitação

- A curva exterior é um único semicírculo contínuo, simétrico, de raio `1.33`, sem barra transversal.
- As extremidades ficam em `x = ±1.33`, com elevação de `1.33` acima do vértice, ligadas à haste central reta.
- A haste central e sua ponta permanecem verticais.
- A altura visível total é reduzida em 20% em relação à geometria atualmente aprovada, sem deslocar o ponto de contato com o chão.
- O tridente continua conectado, visível e fundido em duas geometrias por material.
- `npm run lint` e `npm run build` passam.

## Validação

- Executar `npm run lint` e `npm run build`.
- Revisar a silhueta no tamanho desktop e mobile; confirmar abertura das laterais, eixo central reto, altura reduzida e contato com o chão.
