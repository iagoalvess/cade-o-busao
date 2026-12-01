# Referências de BH: imagens e cores

Levantamento de 01/12/2026 para a paleta do app. As imagens vêm de **fontes oficiais da Prefeitura de BH** (páginas dos manuais da Sumob renderizadas a partir dos PDFs públicos e fotos do portal da PBH) e, desde a rodada 3, de **fotos dos monumentos no Wikimedia Commons**, com licença CC indicada. Servem só de referência interna: não são publicadas na extensão nem na landing, e o `.gitignore` deixa as imagens desta pasta fora do git.

**Hex:** os valores marcados como "amostrado" foram medidos em pixels da imagem (PDF renderizado ou foto), então são aproximados. Foto sofre efeito de luz e câmera. Os valores Pantone e CMYK vêm do próprio manual.

## Imagens

| Arquivo | O que mostra | Fonte |
|---|---|---|
| `sumob-convencional-p05-padrao-cromatico.png` | Padrão cromático da frota convencional | [Manual de Identidade Visual, Sistema Convencional, Layout Externo, mai/2026, p. 5](https://prefeitura.pbh.gov.br/sites/default/files/estrutura-de-governo/sumob/2026/manual-de-veiculos_layout-externo_conv_0526.pdf) |
| `sumob-convencional-p07-lateral.png` | Ônibus convencional, lateral: azul-escuro em cima, cinza-claro embaixo, divisão diagonal | mesmo manual, p. 7 |
| `sumob-convencional-p09-frente.png` | Ônibus convencional, frente e traseira | mesmo manual, p. 9 |
| `sumob-convencional-p20-marcas-pbh-sumob.png` | Marcas Sumob e "Belo Horizonte Prefeitura" com o brasão | mesmo manual, p. 20 |
| `sumob-move-p06-padrao-cromatico.png` | Padrão cromático do MOVE | [Manual de Veículos MOVE, Layout Externo, mai/2026, p. 6](https://prefeitura.pbh.gov.br/sites/default/files/estrutura-de-governo/sumob/2026/manual-de-veiculos_layout-externo_move_maio26.pdf) |
| `sumob-move-p10-padron.png` | Ônibus MOVE: verde-cítrico, cinza, prata, letreiro "5201" | mesmo manual, p. 10 |
| `sumob-move-p14-linha-do-horizonte.png` | "Linha do Horizonte": silhueta do Edifício Niemeyer, da Igreja São Francisco de Assis, do Obelisco da Praça 7 e do Viaduto Santa Tereza | mesmo manual, p. 14 |
| `pbh-abrigo-amigo-painel.png` | Abrigo Amigo: painel vermelho e ícones azuis de acessibilidade | [PBH, Sumob, Pontos de ônibus](https://prefeitura.pbh.gov.br/sumob/onibus/pontos-de-onibus) ([arquivo](https://prefeitura.pbh.gov.br/sites/default/files/estrutura-de-governo/sumob/2026/abrigo-amigo-01.png)) |
| `pbh-proxima-parada-painel.jpg` | Painel "Próxima Parada" com minutos até o ônibus; fundo azul, pontinho verde e faixa amarela, vermelha e verde da PBH | mesma página ([arquivo](https://prefeitura.pbh.gov.br/sites/default/files/estrutura-de-governo/sumob/2026/b3236e9f-faae-40f3-a3ff-5c9893820978-2.jpg)) |

## Símbolos de BH: formato conferido (rodada 3)

| Arquivo | Símbolo | Formato usado na silhueta | Fonte e licença |
|---|---|---|---|
| `foto-serra-do-curral.jpg` | Serra do Curral | crista longa, quase horizontal, com ondulações largas e encostas íngremes; não é um pico isolado | [Commons: Serra_do_curral.jpg](https://commons.wikimedia.org/wiki/File:Serra_do_curral.jpg), CC BY-SA 2.5 |
| `foto-pirulito-praca-sete.jpg` | Pirulito da Praça Sete | obelisco que afina para cima, com ponta piramidal, sobre pedestal quadrado com cornija saliente | [Commons: Pirulito_da_Praça_Sete.jpg](https://commons.wikimedia.org/wiki/File:Pirulito_da_Pra%C3%A7a_Sete.jpg), CC BY-SA 4.0 |
| `foto-igreja-pampulha.jpg` | Igreja São Francisco de Assis (Pampulha) | uma abóbada parabólica grande, uma sequência de abóbadas menores e a torre em trapézio invertido | [Commons: Igreja_São_Francisco_de_Assis-_Pampulha-_BH-MG.jpg](https://commons.wikimedia.org/wiki/File:Igreja_S%C3%A3o_Francisco_de_Assis-_Pampulha-_BH-MG.jpg), CC BY-SA 4.0 |
| `foto-mineirao.jpg` | Mineirão | volume baixo, com pilares grossos e inclinados que passam acima da cobertura | [Commons: Estádio_Governador_Magalhães_Pinto_à_noite.jpg](https://commons.wikimedia.org/wiki/File:Est%C3%A1dio_Governador_Magalh%C3%A3es_Pinto_%C3%A0_noite.jpg), CC BY-SA 4.0 |
| `sumob-move-p14-linha-do-horizonte.png` | Viaduto Santa Tereza, Igreja da Pampulha e Obelisco | silhuetas oficiais já simplificadas: o viaduto aparece como dois arcos parabólicos sobre o tabuleiro | manual MOVE, p. 14 (Sumob) |

A foto do Viaduto Santa Tereza achada no Commons só mostrava um poste do viaduto e foi descartada. Para o viaduto vale a silhueta do manual MOVE.

## Cores dos ônibus

### Padrão atual (2025–2026): três padrões visuais
A PBH escreve: "MOVE (nas cores verde, cinza e prata), convencional (azul e cinza) e suplementar (laranja)" ([notícia de 14/07/2025](https://prefeitura.pbh.gov.br/noticias/entenda-como-e-feita-numeracao-das-linhas-de-onibus-que-circulam-em-bh)).

| Sistema | Cor | Especificação oficial | Hex aproximado | Fonte |
|---|---|---|---|---|
| Convencional | Azul escuro | Pantone 296C, "MCoat Azul Novo BHTRANS" | #131B21 (amostrado do PDF); #051C2C é o valor publicado para o Pantone 296C | manual convencional, p. 5 |
| Convencional | Cinza claro | Pantone 422C, "MCoat Cinza Novo BHTRANS" | #A7A59D (amostrado); #9EA2A2 (Pantone) | manual convencional, p. 5 |
| Convencional | Vermelho (adesivos) | C0 M100 Y100 K0 | #ED1C24 (amostrado) | manual convencional, p. 5 |
| Convencional | Azul SIA (acessibilidade) | Pantone 2925C | #3B90D5 (amostrado); #009CDE (Pantone) | manual convencional, p. 5 |
| Convencional | Verde Sumob 1 / Azul Sumob / Cinza Sumob (marca) | C60 Y100 / C100 / K80 | #66C430 / #00ADEF / #4F4C4D (amostrados) | manual convencional, p. 5 |
| MOVE | Verde claro ("verde cítrico") | Pantone 382C, C30 Y90 | #B2DC2E (amostrado); #C4D600 (Pantone) | manual MOVE, p. 6 |
| MOVE | Verde escuro | Pantone 357C, C100 M20 Y100 K50 | #054F26 (amostrado); #215732 (Pantone) | manual MOVE, p. 6 |
| MOVE | Cinza claro | Pantone 422C, K45 | #9C9A9B (amostrado) | manual MOVE, p. 6 |
| MOVE | Cinza escuro | Pantone 425C, K80 | #4F4C4D (amostrado) | manual MOVE, p. 6 |
| MOVE | Prata | Prata 2001, K20 | #C9CBCC (estimado de K20; **não confirmado**) | manual MOVE, p. 6 |
| MOVE | Amarelo (placas) | Pantone 109C | #FFD100 (Pantone) | manual MOVE, seção das placas móveis ("cor AMARELA deve-se utilizar o Pantone 109C") |
| Suplementar | Laranja | **Tom não especificado** (o manual externo do suplementar não foi encontrado; o interno só traz Pantone 293C e 485C) | **não confirmado** | notícia PBH de 14/07/2025 |
| Letreiro (LED) | Âmbar | O desenho do manual mostra o letreiro em amarelo-âmbar; não há especificação de cor | #FFB020 (**estimado, não confirmado**) | manual MOVE, p. 10 |

### Padrão por tipo de linha (antigo; PBH, 2017)
Fonte: [BH em Pauta: conheça o sistema de números e cores dos ônibus, 19/07/2017](https://prefeitura.pbh.gov.br/noticias/bh-em-pauta-conheca-o-sistema-de-numeros-e-cores-dos-onibus). A notícia dá só o nome da cor, sem código, então **todos os hex desta tabela são escolhas nossas, não confirmadas**.

| Cor | Tipos de linha | Hex usado (não confirmado) |
|---|---|---|
| Amarela | alimentadoras e circulares | #F6B800 (v01) |
| Verde | troncais e semiexpressas | #2E9E4F |
| Laranja | interbairros | #F07A1A |
| Azul | diametrais e radiais | #1F5FBF |
| Cinza | executiva (desde 2012) | #7A7F85 |

**Divergência:** a notícia de 2017 associa cor a *tipo de linha*, e a de 2025 associa cor a *sistema*: convencional azul e cinza, MOVE verde, suplementar laranja. O manual de mai/2026 confirma que o convencional hoje tem uma pintura única, azul-escuro e cinza, para todos os tipos de linha. O padrão por tipo de linha é o antigo e ainda pode aparecer na memória das pessoas e em veículos mais velhos. Não confirmei até quando ele valeu. Também não achei nada sobre "perimetral" ter cor própria.

## Cores da Prefeitura e dos pontos

| Origem | Cor | Hex aproximado | Como foi obtido |
|---|---|---|---|
| Brasão de BH | azul / amarelo / verde / vermelho | #244CA6 / #F9E803 / #24A05F / #ED1C24 | amostrado do brasão no manual convencional, p. 20 |
| Marca "Belo Horizonte Prefeitura" | texto preto | #000000 | manual convencional, p. 20 ("Cor: Preto") |
| Painel Próxima Parada | fundo azul | #0261BB | amostrado da foto oficial |
| Painel Próxima Parada | pontinho e anel de "chegando" | #13E1B4 | amostrado da foto (tela, valor aproximado) |
| Painel Próxima Parada | faixa da PBH: amarelo / vermelho / verde | #C7920E / #B83251 / #08A67E na foto; nas paletas usamos #F2B705 para o amarelo, corrigindo o escurecimento da foto | amostrado da foto; **tons oficiais não confirmados** |
| Abrigo Amigo | painel vermelho / ícones azuis | #CF3520 / #036FCF | amostrado da foto oficial (à noite, com luz vermelha) |

**Manual de marca da PBH:** existe um manual de aplicação da marca citado em `prefeitura.pbh.gov.br/comunicacao/manual-de-marca`, mas o link retornou 404 em 01/12/2026. As cores institucionais oficiais **não foram confirmadas**: as da tabela acima vêm do brasão e dos painéis.

**Placa de ponto de ônibus:** não encontrei especificação oficial da placa comum de ponto (cores e layout). O painel Próxima Parada e o Abrigo Amigo são as únicas sinalizações de ponto com fonte oficial.
