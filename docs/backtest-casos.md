# Backtest do tempo de chegada: casos a validar

**Criado em:** 2026-12-01. Lista viva: todo ponto de atenção levantado sobre o algoritmo entra aqui antes da análise.
**Dados:** coletas do feed a cada 30 s, uma de meio-dia (12:32–14:47) e uma de pico (16:55–19:10), em `<pasta-de-análise>\backtest\` (fora do repo).
**Resultado:** vai para `docs/algoritmo-eta.md`, e cada regra decidida vira teste no Vitest com recorte real em `dados/fixtures/`.

Para cada caso, o backtest responde: **com que frequência acontece, o que a regra atual mostra e o que a regra proposta mostra**, com exemplos reais (linha, veículo, horário).

## 1. Chegada e passagem pelo ponto (o mais importante)

| # | Caso | Risco para quem usa | O que medir | Regra candidata |
|---|---|---|---|---|
| 1.1 | Ônibus parado no ponto ou a poucos metros | Fica alternando entre "agora" e sumir | Oscilação do `DT` (desvio, p95) quando o ônibus está a menos de 300 m do ponto e parado | **Zona de chegada:** dentro de ±M m mostra "agora"; M sai do p95 medido |
| 1.2 | Ônibus que acabou de passar | Continua aparecendo como "agora" ou "1 min" depois de ter ido embora | Quanto tempo depois da passagem real (verdade de campo) a regra atual ainda o mostra | Só conta como "passou" com `DT > dist + M` |
| 1.3 | Ônibus que "volta" depois de passar | Reaparece como chegando (ruído de GPS, `DT` que recua) | Quantos casos de `DT` caindo menos que X m sem ser viagem nova | **Memória por veículo:** passou na viagem, não volta; só uma queda grande do `DT` (viagem nova) libera |
| 1.4 | Passagem entre duas leituras (30 s) | Pula de "1 min" direto para sumir, sem "agora" | Quantas passagens não têm nenhuma leitura dentro da zona | Mostrar "agora" quando a previsão < 60 s, mesmo sem leitura na zona |
| 1.5 | Aviso "hora de sair" disparado para um ônibus que já passou | Pessoa sai e perde o ônibus | Avisos que a regra atual dispararia depois da passagem real | Aviso só para ônibus antes do ponto pela margem M |

## 2. Fim de linha e viagem nova

| # | Caso | Risco | O que medir | Regra candidata |
|---|---|---|---|---|
| 2.1 | Ônibus parado no terminal com `DT` ≈ 0 | Aparece "chegando em 25 min" contando de uma saída que ainda não aconteceu | Tempo parado no terminal antes de sair (distribuição por linha) | Com `DT` < X e velocidade 0, usar o horário de saída da tabela, ou omitir até começar a andar |
| 2.2 | `DT` que não zera no fim da viagem (2,8% na Fase 0) | Ônibus no terminal parece ter passado, ou some | Duração do `DT` "preso" até zerar | Detectar pelo GPS perto do fim do trajeto e tratar como fim de viagem |
| 2.3 | Troca de sentido (`SV` 1 ↔ 2) | Ônibus do sentido errado aparece no ponto | Quantos veículos mudam de `SV` no meio e quanto tempo `SV` fica 0/vazio | Só `SV` 1/2 (Decisão 3); `SV` 0 ou vazio não conta |
| 2.4 | Ônibus que some do feed perto do ponto | "Acompanhar" segue um ônibus fantasma | Quantos somem a < 3 min e reaparecem | Regra atual: sumiu a < 3 min = passou; validar |

## 3. Trajetos especiais

| # | Caso | Risco | O que medir | Regra candidata |
|---|---|---|---|---|
| 3.1 | Linha circular que passa duas vezes no mesmo ponto (ex.: 9202) | Hoje vale só a 1ª passagem; a 2ª é ignorada | Pontos repetidos por padrão e tempo entre as passagens | Usar a **próxima** ocorrência do ponto depois do `DT` atual |
| 3.2 | Trajetos com shape ruim no GTFS (`838-01:0`, `4107-01:1`) | Distâncias erradas e tempo errado | Erro do tempo nesses padrões em comparação com o resto | Fator por padrão ou excluir o padrão |
| 3.3 | Sublinha ligada à principal pela "reserva" (552 NL) | Ônibus em desvio usa o trajeto normal | Erro dos ônibus da reserva contra os que têm sublinha própria | Limitar a reserva se o erro for alto |
| 3.4 | Linhas agrupadas (várias sublinhas no mesmo item) | Tempo de uma sublinha que não passa no ponto | Conferir que só entram padrões que passam no ponto | Já filtrado; validar com dados reais |

## 4. Precisão do tempo (o algoritmo em si)

| # | Caso | O que medir |
|---|---|---|
| 4.1 | Algoritmos A–E (ver tarefa do backtest) | MAE, p50, p90, viés, % dentro de ±1 e ±2 min, por horizonte (1–5, 5–10, 10–20, 20–40) e por linha |
| 4.2 | **Erro para mais tarde** (prevê depois do real: a pessoa perde o ônibus) | % de previsões > 1 min atrasadas; definir uma margem de segurança para o aviso |
| 4.3 | Arranque a frio (popup recém-aberto, sem histórico) | Erro nas 2 primeiras leituras contra o regime |
| 4.4 | Meio-dia contra pico | Mesmo algoritmo nas duas coletas; parâmetros por faixa se precisar |
| 4.5 | Calibração global (0,976) contra fator por padrão | Erro da passagem física; gravar os fatores em `dados/calibracao.json` |
| 4.6 | Leituras com `HR` velho ou no futuro (relógio errado) | Quantas e o efeito; limite de 3 min já aplicado |

## Critério de pronto
- Cada caso acima com número medido e decisão (regra adotada, ou "não acontece / irrelevante").
- As regras adotadas implementadas em `extensao/utils/eta.ts` / `regras.ts`, com um teste por caso usando recorte real.
- `docs/algoritmo-eta.md` com o algoritmo final, parâmetros e limitações.
