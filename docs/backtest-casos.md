# Backtest do tempo de chegada: casos a validar

**Criado em:** 2026-12-01. Lista viva: todo ponto de atenção levantado sobre o algoritmo entra aqui antes da análise.
**Dados:** coletas do feed a cada 30 s, uma de meio-dia (12:32–14:47) e uma de pico (16:55–19:10), em `<pasta-de-análise>\backtest\` (fora do repo).
**Resultado:** vai para `docs/algoritmo-eta.md`, e cada regra decidida vira teste no Vitest com recorte real em `dados/fixtures/`.
**Rodada 1 (meio-dia) analisada em 01/12/2026:** status na última coluna. A rodada 2 (pico) ainda falta.

Para cada caso, o backtest responde: **com que frequência acontece, o que a regra atual mostra e o que a regra proposta mostra**, com exemplos reais (linha, veículo, horário).

## 1. Chegada e passagem pelo ponto (o mais importante)

| # | Caso | Risco para quem usa | O que medir | Regra candidata | Status (rodada 1, meio-dia) |
|---|---|---|---|---|---|
| 1.1 | Ônibus parado no ponto ou a poucos metros | Fica alternando entre "agora" e sumir | Oscilação do `DT` (desvio, p95) quando o ônibus está a menos de 300 m do ponto e parado | **Zona de chegada:** dentro de ±M m mostra "agora"; M sai do p95 medido | **Decidido** (rodada 1). O `DT` não oscila parado (0% de recuo); o problema é o deslocamento `DT − dist` no ponto: p5 −350 m, p95 +286 m. Zona [dist − 350, dist + 286] ou GPS a < 35 m = "no ponto". [§3](algoritmo-eta.md#3-casos-de-borda) |
| 1.2 | Ônibus que acabou de passar | Continua aparecendo como "agora" ou "1 min" depois de ter ido embora | Quanto tempo depois da passagem real (verdade de campo) a regra atual ainda o mostra | Só conta como "passou" com `DT > dist + M` | **Decidido.** A regra atual dá o ônibus como passado **antes de chegar em 32%** das passagens. Regra **híbrida** (GPS passou a < 35 m e saiu do raio; senão `DT > dist + 286`): nunca antes da chegada pelo GPS, atraso p50 de 19 s. [§3](algoritmo-eta.md#3-casos-de-borda) |
| 1.3 | Ônibus que "volta" depois de passar | Reaparece como chegando (ruído de GPS, `DT` que recua) | Quantos casos de `DT` caindo menos que X m sem ser viagem nova | **Memória por veículo:** passou na viagem, não volta; só uma queda grande do `DT` (viagem nova) libera | **Decidido.** Quedas < 300 m: 6 em 440 mil pares; 1.036 de 1.047 quedas ≥ 300 m vão a `DT` < 500 m. Memória por veículo; viagem nova = queda > 300 m ou troca de NL/SV. [§3](algoritmo-eta.md#3-casos-de-borda) |
| 1.4 | Passagem entre duas leituras (30 s) | Pula de "1 min" direto para sumir, sem "agora" | Quantas passagens não têm nenhuma leitura dentro da zona | Mostrar "agora" quando a previsão < 60 s, mesmo sem leitura na zona | **Decidido.** Há leitura na zona em 96,3% das passagens. "Agora" = zona **ou** previsão < 60 s. [§3](algoritmo-eta.md#3-casos-de-borda) |
| 1.5 | Aviso "hora de sair" disparado para um ônibus que já passou | Pessoa sai e perde o ônibus | Avisos que a regra atual dispararia depois da passagem real | Aviso só para ônibus antes do ponto pela margem M | **Decidido.** Hoje o ônibus continua listado mais de 1 min depois de sair em 9,3% das passagens e pode disparar o aviso. Aviso só com `DT < dist − 350`, não passado e `segundos × 0,85`: 96% dos avisos dão tempo de ir a pé (hoje 82%). [§3](algoritmo-eta.md#3-casos-de-borda) |

## 2. Fim de linha e viagem nova

| # | Caso | Risco | O que medir | Regra candidata | Status (rodada 1, meio-dia) |
|---|---|---|---|---|---|
| 2.1 | Ônibus parado no terminal com `DT` ≈ 0 | Aparece "chegando em 25 min" contando de uma saída que ainda não aconteceu | Tempo parado no terminal antes de sair (distribuição por linha) | Com `DT` < X e velocidade 0, usar o horário de saída da tabela, ou omitir até começar a andar | **Decidido.** Parado no início: p50 1 min, p90 4 min. As previsões erram para cedo (viés −2,5 a −3,1 min, o lado seguro). Marca "no terminal"; não entra no badge se houver outro ônibus. [§3](algoritmo-eta.md#3-casos-de-borda) |
| 2.2 | `DT` que não zera no fim da viagem (2,8% na Fase 0) | Ônibus no terminal parece ter passado, ou some | Duração do `DT` "preso" até zerar | Detectar pelo GPS perto do fim do trajeto e tratar como fim de viagem | **Decidido.** É a espera no ponto final: `DT` preso p50 14 min, p90 36 min. Ônibus "fim de linha" (`DT ≥ comprimento − 300`) fica fora da lista e não conta como "sumiu". [§3](algoritmo-eta.md#3-casos-de-borda) |
| 2.3 | Troca de sentido (`SV` 1 ↔ 2) | Ônibus do sentido errado aparece no ponto | Quantos veículos mudam de `SV` no meio e quanto tempo `SV` fica 0/vazio | Só `SV` 1/2 (Decisão 3); `SV` 0 ou vazio não conta | **Decidido.** 69 de 938 trocas 1 ↔ 2 (7%) sem zerar o `DT`: ignorar o veículo até `DT` < 500. SV 0/vazio entre viagens: p50 11 min (já fica de fora). [§3](algoritmo-eta.md#3-casos-de-borda) |
| 2.4 | Ônibus que some do feed perto do ponto | "Acompanhar" segue um ônibus fantasma | Quantos somem a < 3 min e reaparecem | Regra atual: sumiu a < 3 min = passou; validar | **Decidido: a regra atual falha.** 22,9% das chegadas têm o ônibus sumindo antes de chegar, sobretudo porque **6,3% das respostas do feed vêm incompletas (200 OK)**. Descartar a resposta parcial e usar só a regra do 1.2 para "passou": cai para 2,3%. [§3](algoritmo-eta.md#3-casos-de-borda) |

> **Achado da rodada 1 (entra no 2.4):** o feed devolve às vezes uma resposta **incompleta**, com 200 OK e o CSV terminando numa linha inteira, mas com só 125 a 2.229 ônibus. Foram 17 de 269 coletas (6,3%). Para quem usa, os ônibus somem nesse ciclo.

## 3. Trajetos especiais

| # | Caso | Risco | O que medir | Regra candidata | Status (rodada 1, meio-dia) |
|---|---|---|---|---|---|
| 3.1 | Linha circular que passa duas vezes no mesmo ponto (ex.: 9202) | Hoje vale só a 1ª passagem; a 2ª é ignorada | Pontos repetidos por padrão e tempo entre as passagens | Usar a **próxima** ocorrência do ponto depois do `DT` atual | **Decidido.** 133 padrões repetem ponto no meio; 1,4% das passagens são na 2ª ocorrência. Usar o primeiro índice não passado; ignorar o último quando ele é igual ao primeiro. [§3](algoritmo-eta.md#3-casos-de-borda) |
| 3.2 | Trajetos com shape ruim no GTFS (`838-01:0`, `4107-01:1`) | Distâncias erradas e tempo errado | Erro do tempo nesses padrões em comparação com o resto | Fator por padrão ou excluir o padrão | **Medido; decisão final no pico.** Só 838-02:0 fica abaixo de 50% (GPS no ponto em 9% dos cruzamentos); 838-01:0 sem ônibus ao meio-dia; 4107-01:1 em 82%. Fator por padrão e marca "não confiável" abaixo de 50%. [§3](algoritmo-eta.md#3-casos-de-borda) |
| 3.3 | Sublinha ligada à principal pela "reserva" (552 NL) | Ônibus em desvio usa o trajeto normal | Erro dos ônibus da reserva contra os que têm sublinha própria | Limitar a reserva se o erro for alto | **Irrelevante (rodada 1).** Nenhum ônibus usou NL de reserva ao meio-dia. Reavaliar no pico. [§3](algoritmo-eta.md#3-casos-de-borda) |
| 3.4 | Linhas agrupadas (várias sublinhas no mesmo item) | Tempo de uma sublinha que não passa no ponto | Conferir que só entram padrões que passam no ponto | Já filtrado; validar com dados reais | **Validado.** Cada ônibus usa o próprio padrão; o GPS passa nos pontos em 92,7% dos cruzamentos. [§3](algoritmo-eta.md#3-casos-de-borda) |

## 4. Precisão do tempo (o algoritmo em si)

| # | Caso | O que medir | Status (rodada 1, meio-dia) |
|---|---|---|---|
| 4.1 | Algoritmos A–E (ver tarefa do backtest) | MAE, p50, p90, viés, % dentro de ±1 e ±2 min, por horizonte (1–5, 5–10, 10–20, 20–40) e por linha | **Decidido: D30** (ônibus da frente nos últimos 30 min, trecho a trecho, com o perfil como reserva). Em 5–15 min, MAE 1,47 min contra 3,41 do A e 2,85 da regra atual. [§2](algoritmo-eta.md#2-resultado-o-algoritmo) |
| 4.2 | **Erro para mais tarde** (prevê depois do real: a pessoa perde o ônibus) | % de previsões > 1 min atrasadas; definir uma margem de segurança para o aviso | **Decidido.** O D30 prevê mais de 1 min tarde em 28% (A: 54%; atual: 42%). O aviso usa `segundos × 0,85` (p80 do erro relativo). [§2](algoritmo-eta.md#2-resultado-o-algoritmo) |
| 4.3 | Arranque a frio (popup recém-aberto, sem histórico) | Erro nas 2 primeiras leituras contra o regime | **Medido.** Sem histórico, o D30 é o perfil (1,80 min); 1,63 com 10 min de acompanhamento; 1,47 no regime. A regra atual vai a 4,36 com 2 min. [§2](algoritmo-eta.md#2-resultado-o-algoritmo) |
| 4.4 | Meio-dia contra pico | Mesmo algoritmo nas duas coletas; parâmetros por faixa se precisar | **Pendente:** coleta de pico (rodada 2). [§3](algoritmo-eta.md#3-casos-de-borda) |
| 4.5 | Calibração global (0,976) contra fator por padrão | Erro da passagem física; gravar os fatores em `dados/calibracao.json` | **Decidido: fator por padrão.** Passagem física com erro de 12 s, contra 19 s do global (p90 75 contra 110 s); 420 fatores em `dados/calibracao.json`. [§3](algoritmo-eta.md#3-casos-de-borda) |
| 4.6 | Leituras com `HR` velho ou no futuro (relógio errado) | Quantas e o efeito; limite de 3 min já aplicado | **Irrelevante.** 0,56% das linhas com HR > 3 min e 0,044% no futuro; os limites atuais bastam. [§3](algoritmo-eta.md#3-casos-de-borda) |

## Critério de pronto
- Cada caso acima com número medido e decisão (regra adotada, ou "não acontece / irrelevante").
- As regras adotadas implementadas em `extensao/utils/eta.ts` / `regras.ts`, com um teste por caso usando recorte real.
- `docs/algoritmo-eta.md` com o algoritmo final, parâmetros e limitações.
