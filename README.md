# Uai, Cadê o Busão?

Extensão do Chrome (e do Edge) para quem pega ônibus em Belo Horizonte: você escolhe o seu ponto e a sua linha, e o ícone mostra quantos minutos faltam para o ônibus chegar. Sem servidor e sem conta: a extensão lê direto o feed público da PBH.

**Status:** em construção. O plano completo está em [`PLANO.md`](PLANO.md). A versão anterior (BusTracker, em .NET) está na tag `v1`.

## Estrutura

```
extensao/   extensão (WXT, React, TypeScript, Tailwind, Manifest V3)
dados/      script que transforma o GTFS da PBH em JSON para a extensão
site/       página de apresentação (Vite, React, Tailwind)
marca/      identidade visual: mascote, paleta e referências
docs/       investigações e decisões (fase 0)
```

## Comandos

Requer Node 22.18 ou mais novo.

```sh
npm install                 # instala os três pacotes (npm workspaces)
npm run dev -w extensao     # extensão em modo de desenvolvimento
npm run dev -w site         # página de apresentação
npm run gerar -w dados      # gera extensao/public/dados/*.json

npm run lint                # oxlint
npm run format              # Prettier (format:check só confere)
npm run typecheck           # tsc --noEmit em cada pacote
npm run test                # Vitest
npm run build               # extensão em extensao/.output/chrome-mv3 e site em site/dist
```

Para testar a extensão no navegador: `chrome://extensions` → modo do desenvolvedor → "Carregar sem compactação" → `extensao/.output/chrome-mv3`.

## Dados

Os dados vêm da Prefeitura de Belo Horizonte, no portal [dados.pbh.gov.br](https://dados.pbh.gov.br): o GTFS estático e a posição dos ônibus em tempo real (SUMOB), sob licença CC-BY. Detalhes, endereços e limitações em [`docs/fase-0.md`](docs/fase-0.md).
