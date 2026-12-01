# Como lançar uma versão

Checklist para publicar a extensão no GitHub Releases. O exemplo é a `v2.0.0`; numa versão nova, troque o número em todos os passos.

## 1. Dados

- [ ] Baixar o GTFS de novo: `npm run gerar -w dados`, sem argumentos (ele baixa o GTFS e a bdlinha da PBH para `dados/.cache/`). O GTFS atual vence em **31/12/2026** (ver [`fase-0.md`](fase-0.md), Decisão 2).
- [ ] Conferir o resumo que o script imprime: `versão` (o `feed_version` tem que ser novo), número de pontos, linhas e padrões parecido com o anterior, tamanho abaixo de 3 MB e nenhum padrão com distância quebrada.
- [ ] Se o backtest trouxe fatores por padrão, atualizar `dados/calibracao.json` (`porPadrao`) e rodar o `gerar` de novo.

## 2. Versão e conferência

- [ ] `extensao/package.json` com a versão nova (`"version": "2.0.0"`). O WXT copia esse número para o `manifest.json`.
- [ ] Tudo verde:

  ```sh
  npm run lint && npm run typecheck && npm run test && npm run build && npm run zip
  ```

- [ ] O zip sai em `extensao/.output/cade-o-busao-v2.0.0.zip` (cerca de 1,1 MB), sem source maps.
- [ ] Teste rápido: descompactar o zip, abrir `chrome://extensions`, ligar o modo do desenvolvedor, clicar em "Carregar sem compactação" e escolher a pasta descompactada (a que tem o `manifest.json`). Escolher um ponto e uma linha e ver o número no ícone.
- [ ] Commit e push na `main`.

## 3. Release no GitHub

**Com o workflow** (`.github/workflows/release.yml`), basta criar a tag e enviar:

```sh
git tag v2.0.0
git push origin v2.0.0
```

O GitHub Actions confere que a tag bate com a versão do `extensao/package.json`, roda lint, typecheck, test e zip e cria a Release com o zip anexado e as notas geradas pelos commits. Acompanhe na aba **Actions**. Depois, se quiser, edite o texto da Release (modelo abaixo).

**Sem o workflow** (ou se ele falhar), pela interface web:

- [ ] Abrir https://github.com/iagoalvess/cade-o-busao/releases/new.
- [ ] Em "Choose a tag", digitar `v2.0.0` e escolher "Create new tag" na `main`.
- [ ] Título: `v2.0.0`.
- [ ] Arrastar `extensao/.output/cade-o-busao-v2.0.0.zip` para a área de anexos.
- [ ] Colar as notas e clicar em "Publish release" (deixar "Set as the latest release" marcado).

Modelo de notas:

```md
Uai, Cadê o Busão? 2.0: a extensão do Chrome que mostra no ícone quantos minutos faltam para o seu ônibus chegar ao ponto, em BH.

**Como instalar**
1. Baixe `cade-o-busao-v2.0.0.zip` aqui embaixo, em "Assets", e descompacte.
2. Abra `chrome://extensions` e ligue o "Modo do desenvolvedor" (canto superior direito).
3. Clique em "Carregar sem compactação" e escolha a pasta descompactada (a que tem o arquivo `manifest.json`).
4. Fixe o ícone na barra, escolha o seu ponto e a sua linha.

Funciona também no Edge (`edge://extensions`). Computadores de empresa às vezes bloqueiam o modo do desenvolvedor.

Dados: Prefeitura de Belo Horizonte (dados.pbh.gov.br), licença CC-BY.
```

## 4. Depois de publicar

- [ ] Abrir https://github.com/iagoalvess/cade-o-busao/releases/latest (o link da landing) e conferir que ele cai na `v2.0.0` e que o zip baixa e descompacta.

## 5. Landing no Cloudflare Pages

Uma vez só, depois de criar a conta no Cloudflare:

- [ ] Workers & Pages → Create → Pages → "Connect to Git" → escolher `iagoalvess/cade-o-busao`.
- [ ] Branch de produção: `main`. Framework preset: nenhum.
- [ ] Build command: `npm run build -w site`. Build output directory: `site/dist`. Root directory: deixar vazio (a raiz do repositório, por causa dos workspaces).
- [ ] Variável de ambiente `NODE_VERSION` = `22.18.0` (ou mais nova).
- [ ] Projeto chamado `cade-o-busao`, para sair em `cade-o-busao-k93.pages.dev`. Abrir e conferir o botão de download.

Depois disso, cada push na `main` publica a landing sozinho.
