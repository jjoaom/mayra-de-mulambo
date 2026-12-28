# Mayra de Mulambo

Site institucional (página única) para apresentação de serviços de cartomancia e agendamento via WhatsApp.

![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-0.188-000000?logo=threedotjs&logoColor=white)
![Framer Motion](https://img.shields.io/badge/Framer_Motion-15-0055FF?logo=framer&logoColor=white)

## Stack

- React 19 + TypeScript
- Vite 8
- Tailwind CSS v4 (`@tailwindcss/vite`)
- Framer Motion (animações)
- Three.js (cena 3D)
- Lucide React (ícones)

## Requisitos

- Node.js 20+

## Scripts

```bash
npm install
npm run dev      # servidor local (http://localhost:5173)
npm run build    # checagem de tipos + build de produção em dist/
npm run preview  # preview da build
npm run lint     # checagem de tipos (tsc --noEmit)
npm run images   # gera WebP/ícones em public/images a partir de images/
```

## Estrutura

```text
src/
  config/      conteúdo editável (textos, contatos, serviços, regras)
  components/  UI (layout, seções, ícones, ornamentos)
  lib/         estado e lógica de agendamento/WhatsApp
  index.css    tokens de tema (Tailwind v4 @theme)
public/images/ assets otimizados usados pelo site
images/        originais (não publicados)
scripts/       otimização de imagens
```

## Edição de conteúdo

| Arquivo | Conteúdo |
| --- | --- |
| `src/config/site.ts` | Marca, contatos/redes, navegação e textos das seções |
| `src/config/services.ts` | Serviços, opções, valores e adicionais |
| `src/config/rules.ts` | Regras de atendimento |

Contato/redes ficam em `site.contact` (`whatsappNumber`, `whatsappDisplay`, `instagramUrl`, `tiktokUrl` e handles).

## Imagens

- Coloque originais em `images/` e rode `npm run images` para gerar os arquivos em `public/images/`.
- O build em `dist/` é estático (compatível com Netlify, Vercel, Cloudflare Pages, etc.).

