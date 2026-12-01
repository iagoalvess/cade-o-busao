# Manual do Uai, cadê o busão?

Consolidado em **01/12/2026**, ao fim da exploração do mascote (`mascote/exploracao/`). Os tokens ficam em [marca.json](marca.json); o histórico de escolhas, em [GOSTO.md](GOSTO.md).

## Essência

Uma extensão do Chrome que mostra quantos minutos faltam para o busão chegar ao ponto em Belo Horizonte, sem precisar pegar o celular. Um número, uma decisão: sair agora ou esperar.

- Nome por extenso: **Uai, cadê o busão?**, com vírgula e interrogação. O nome é "Uai, cadê o busão?", com minúsculas depois da vírgula (regra do português para títulos e nomes); nunca com "Cadê" e "Busão" em maiúscula. Apelido: **Busão**, o mesmo do mascote, para quando o nome inteiro fica estranho no meio da frase ("no alfinete do Busão").
- Tagline: **Já vem.** Aparece pouco: no hero, na loja e no post.
- Mascote: o **Busão**, a frente de um ônibus convencional de BH com o letreiro da linha **9202** (Pompéia/Jardim América, uma linha convencional real que passa pelo Centro).

## Voz

**Mineira leve, próxima e direta.** Fala como alguém do ponto de ônibus, sem fazer personagem.

- Pode: "uai", "busão", "já vem", "sai agora que dá tempo", "o 9202 tá a 4 minutos".
- No máximo **um "uai" por tela**. O nome já carrega o sotaque.
- O nome se escreve "Uai, cadê o busão?", com minúsculas depois da vírgula, em título, texto, logo e loja. No meio da frase, quando o nome inteiro fica estranho, use o apelido "Busão".
- Números sempre em algarismos ("4 min"), porque o número é a informação.
- Não usar: caricatura ("uai sô" em toda frase, "trem", "nóis"), promessa de horário exato ("chega às 8h02"), jargão (GPS, API, tempo real) nem urgência falsa.

## Cores

| Token | Cor | Papel |
|---|---|---|
| `fundo` | `#F5F1E8` | Fundo creme quente de todas as telas e da landing |
| `cartao` | `#FFFDF8` | Cartões, popup e listas |
| `texto` / `primaria` | `#12263F` | Texto, logo e marca. É o azul-escuro da frota convencional (Pantone 296C) |
| `texto-suave` | `#55606B` | Texto secundário, legendas e horário da última atualização |
| `linha` | `#D9D3C7` | Divisórias e bordas de cartão |
| `acao` | `#FFB020` | Âmbar do letreiro: botões em pílula, badge de minutos, destaque. **Sempre com texto `#12263F` por cima** |
| `cinza-frota` | `#A7A59D` | Faixa da frota (Pantone 422C): detalhes e ilustração, nunca texto |

A frota convencional usa azul e cinza ([manual Sumob, mai/2026](https://prefeitura.pbh.gov.br/sites/default/files/estrutura-de-governo/sumob/2026/manual-de-veiculos_layout-externo_conv_0526.pdf)). O âmbar vem do letreiro de LED. As fontes de cada cor estão em [referencias/bh/FONTES.md](referencias/bh/FONTES.md).

### Contraste

Razões calculadas por luminância relativa sRGB (WCAG):

| Par | Razão | Uso |
|---|---|---|
| texto `#12263F` sobre fundo `#F5F1E8` | **13,55:1** | ok para qualquer tamanho |
| texto sobre cartão `#FFFDF8` | **15,03:1** | ok |
| texto suave `#55606B` sobre fundo | **5,69:1** | ok para texto corrido (AA) |
| texto suave sobre cartão | **6,31:1** | ok |
| azul `#12263F` sobre âmbar `#FFB020` | **8,35:1** | botão e badge: ok |
| âmbar sobre fundo creme | **1,62:1** | **nunca usar âmbar como cor de texto** |
| cinza da frota sobre fundo | **2,19:1** | só decorativo |
| azul sobre a barra escura do Chrome `#202124` | **1,05:1** | o azul some: por isso o ícone pequeno tem contorno creme (**14,71:1**) |

## Tipografia

**Plus Jakarta Sans**, variável 200–800 (OFL), a mesma do Kapa. Arquivo em `fontes/plus-jakarta-sans-latin-wght-normal.woff2`, com a licença ao lado.

- Logo e títulos: **800 (ExtraBold)**, espaçamento −0,02em. No logo, a vírgula e o "?" são aproximados à mão (−0,09em), porque a fonte deixa um vão largo antes deles.
- Número de minutos: 800, o maior elemento da tela.
- Corpo: 500. Legenda: 500, em `texto-suave`.
- Não usar outra fonte, contorno, sombra ou 3D nas letras.

## Logo

- `logos/logo.png` e `logos/logo.svg`: símbolo (a v01-convencional no quadrado arredondado) mais "Uai, cadê o busão?" em azul-escuro. É o logo do header da landing e do post.
- `logos/logo-horizontal.png` e `.svg`: só o texto, para espaços estreitos ou quando o mascote já aparece na tela.
- `logos/simbolo.png`: só o quadrado com o mascote (512 px).
- Os SVGs têm a fonte e o símbolo embutidos em base64 e funcionam em navegador (`<img>`). Para gráfica, use o PNG ou converta o texto em curvas.
- Fundo sempre creme ou branco. Sobre fundo escuro, use o texto em creme `#F5F1E8`; não existe versão do logo para fundo escuro ainda.

## Ícone pequeno e ícone grande

| Tamanho | Arquivo | O que é |
|---|---|---|
| 16 px | `icones/icone-16.png` (fonte `icone-16.svg`) | Redesenhado à mão na grade de pixels: frente recortada, contorno creme de 1 px, letreiro só como faixa âmbar, sem número |
| 32 px | `icones/icone-32.png` (fonte `icone-32.svg`) | Mesmo desenho, com contorno de 2 px e o letreiro preto com uma faixa âmbar de LED |
| 48 px | `icones/icone-48.png` | Recorte da v01-convencional completa, com o 9202 |
| 128 px | `icones/icone-128.png` | Recorte da v01-convencional completa, com 8 px de margem transparente |

**Regra:** até 32 px, sem número nem detalhe miúdo; o 9202 vira ruído e foi tirado. A partir de 48 px, a arte completa. Testado em `#f1f3f4` e `#202124`.

## Mascote: qual pose em qual tela

Todas as poses têm fundo transparente, 1254 px, a mesma frente da v01-convencional e as mesmas cores.

| Pose | Arquivo | Tela |
|---|---|---|
| Esperando | `mascote/esperando.png` | Primeiro uso, sem ponto configurado, lista vazia, configuração |
| Chegando | `mascote/chegando.png` | O próximo ônibus está perto ("já vem"); passo 3 da landing |
| Correndo | `mascote/correndo.png` | Hora de sair para o ponto; notificação "sai agora" |
| Dormindo | `mascote/dormindo.png` | Fora do horário de operação da linha, madrugada |
| Confuso | `mascote/confuso.png` | Erro, sem sinal, linha sem previsão |

- Uma pose por tela. Na tela de trabalho (lista de linhas com minutos), o mascote não entra: o número é o protagonista.
- O letreiro mostra 9202 nas poses. Na interface, nunca use o letreiro do mascote para mostrar a linha real do usuário: isso fica no texto.
- O "zzz" do dormindo é azul-escuro e some em fundo escuro. Em tema escuro, use outra pose ou um cartão creme por trás.

## O que não fazer

- Trocar as cores do mascote, redesenhar o rosto ou pôr boca na frente padrão.
- Usar o **5201** ou outra linha do MOVE no letreiro da convencional (o 5201 é de MOVE).
- Usar âmbar como cor de texto sobre creme, ou texto branco sobre âmbar.
- Aplicar gradiente, sombra, brilho, 3D ou textura no mascote, no logo ou nos ícones.
- Usar o ícone de 48/128 px reduzido no lugar dos de 16/32 px.
- Copiar o tucano.sh: ele é só a referência de estilo (formas chapadas, creme, pílulas).
- Usar marcas da PBH, da Sumob ou do MOVE, ou sugerir que o produto é oficial.
