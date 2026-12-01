# Uai, cadê o busão?

Extensão do Chrome (e do Edge) para quem pega ônibus em Belo Horizonte e passa o dia no computador. Você escolhe o seu ponto e a sua linha, e o ícone na barra mostra quantos minutos faltam para o ônibus chegar. O popup mostra também a hora de sair, levando em conta quanto tempo você leva a pé até o ponto. Não tem servidor, cadastro nem coleta de dados: a extensão lê direto os dados abertos da Prefeitura.

Página: [cadeobusao.pages.dev](https://cadeobusao.pages.dev)

![Popup da extensão com a linha 9202 no ponto da Avenida Amazonas 1518, sentido Pompeia: 4 min, depois 12 min, o balão "Corre que o trem já vem!", "Saia a pé às 15:48" e "Ônibus chega 15:50"](docs/img/popup.png)

## Como instalar

Pela **[Chrome Web Store](https://chromewebstore.google.com/detail/pogejglcemhnapdohibimdbdihnfkmga)**:

1. Abra a página da extensão e clique em **Usar no Chrome** (no Edge, permita extensões de outras lojas quando ele perguntar).
2. Confirme em **Adicionar extensão**.
3. Fixe o ícone: clique na peça de quebra-cabeça ao lado da barra de endereço e no alfinete do Busão.
4. Abra o popup, busque o ponto pelo endereço (ex.: "Av. Amazonas 1518"), escolha a linha e diga quantos minutos você leva até o ponto.

As atualizações chegam sozinhas pela loja.

**Sem a loja**, pelo arquivo: baixe o `.zip` da [última versão](https://github.com/iagoalvess/cade-o-busao/releases/latest), descompacte, abra `chrome://extensions`, ative o **Modo do desenvolvedor** e clique em **Carregar sem compactação** escolhendo a pasta. Computadores de empresa às vezes bloqueiam o modo do desenvolvedor.

## Como funciona

- **Quando consulta:** abrir o popup liga o acompanhamento por 30 minutos. Se você informar um horário habitual (ex.: 18:00), ele também liga sozinho, de 30 min antes até 1 h depois. Fora disso, a extensão não consulta nada.
- **O que consulta:** enquanto acompanha, a cada 30 segundos, o feed de posição dos ônibus da PBH (`temporeal.pbh.gov.br`), que traz a linha, o sentido e quantos metros cada ônibus já andou na viagem.
- **A conta:** para cada ônibus que ainda não passou pelo seu ponto, a extensão calcula a distância que falta pela rota (com as distâncias do GTFS) e converte em tempo pela tabela de horários daquele trecho e daquela faixa do dia. Esse tempo é corrigido pelo atraso recente do próprio ônibus, medido entre leituras seguidas. Sem tabela para o trecho, usa 15 km/h.
- **O que mostra:** o ícone ganha um selo âmbar com os minutos do próximo ônibus (`já` quando falta menos de 1 min); o popup mostra o próximo ("Agora" quando já está chegando), os 2 seguintes e a hora de sair. Não há notificação do Chrome: quando o primeiro ônibus que dá para pegar fica a até a sua caminhada mais 2 min, o mascote do popup aparece correndo.
- **Quando não dá:** sem leitura recente ou com o feed fora do ar, o selo mostra `?` e o popup explica; se nenhum ônibus vem antes do seu ponto, aparece "nenhum a caminho".

A previsão é uma estimativa a partir da posição que os ônibus informam, não um horário garantido. A validação dos dados (o que é cada campo do feed, a calibração da distância e os limites) está em [`docs/fase-0.md`](docs/fase-0.md). Algoritmo final: ver [`docs/algoritmo-eta.md`](docs/algoritmo-eta.md).

## Privacidade

- Não há servidor nem conta. A configuração (ponto, linha, caminhada e horário) fica salva só no seu navegador.
- A única chamada de rede é para o feed público da PBH, e só enquanto o acompanhamento está ligado.
- Permissões: `storage`, `alarms` e acesso apenas a `https://temporeal.pbh.gov.br/*`. A extensão não lê abas, histórico nem outros sites.
- Política de privacidade completa: [cadeobusao.pages.dev/privacidade](https://cadeobusao.pages.dev/privacidade).

## Estrutura do repositório

```
extensao/   a extensão (WXT, React, TypeScript, Tailwind, Manifest V3)
  entrypoints/   service worker (background.ts) e popup
  utils/         leitura do feed, conta do tempo, regras do ícone e do popup e armazenamento
  public/        ícones, poses do mascote, fonte e dados/bh.json
dados/      script que transforma o GTFS da PBH no JSON compacto da extensão
site/       página de apresentação (Vite, React, Tailwind), no Cloudflare Pages
marca/      identidade visual: manual, tokens, mascote, ícones, logos e criativos
docs/       validação dos dados, decisões e imagens do README
```

## Como desenvolver

Requer Node 22.18 ou mais novo. Situação atual, pendências e manutenção: [`docs/status-e-proximos-passos.md`](docs/status-e-proximos-passos.md).

```sh
npm install                 # instala os três pacotes (npm workspaces)
npm run dev -w extensao     # extensão em modo de desenvolvimento
npm run dev -w site         # página de apresentação
npm run gerar -w dados      # gera extensao/public/dados/bh.json a partir do GTFS

npm run lint                # oxlint
npm run format              # Prettier (format:check só confere)
npm run typecheck           # tsc --noEmit em cada pacote
npm run test                # Vitest
npm run build               # extensão em extensao/.output/chrome-mv3 e site em site/dist
```

Para testar a build no navegador: `chrome://extensions` → Modo do desenvolvedor → **Carregar sem compactação** → `extensao/.output/chrome-mv3`.

## Dados e licenças

- **Código:** [MIT](LICENSE). Pode usar, copiar e adaptar, mantendo o aviso de autoria.
- **Dados:** Prefeitura de Belo Horizonte / SUMOB, Portal de Dados Abertos ([dados.pbh.gov.br](https://dados.pbh.gov.br)), conjuntos "GTFS" e "Tempo Real Ônibus - Coordenada atualizada", licença [Creative Commons Atribuição (CC-BY)](http://www.opendefinition.org/licenses/cc-by).
- **Fonte:** Plus Jakarta Sans, sob a SIL Open Font License 1.1 (licença em [`marca/fontes/`](marca/fontes/Plus-Jakarta-Sans-LICENSE.txt)).
- **Mascote, ícones e marca:** feitos para este projeto, em [`marca/`](marca/manual.md).

## Aviso

Este não é um aplicativo oficial da Prefeitura de Belo Horizonte, da SUMOB ou da BHTrans, e não tem vínculo com elas. Ele só usa os dados abertos que a Prefeitura publica.
