# Algoritmo do tempo de chegada (ETA)

> **Versão final, rodadas 1 e 2.** Duas coletas de 01/12/2026 (terça): meio-dia (12:32–14:47, rodada 1) e pico (16:55–19:10, rodada 2). As seções 2 e 3 trazem os números do meio-dia, com o pico ao lado onde ele muda algo. A comparação completa está em [Rodada 2 (pico)](#rodada-2-pico).

**Resumo**
- **O pico confirma tudo (caso 4.4).** O D30 continua vencendo, com erro um pouco maior (5–15 min: **1,68 min** no pico contra 1,47 ao meio-dia), e nenhum parâmetro precisa variar por faixa horária. `PARAMETROS_ETA` ficou igual; só a calibração por padrão foi refeita com as duas rodadas (497 padrões).
- **Algoritmo vencedor: "D30".** Para cada trecho entre dois pontos seguidos, usa a mediana do tempo que os últimos ônibus da mesma linha, sentido e sublinha levaram nos últimos 30 min. Trecho sem dado recente usa o tempo programado do perfil do GTFS.
  - No horizonte de 5–15 min (o que importa para "hora de sair"), o erro médio é **1,47 min**, contra **3,41 min** do A (15 km/h fixos) e **2,85 min** da regra atual da extensão. O viés é praticamente zero (+0,10 min).
  - Sem histórico, ele vira o perfil do GTFS (1,80 min). Não precisa de cadeia de fallback.
- **Calibração por padrão:** vence a global. A passagem física pelo ponto erra 12 s na mediana, contra 19 s do fator global. Os fatores foram gravados em `dados/calibracao.json` (420 padrões; o resto fica com 0,976).
- **"Passou pelo ponto" com certeza:** regra **híbrida**, pelo GPS e pelo `DT`. A regra atual (`DT ≥ dist`) dá o ônibus como passado **antes de ele chegar em 32% das passagens** (12% com mais de 30 s de antecedência). A híbrida nunca faz isso quando decide pelo GPS (92,8% dos casos) e confirma a saída 19 s depois (p50) do instante real.
- **O feed às vezes vem pela metade:** 6,3% das respostas chegam com 200 OK, mas com só parte dos ônibus. A regra "sumiu a menos de 3 min = passou" erra por isso. Respostas parciais devem ser descartadas.

---

## 1. Método

### Dados
- **Feed:** 269 coletas, uma a cada 30 s, das 12:32 às 14:47 (as leituras têm `HR` desde 12:11). São 652.945 leituras distintas (por `NV` e `HR`) de 2.644 veículos. Pasta: `<pasta-de-análise>\backtest\feed\`.
- **Padrões e distâncias:** os mesmos da extensão, em `extensao/public/dados/bh.json` (GTFS `202611301906`, 1.146 padrões). Os ônibus caem nos padrões pelo filtro de `filtroDoPadrao`: NL e SV, com SV 1 → sentido 0, SV 2 → sentido 1 e circular → 0. O resultado vale para a extensão como ela é.
- **Trecho de viagem:** leituras seguidas do mesmo `NV`, no mesmo padrão. Um trecho novo começa quando o `DT` cai mais de 300 m ou quando há 10 min sem leitura. Ao todo, 4.186 trechos.
- **Rodada 2 (pico):** 269 coletas, das 16:55 às 19:10 (leituras com `HR` desde 16:10), 2.645 veículos, 5.503 trechos e 160.987 passagens físicas. Pasta: `<pasta-de-análise>\backtest\feed_pico\`. Mesmo método, mesmos padrões (GTFS `202611301906`).

### Verdade de campo
A verdade é a **chegada física** do ônibus ao ponto: o 1º instante em que a trajetória do GPS, interpolada em linha reta entre duas leituras com até 180 s de intervalo, fica a menos de **35 m** das coordenadas do ponto. A **saída física** é o último instante a menos de 35 m. Isso dá 130.103 passagens físicas.

O instante em que o `DT` cruza a distância do ponto também foi calculado, mas serve só para comparar regras. A verdade pelo GPS não depende da calibração, e é isso que permite comparar o fator global com o fator por padrão (caso 4.5).

### Algoritmos comparados (10 linhas, cerca de 4.400 chegadas)
Em cada leitura, cada ônibus é previsto para cada ponto à frente (os de índice par) com chegada real entre 1 e 40 min. Erro = **previsto − real**. **Erro positivo = previu mais tarde = a pessoa perde o ônibus.**

| Sigla | Algoritmo |
|---|---|
| A | 15 km/h fixos |
| B 2/5/10 | Velocidade do próprio ônibus (ΔDT/Δt) na janela de 2, 5 ou 10 min, limitada a 1,5–16,7 m/s |
| C | Perfil do GTFS (`perfis` do bh.json, faixa horária atual): t(ponto) − t(posição) |
| ATUAL | O de `eta.ts` hoje: C × razão de atraso do próprio ônibus (leitura de 45 s a 10 min atrás, limitada a 0,5–3) |
| D15 / D30 | Soma, trecho a trecho, da mediana dos últimos 3 tempos observados (por qualquer ônibus do padrão) nos últimos 15 ou 30 min. Sem dado no trecho, usa o perfil |
| E3 | C × razão da linha (observado ÷ programado nos trechos dos últimos 30 min, mediana, mínimo 3) |
| E4 | Média de B5 e C |
| E5 | Cadeia: D30 se ≥ 80% do caminho tem dado recente → E3 → ATUAL |
| E7 | C × média da razão própria e da razão da linha |

### Linhas escolhidas

| Sublinha | Tipo | Por quê |
|---|---|---|
| 5201-03 | Diametral | Dona Clara/Buritis, 33 ônibus, cruza o Centro |
| 9211-01 | Diametral pela Afonso Pena | O shape passa a 94 m da Praça Sete, com trânsito pesado |
| 1502-01 | Diametral pelo Centro | 25 ônibus, os dois sentidos |
| SC01A-01 | Circular | Contorno, sentido único, 13,7 km |
| 6350-01 | Perimetral | Vilarinho/Barreiro pelo Anel, a 4,7 km do Centro |
| 50-01 | Troncal MOVE | Pampulha/Centro pela Antônio Carlos |
| 62-01 | Troncal MOVE longa, circular | 39 km, sentido único |
| 3050-01 | Longa de bairro | 41,9 km |
| 4107-01 | Poucos ônibus | 4 no feed; um dos padrões "suspeitos" do caso 3.2 |
| 617-01 | Alimentadora de bairro | Longe do Centro (8,8 km) |

Os casos de borda (§3) usam **todos** os padrões, não só estas 10 linhas.

### Scripts
Os scripts ficam fora do repositório, em `<pasta-de-análise>\scripts\`. Rodar com `py -3 -I -X utf8`.

| Script | O que faz |
|---|---|
| `coleta.sh <pasta> <minutos> 30` | Coleta: um request a cada 30 s |
| `bt_carrega.py <feed> <cache.pkl>` | Lê as coletas e o bh.json; monta os trechos e as passagens físicas |
| `bt_casos.py <cache.pkl> <saída>` | Calibração e casos 1.1–1.3, 2.1–2.3, 3.1–3.4, 4.6; gera `calibracao.json` e `parametros.json` |
| `bt_algos.py <cache.pkl> <saída>` | Algoritmos, horizontes, linhas, arranque a frio, aviso (1.4, 1.5, 2.1, 4.1–4.3) |
| `bt_regras.py <cache.pkl> <saída> [filtra]` | Caso 2.4 (ônibus que some), com e sem as respostas parciais |
| `bt_extra.py` | Complementos do 1.4 e do 3.2 |
| `bt_fixtures.py` | Gera os recortes de `dados/fixtures/` |
| `bt_calib.py <cache meio-dia> <cache pico> <calibracao.json> <saída>` | Rodada 2: fator por padrão juntando as duas rodadas, avaliação no pico e zona de chegada por rodada |
| `bt_reserva.py <cache.pkl> <calibracao.json> <saída.md>` | Rodada 2: caso 3.3 (NL de reserva) |
| `bt_sumico.py <cache.pkl>` | Rodada 2: quanto tempo o ônibus fica fora de respostas completas antes de chegar ("sem sinal") |
| `bt_fixture_semsinal.py <cache.pkl> <saída.json>` | Rodada 2: recorte `some-antes-de-chegar.json` |
| `roda_r2.sh` | Rodada 2 inteira: espera o `FIM` da coleta e roda tudo acima |

As saídas da rodada 1 estão em `<pasta-de-análise>\backtest\r1\`: `casos.md`, `algoritmos.md`, `regras.md`, `regras_filtra.md` e `extra.md`. As da rodada 2, em `backtest\r2\` (as mesmas, mais `calibracao.md`, `reserva.md` e `algoritmos.json`). O meio-dia foi rodado de novo com as variantes novas do D (janela de 45 min, 2 e 5 amostras) em `backtest\r1b\`.

Desde que o `bh.json` passou a sair com o fator de cada padrão em `dist`, `bt_carrega.py` desfaz esse fator ao ler (volta à base 0,976), e os scripts estimam o fator por padrão eles mesmos, como na rodada 1. `bt_algos.py` aceita `BT_FATORES=<calibracao.json>` para avaliar também com os fatores gravados (config "atual", fora da amostra no pico).

---

## 2. Resultado: o algoritmo

### Erro por horizonte (fator por padrão, ônibus em viagem)

MAE em minutos. "Tarde" = % das previsões mais de 1 min depois da chegada real.

| Horizonte | A 15 km/h | ATUAL | C perfil | E3 | **D30** | D30: p90 do erro | D30: viés | D30: ±2 min | D30: tarde |
|---|---|---|---|---|---|---|---|---|---|
| 1–5 min | 1,35 | 1,13 | 0,74 | 0,73 | **0,76** | 1,62 | +0,20 | 94% | 16% |
| 5–10 min | 2,71 | 2,26 | 1,43 | 1,28 | **1,25** | 2,65 | +0,13 | 81% | 26% |
| 10–20 min | 4,86 | 4,18 | 2,52 | 2,19 | **1,94** | 4,15 | +0,07 | 61% | 32% |
| 20–40 min | 7,97 | 8,74 | 4,49 | 3,66 | **3,18** | 7,00 | −0,02 | 42% | 37% |
| **5–15 min (produto)** | **3,41** | **2,85** | 1,78 | 1,57 | **1,47** | 3,18 | +0,10 | 74% | 28% |

Com o fator global, o D30 dá 1,52 min em 5–15 min. A tabela completa, com B, E4, E5 e E7, está em `r1\algoritmos.md`.

**Leituras da tabela**
- **A velocidade do próprio ônibus (B) piora tudo.** Ônibus urbano para e anda, e a janela curta dá um p90 enorme: B2 erra 12,4 min no p90 em 5–15 min. Isso também afunda a regra ATUAL (perfil × razão própria), que fica pior que o **perfil sozinho** (2,85 contra 1,78). Recém-aberta, com a razão calculada sobre 1–2 min, a ATUAL chega a **4,36 min** de erro (tabela de arranque a frio).
- **O perfil (C) é bom, mas otimista:** prevê cedo, com viés −0,84 min em 5–15 min e −3,0 min em 20–40 min. O trânsito real do meio-dia é mais lento que a tabela.
- **Os ônibus da frente (D) corrigem esse viés** com a mesma informação que a extensão já baixa, porque o feed traz todos os ônibus da linha. A janela de 30 min ganha da de 15 min em todos os horizontes.
- **E5 (cadeia) e E3 não superam o D30.** O D30 já cai sozinho no perfil, trecho a trecho, quando falta dado. Uma cadeia mais complexa não paga o custo.

### Por linha (MAE em min, 5–15 min, fator por padrão)

| Sublinha | Tipo | Chegadas | A | ATUAL | C | **D30** |
|---|---|---|---|---|---|---|
| 5201-03 | diametral | 646 | 2,06 | 3,82 | 2,36 | **1,71** |
| 9211-01 | diametral, Afonso Pena | 369 | 1,76 | 2,68 | 1,65 | **1,85** |
| 1502-01 | diametral, Centro | 879 | 2,00 | 2,36 | 1,28 | **1,39** |
| SC01A-01 | circular | 176 | 1,82 | 2,44 | 2,16 | **1,61** |
| 6350-01 | perimetral | 389 | 6,47 | 4,46 | 2,50 | **1,54** |
| 50-01 | troncal MOVE | 17 | 4,27 | 5,14 | 2,48 | **3,41** |
| 62-01 | troncal MOVE longa | 569 | 4,49 | 2,84 | 1,68 | **1,51** |
| 3050-01 | longa de bairro | 654 | 6,76 | 2,37 | 1,27 | **1,25** |
| 4107-01 | poucos ônibus | 112 | 1,93 | 3,43 | 2,12 | **1,93** |
| 617-01 | alimentadora | 576 | 1,64 | 2,02 | 1,98 | **1,04** |

O D30 ganha da ATUAL nas 10 linhas e do A em 8; empata com o A na 4107-01 e perde na 9211-01 (1,85 contra 1,76).

Nas diametrais pelo Centro (9211-01 e 1502-01), o perfil puro (1,65 e 1,28) e o E3 (1,44 e 1,21) ficam um pouco à frente do D30. Ali há muito semáforo, e o tempo de um trecho varia de um ônibus para o outro. **No pico isso se inverte:** o perfil perde (2,21 e 2,18) e o D30 fica na frente na 1502-01 e empata na 9211-01 (ver [Rodada 2](#rodada-2-pico)).

A 50-01 teve só 17 chegadas na amostra, então o número dela não é confiável.

### Especificação do vencedor (para `eta.ts`)

**Estado guardado** (em `chrome.storage.session`, por padrão):
- `ultimaLeitura[NV] = { instante, dt, lat, lon, nl, sv }`;
- `ultimoCruzamento[NV] = { indice, instante }` (o último ponto cruzado na viagem atual);
- `eventos[padrao][trecho] = [{ fim, duracao }]`, com os 3 mais recentes, descartados depois de 30 min.

**A cada leitura nova de um ônibus do grupo** (mesmo NV, `HR` novo e mais recente):
1. **Viagem nova** se o `NL` ou o `SV` mudou, ou se `dt < ultimaLeitura.dt − 300`. Nesse caso, apaga o `ultimoCruzamento` e a memória de "passou" (caso 1.3).
2. Se `instante − ultimaLeitura.instante ≤ 180 s` e `dt > ultimaLeitura.dt`: para cada ponto `j` com `ultimaLeitura.dt < dist[j] ≤ dt`, calcula o cruzamento por interpolação linear:

   `Tj = t0 + (dist[j] − dt0) / (dt − dt0) × (t − t0)`

   Se o ônibus cruzou `j − 1` na mesma viagem (`ultimoCruzamento.indice === j − 1`), grava o evento `{ fim: Tj, duracao: Tj − Tj−1 }` no trecho `j − 1`. Depois faz `ultimoCruzamento = { j, Tj }`.

**Tempo até o ponto `i`** para um ônibus com `DT = d`, ainda não passado (§3, 1.2), com `dist` já calibrado pelo fator do padrão:
```
p0 = maior índice com dist[p0] ≤ d
tempo = Σ_{e = p0 .. i−1} fração_e × duração_e
  fração_{p0} = (dist[p0+1] − d) / (dist[p0+1] − dist[p0]);  demais = 1
  duração_e   = mediana(eventos[padrao][e] com fim ≥ agora − 30 min)   se houver
              = perfil.t[e+1] − perfil.t[e]   (perfil vigente na hora atual)  senão
              = (dist[e+1] − dist[e]) / (15 km/h)                       sem perfil
segundos = max(0, tempo − (agora − HR)/1000)
```

**Sem histórico (arranque a frio):** os eventos começam vazios, e a conta é exatamente o perfil (C). Não há cadeia de fallback. A tabela abaixo mostra como o erro cai conforme os ônibus da frente passam pelos trechos.

### Arranque a frio (4.3): MAE em min, 5–15 min, conforme há quanto tempo a extensão acompanha

| | 1ª leitura | 2ª leitura | 2 min | 5 min | 10 min | 20 min | regime |
|---|---|---|---|---|---|---|---|
| **D30** | 1,79 | 1,79 | 1,77 | 1,68 | 1,63 | 1,56 | **1,47** |
| ATUAL | 1,80 | 1,80 | **4,36** | 3,19 | 2,84 | 2,84 | 2,85 |
| C perfil | 1,80 | 1,80 | 1,80 | 1,80 | 1,80 | 1,80 | 1,78 |
| E5 cadeia | 1,80 | 1,80 | 2,67 | 1,80 | 1,68 | 1,62 | 1,56 |

O D30 nunca fica pior que o perfil e melhora sozinho. A regra ATUAL piora justamente quando a pessoa acabou de abrir o popup.

**Recomendação para o arranque:** ao ligar o acompanhamento, a extensão já baixa o feed com todos os ônibus da linha. Duas leituras bastam para começar a gerar eventos dos ônibus que estão andando. Não é preciso guardar histórico entre sessões.

### Margem de segurança e assimetria (4.2)

> **Saiu em 01/12/2026:** a extensão não tem mais notificação do Chrome (decisão do usuário), então a margem × 0,85 do aviso também saiu do código e de `PARAMETROS_ETA`. O ícone e o popup continuam com o D30 sem margem. A análise abaixo fica como registro.

O D30 ainda prevê mais de 1 min tarde em 28% das previsões de 5–15 min. O erro relativo (erro ÷ tempo real, 5–20 min) tem p80 = **+0,15** e p90 = +0,25. Daí a margem: **o aviso usa 85% da previsão**.

Simulação do aviso "hora de sair" para uma caminhada de 5 min com folga de 2 min, avisando quando `previsão × fator − margem ≤ 7 min` e acompanhando desde pelo menos 15 min antes (3.150 chegadas):

| Regra | Dá tempo de ir a pé (antecedência ≥ 5 min) | Apertado (1–5 min) | Antecedência p10 / p50 / p90 |
|---|---|---|---|
| ATUAL, sem margem (hoje) | 82% | 18% | 4,3 / 6,6 / 9,6 min |
| D30, sem margem | 88% | 11% | 4,9 / 6,7 / 8,7 min |
| **D30, × 0,85** | **96%** | 3% | 5,9 / 7,9 / 10,3 min |
| D30, − 1 min | 95% | 4% | 5,7 / 7,7 / 9,9 min |
| D30, × 0,8 − 1 min | 99% | 1% | 7,5 / 9,6 / 12,3 min |

**Decisão:**
- O **ícone e o popup** mostram o D30 sem margem, que é a melhor estimativa e tem viés ≈ 0.
- O **aviso** usa `segundos × 0,85`. Ele avisa ~1 min mais cedo na mediana, e quem anda 5 min chega a tempo em 96% dos casos, contra 82% hoje.
- A margem mais agressiva (× 0,8 − 1 min) chega a 99%, mas faz esperar ~4,5 min no ponto na mediana. Fica como opção se o pico mostrar erro maior.

---

## Rodada 2 (pico)

Coleta de 01/12/2026, 16:55–19:10, a cada 30 s (269 respostas). Mesma bateria da rodada 1: os mesmos scripts, as mesmas 10 linhas para os algoritmos e todos os padrões para os casos de borda. Fator por padrão estimado na 1ª metade da coleta e avaliado na 2ª ("padrão"), como na rodada 1.

### D30 meio-dia × pico (caso 4.4)

MAE em minutos, ônibus em viagem, fator por padrão.

| Horizonte | D30 meio-dia | **D30 pico** | p90 pico | Viés pico | ±1 min (md / pico) | ±2 min (md / pico) | Tarde (md / pico) |
|---|---|---|---|---|---|---|---|
| 1–5 min | 0,76 | **0,86** | 1,87 | +0,19 | 74% / 70% | 94% / 92% | 16% / 18% |
| 5–10 min | 1,25 | **1,42** | 3,00 | 0,00 | 52% / 46% | 81% / 76% | 26% / 26% |
| 10–20 min | 1,94 | **2,24** | 4,82 | −0,36 | 36% / 31% | 61% / 56% | 32% / 29% |
| 20–40 min | 3,18 | **3,93** | 8,37 | −1,46 | 23% / 18% | 42% / 34% | 37% / 27% |
| **5–15 min (produto)** | **1,47** | **1,68** | 3,65 | −0,10 | 46% / 40% | 74% / 69% | 28% / 27% |

- O pico erra **0,1 a 0,2 min a mais** até 20 min. O erro relativo é o mesmo: em 5–20 min, o erro ÷ tempo real do D30 tem p80 = +0,14 e p90 = +0,25 no pico, contra +0,15 e +0,25 ao meio-dia.
- O "tarde" não piora (27% contra 28% em 5–15 min). No horizonte longo, o D30 passa a errar **para cedo** (viés −1,5 min em 20–40 min): o trânsito piora ao longo do pico, e os ônibus da frente passaram pelo trecho num momento mais leve. Para quem usa, é o lado seguro.
- Com os fatores gravados da rodada 1 (fora da amostra), o D30 dá **1,69 min** em 5–15 min; com o fator global, 1,75.

### Todos os algoritmos, 5–15 min (MAE em min, meio-dia / pico)

| Algoritmo | 1–5 | 5–10 | 10–20 | 20–40 | **5–15** |
|---|---|---|---|---|---|
| A 15 km/h | 1,35 / 1,17 | 2,71 / 2,30 | 4,86 / 3,91 | 7,97 / 6,49 | 3,41 / **2,84** |
| ATUAL (perfil × razão própria) | 1,13 / 1,35 | 2,26 / 2,69 | 4,18 / 5,13 | 8,74 / 10,67 | 2,85 / **3,42** |
| B 5 min (velocidade própria) | 1,27 / 1,50 | 2,85 / 3,34 | 5,85 / 6,84 | 13,35 / 15,01 | 3,81 / **4,39** |
| C perfil GTFS | 0,74 / 0,86 | 1,43 / 1,99 | 2,52 / 3,96 | 4,49 / 8,20 | 1,78 / **2,61** |
| E3 perfil × razão da linha | 0,73 / 0,88 | 1,28 / 1,63 | 2,19 / 2,88 | 3,66 / 5,30 | 1,57 / **2,03** |
| E5 cadeia | 0,77 / 0,87 | 1,30 / 1,42 | 2,12 / 2,28 | 3,50 / 3,99 | 1,56 / **1,70** |
| D15 | 0,79 / 0,90 | 1,33 / 1,55 | 2,03 / 2,43 | 3,32 / 4,23 | 1,55 / **1,83** |
| **D30** | 0,76 / 0,86 | 1,25 / 1,42 | 1,94 / 2,24 | 3,18 / 3,93 | **1,47 / 1,68** |

**O D30 continua vencendo no pico.** A diferença para os outros cresce: o perfil do GTFS é bem mais otimista no pico (viés −2,2 min em 5–15 min, contra −0,84 ao meio-dia; o erro relativo mediano vai de −0,10 para −0,23), e o E3, que depende dele, perde 0,46 min. O A (15 km/h) melhora no pico só porque o trânsito real fica mais perto dos 15 km/h.

### Janela e número de amostras do D (MAE em min, 5–15 min, meio-dia / pico)

| Variante | 5–15 min | 20–40 min |
|---|---|---|
| D15 (15 min, 3 amostras) | 1,55 / 1,83 | 3,32 / 4,23 |
| **D30 (30 min, 3 amostras)** | **1,47 / 1,68** | 3,18 / 3,93 |
| D45 (45 min, 3 amostras) | 1,46 / 1,65 | 3,13 / 3,88 |
| D30, 2 amostras | 1,47 / 1,67 | 3,20 / 3,87 |
| D30, 5 amostras | 1,47 / 1,68 | 3,17 / 3,88 |

- **Amostras:** 2, 3 ou 5 dão o mesmo erro (diferença ≤ 0,01 min). Fica 3.
- **Janela:** a de 45 min ganha 0,01 min ao meio-dia e 0,03 min (2 s) no pico. Não vale: `janelaMs` também é o prazo da memória dos veículos e dos eventos guardados em `chrome.storage.session`, e a janela maior demora mais a reagir quando o trânsito muda. Fica 30 min.

### Por linha (MAE em min, 5–15 min, fator por padrão)

| Sublinha | Chegadas no pico | A | ATUAL | C | E3 | **D30 pico** | D30 meio-dia |
|---|---|---|---|---|---|---|---|
| 5201-03 | 1.018 | 2,28 | 3,66 | 3,55 | 2,26 | **1,78** | 1,71 |
| 9211-01 | 480 | 1,48 | 2,70 | 2,21 | 1,49 | **1,55** | 1,85 |
| 1502-01 | 661 | 2,01 | 3,16 | 2,18 | 1,65 | **1,59** | 1,39 |
| SC01A-01 | 225 | 2,10 | 2,45 | 2,36 | 1,33 | **1,38** | 1,61 |
| 6350-01 | 612 | 3,98 | 4,90 | 2,73 | 2,70 | **1,87** | 1,54 |
| 62-01 | 464 | 3,35 | 3,37 | 2,18 | 1,90 | **1,84** | 1,51 |
| 3050-01 | 555 | 4,76 | 2,88 | 2,26 | 2,15 | **1,39** | 1,25 |
| 4107-01 | 206 | 2,01 | 2,78 | 2,11 | 2,07 | **1,97** | 1,93 |
| 50-01 | – | – | – | – | – | – | 3,41 |
| 617-01 | – | – | – | – | – | – | 1,04 |

- A 50-01 e a 617-01 não rodaram no pico: os ônibus dessas linhas estavam nas sublinhas 50-02/50-03 e 617-03/617-04.
- As diametrais pelo Centro, o ponto a conferir da rodada 1: no pico, o D30 empata com o A e o E3 na 9211-01 (1,55 contra 1,48 e 1,49) e ganha na 1502-01. O perfil puro, que ganhava ali ao meio-dia, perde no pico (2,21 e 2,18).
- O E3 ganha por pouco na SC01A-01 (1,33 contra 1,38). Nada que justifique uma regra por linha.

### Arranque a frio no pico (MAE em min, 5–15 min)

| | 1ª leitura | 2ª leitura | 2 min | 5 min | 10 min | 20 min | regime |
|---|---|---|---|---|---|---|---|
| **D30** | 2,67 | 2,67 | 2,64 | 2,43 | 2,08 | 1,80 | **1,68** |
| ATUAL | 2,64 | 2,64 | **4,48** | 3,74 | 3,43 | 3,43 | 3,42 |
| C perfil | 2,64 | 2,64 | 2,64 | 2,64 | 2,64 | 2,64 | 2,61 |
| E5 cadeia | 2,64 | 2,64 | 3,36 | 2,30 | 2,05 | 1,80 | 1,70 |

Aqui o pico difere de verdade: **sem histórico, o D30 é o perfil, e o perfil erra 2,6 min no pico** (1,8 ao meio-dia), sempre para cedo. Com 10 min de acompanhamento o D30 já cai para 2,1, e no regime para 1,7. Como a extensão liga o acompanhamento ao abrir o popup e 30 min antes do horário habitual, quem configura o horário habitual já chega no regime. Ver a proposta em 4.4.

### Calibração por padrão (caso 4.5, refeito)

Passagem física no pico, |instante em que o `DT` cruza a `dist` − instante do GPS mais perto do ponto|:

| Fator | Mediana \|Δt\| | p90 \|Δt\| | Viés | Mediana \|DT − dist\| no ponto | p90 |
|---|---|---|---|---|---|
| sem fator (1,000) | 61 s | 213 s | +83 s | 257 m | 750 m |
| global 0,976 | 22 s | 127 s | +11 s | 86 m | 458 m |
| **por padrão, rodada 1 (fora da amostra)** | **15 s** | **88 s** | +7 s | 59 m | 304 m |
| por padrão, juntando as duas rodadas | 13 s | 77 s | +3 s | 51 m | 267 m |

- **Os fatores da rodada 1 valem no pico:** fora da amostra, ganham do global quase tanto quanto ao meio-dia (15 contra 22 s).
- **São estáveis:** nos 403 padrões com fator nas duas rodadas, a diferença pico − meio-dia tem mediana −0,001 e |diferença| p90 = 0,011 (≈ 110 m a 10 km). As maiores diferenças são de padrões com poucas passagens (903-01:0, 321-01:0, 342-04:0).
- O fator global medido fica em 0,974 (meio-dia), 0,973 (pico) e 0,973 (juntos). Ficou **0,976**: a diferença é de 30 m a 10 km, e só vale para os padrões sem fator próprio.
- **`dados/calibracao.json` foi refeito juntando as duas rodadas: 497 padrões** com ≥ 8 passagens com `dist` > 2 km (eram 420). O `bh.json` foi regerado com ele (`npm run gerar -w dados`, GTFS `202611301906`): 1.146 padrões, 9.567 pontos, **2,73 MB**. Ex.: `1502-01:1` sai com `fator` 0,9899 (era 0,9916).

### Parâmetros: meio-dia × pico

| Parâmetro (`PARAMETROS_ETA`) | Valor | Meio-dia | Pico | Decisão |
|---|---|---|---|---|
| `zonaAntesM` / `zonaDepoisM` | 350 / 286 m | p5/p95 de `DT − dist` no ponto, fora da amostra: −350 / +286 | −273 / +275 (fator da 1ª metade); −356 / +260 (fator da rodada 1) | **Mantém.** Cobre o p5 e o p95 nas duas rodadas fora da amostra. Com o fator juntado (dentro da amostra) dá −275 / +277: a zona poderia encolher com o tempo, mas a folga protege os padrões novos |
| `raioGpsM` | 35 m | híbrida decide pelo GPS em 92,8% | 94,1%; atraso p50 20 s, p90 42 s | **Mantém** |
| `quedaViagemNovaM` | 300 m | 6 quedas < 300 m em 441 mil pares | 25 em 590 mil; 1.451 de 1.471 quedas ≥ 300 m vão a `DT` < 500 | **Mantém** |
| `dtRecomecoM` | 500 m | 69 de 938 trocas de SV sem zerar (7%) | 87 de 1.144 (7,6%) | **Mantém** |
| `terminalDtM` / `fimDeLinhaM` | 150 / 300 m | parado no início p50 1, p90 4 min | igual (p50 1, p90 4 min); `DT` preso no fim p50 8, p90 24 min | **Mantém** |
| `fracaoMinimaResposta` | 0,9 | 17 parciais de 269 (6,3%) | 14 de 269 (5,2%), todas com ≤ 82% da mediana; a menor resposta completa tem 99% | **Mantém** |
| `janelaMs` / `amostrasPorTrecho` | 30 min / 3 | — | ver "Janela e número de amostras" | **Mantém** |
| `alvoSemSinalMs` / `alvoSumidoMaxMs` | 60 s / 3 min | sumido > 60 s antes de chegar: 0,071% das chegadas; > 3 min: 0,026% | 0,042%; > 3 min: 0,012% | **Mantém** |

**Decisão 4.4: um parâmetro só para as duas faixas.** Nenhum número muda de forma que valha uma tabela por horário. O que muda no pico é o **perfil do GTFS** (mais otimista), e isso é dado, não parâmetro; o D30 já o corrige sozinho depois de ~10 min de acompanhamento.

---

## 3. Casos de borda

A numeração segue `docs/backtest-casos.md`. Os parâmetros saem da rodada 1 (meio-dia) e todos os padrões entram, salvo onde está dito. Cada caso termina com a linha **Pico (rodada 2)**, com o mesmo número medido de 16:55 às 19:10. **M_antes = 350 m** e **M_depois = 286 m** são o p5 e o p95 de `DT − dist` (com o fator do padrão) no instante em que o GPS está mais perto do ponto. Foram calculados na 2ª metade da coleta, com o fator estimado na 1ª, sobre 72.277 passagens.

### 1.1 Ônibus parado no ponto ou a poucos metros
- **Medido:**
  - Com o ônibus parado (`VL = 0`), o `DT` **nunca recua**: 0,00% de 128.540 pares. Em 88% dos pares ele varia 20 m ou menos, e o p95 da variação entre duas leituras é 106 m. Numa parada inteira, a variação vai até p95 = 259 m.
  - O problema não é a oscilação. É o **deslocamento** entre o `DT` e a `dist` no ponto: com o GPS no ponto, `DT − dist` vai de **−350 m (p5) a +286 m (p95)**. Com o fator global, vai de −551 a +408 m.
  - Exemplo (fixture `parado-no-ponto`): 1502-01:1, NV 31355, parado na Av. Amazonas 478 das 14:13:29 às 14:15:26. O `DT` fica em 11.520 m, mas a `dist` é 11.332 m: 188 m "depois" do ponto.
- **Regra atual:** com `DT ≥ dist`, o ônibus some da lista enquanto ainda está parado no ponto. O caso 1.2 mostra quanto isso acontece.
- **Proposta: zona de chegada.** O ônibus está "no ponto" (badge `já`, popup "no ponto") se:
  - o GPS está a < 35 m do ponto; **ou**
  - `dist − 350 ≤ DT ≤ dist + 286` e ele ainda não foi dado como passado (1.2).
- **Pico (rodada 2):** o `DT` parado também nunca recua (0,00% de 149.533 pares). A zona, fora da amostra, dá −273/+275 m com o fator da 1ª metade do pico e −356/+260 m com o fator da rodada 1. **Mantém 350/286.**

### 1.2 Ônibus que acabou de passar
- **Medido** (124.801 passagens):
  - **Regra atual (`DT ≥ dist`): dá o ônibus como passado antes de ele chegar em 32,0% das passagens.** Na mediana são 20 s antes; em 12,2% das passagens, mais de 30 s antes; em 7,0%, mais de 60 s antes.
  - No outro lado, em 9,3% das passagens o ônibus continua listado mais de 1 min depois de ir embora (p95: 101 s). Exemplo: 33-01:0, NV 31512, saiu às 12:34:46, e a regra atual só o tira às 12:40:55.
  - **Só `DT` com zona (`DT > dist + 286`):** dá como passado antes de chegar em 4,2%, mas atrasa a mediana para 50 s.
  - **Regra híbrida (proposta):** decide pelo GPS em 92,8% dos 134.781 cruzamentos e nunca dá como passado antes da chegada física. Confirma a saída com atraso p50 **19 s** e p90 42 s, menos de uma consulta e meia. Sem GPS no ponto (7,2%), cai no `DT > dist + 286`, com p50 de 50 s depois do cruzamento.
- **Proposta: "passou" pela regra híbrida.**
  - O ônibus é dado como passado se o segmento entre duas leituras seguidas passou a < 35 m do ponto, se a leitura atual já está a > 35 m e se `DT ≥ dist − 350`.
  - Sem esse sinal do GPS, ele é dado como passado quando `DT > dist + 286`.
  - Isso exige as coordenadas dos pontos, que já estão no `bh.json`, e as de `lat`/`lon` da leitura, que já estão em `LeituraOnibus`.
- **Pico (rodada 2):** a regra atual (`DT ≥ dist`) dá o ônibus como passado antes de chegar em 28,8% das passagens. A híbrida decide pelo GPS em 94,1% dos 164.269 cruzamentos, com atraso p50 20 s e p90 42 s. **Mantém.**

### 1.3 Ônibus que "volta" depois de passar
- **Medido:**
  - Em 440.943 pares de leituras seguidas (mesmo NV, NL e SV), o `DT` caiu 1.053 vezes (0,24%).
  - Quedas abaixo de 300 m: só 6 (ruído; ex.: NV 31466, 2874 → 2839).
  - Quedas de 300 m ou mais: 1.047. Em 1.036 delas, o `DT` foi para menos de 500 m (viagem nova de verdade). As outras 11 caíram no meio da rota (ex.: NV 21286, 29506 → 20510).
  - "Volta" depois de dado como passado: 2 de 130.103 passagens na regra atual; nenhuma com a zona.
- **Regra atual:** `atualizarHistorico` zera o histórico numa queda > 50 m. Não há memória de "passou".
- **Pico (rodada 2):** 1.496 quedas em 590.012 pares (0,25%); 25 abaixo de 300 m (quase todas de um veículo, o NV 31466); das 1.471 quedas ≥ 300 m, 1.451 vão a `DT` < 500 m. "Volta" depois de passado: 8 de 160.987 na regra atual, nenhuma com a zona. **Mantém 300 m.**
- **Proposta: memória por veículo e viagem.** Ponto dado como passado não volta. A memória só é liberada quando a viagem é nova: queda de `DT` > 300 m ou troca de `NL`/`SV`. Esse limite de 300 m também passa a ser o de `atualizarHistorico`, no lugar dos 50 m. Fixtures: `dt-recua-pouco`, `dt-recua-muito`.

### 1.4 Passagem entre duas leituras (sem leitura na zona)
- **Medido:**
  - Em 127.240 passagens, 96,3% têm alguma leitura com `DT` na zona [−350, +286] entre 2 min antes da chegada e 30 s depois da saída; 91% têm alguma leitura com GPS a < 100 m.
  - Previsão < 60 s em alguma leitura antes da chegada: D30 em 82% das chegadas, regra ATUAL em 77%.
- **Regra atual:** `já` só quando a previsão é < 60 s.
- **Pico (rodada 2):** 95,4% das 157.236 passagens têm leitura na zona; 93,3%, leitura com GPS a < 100 m.
- **Proposta:** mostrar `já` se a previsão for < 60 s **ou** se o ônibus estiver na zona (1.1). As duas juntas cobrem mais de 96% das passagens. Nos ~4% restantes, o ônibus passa entre duas consultas e vai direto para "passou". Não há como mostrar o que não foi lido.

### 1.5 Aviso "hora de sair" para um ônibus que já passou
- **Medido:**
  - Pela regra atual, um ônibus que já foi embora continua listado em 9,3% das passagens, por mais de 1 min (1.2). Se o acompanhamento começa nesse intervalo, ele aparece como `já` e **dispara o aviso para um ônibus que já passou**.
  - O aviso tardio também conta: com a ATUAL, 18% dos avisos saem com menos de 5 min de antecedência (tabela do §2).
- **Proposta:**
  - Só avisar para ônibus com `DT < dist − 350` (antes da zona) que não foram dados como passados.
  - O aviso usa `segundos × 0,85`.
  - Com isso, 96% dos avisos chegam com tempo de ir a pé, e nenhum é para ônibus já passado.

### 2.1 Ônibus parado no terminal com `DT` ≈ 0
- **Medido:**
  - 2.342 trechos começam com `DT ≤ 150 m` e depois saem. O tempo parado observado fica em p50 1 min, p75 2 min e p90 4 min; 6% passam de 5 min e 1% de 10 min. É um limite inferior, porque a coleta pode pegar a espera já começada. Exemplo: 202-01:0, NV 30987, parado das 12:34 às 13:01.
  - As previsões feitas com o ônibus parado no início **erram para cedo**: viés −3,1 min na ATUAL e −2,5 min na E3, com MAE 3,4–5,1 min. Elas não contam o resto da espera.
- **Regra atual:** conta como se o ônibus já estivesse saindo.
- **Proposta:**
  - Ônibus com `DT < 150` e `VL = 0` ganha a marca "no terminal". O popup mostra "sai do terminal, ≥ X min", e o badge só usa esse ônibus se não houver outro.
  - O erro vai para o lado seguro (avisa cedo; a pessoa espera no ponto), então não é preciso somar uma espera estimada.
  - Avisar normalmente, com a margem.
  - Fixture: `terminal-dt-zero`.
- **Pico (rodada 2):** 3.212 trechos; parado no início p50 1 min, p90 4 min (igual). As previsões com o ônibus parado erram ainda mais para cedo (perfil: viés −5,1 min; E3: −1,9 min), o lado seguro. **Mantém 150 m.**

### 2.2 `DT` que não zera no fim da viagem
- **Medido:**
  - Não é defeito, é a espera no ponto final. Em 2.336 trechos que chegam ao fim (`DT ≥ comprimento − 300`), o `DT` fica preso até a próxima viagem por p50 **14 min**, p90 36 min e p95 46 min. Exemplo: 33-01:0, NV 31512, chegou às 13:22:36, e o `DT` ficou igual até 13:51:46.
  - 1,0% dos trechos têm `DT` maior que o comprimento + 1 km.
  - Em 0,3% dos trechos, o `DT` fica parado ≥ 4 min com o GPS andando > 500 m (ex.: 5201-03:0, NV 21184, 13:24).
- **Regra atual:** esse ônibus passa de todos os pontos (`DT ≥ dist`) e some da lista. Está certo para o padrão atual.
- **Pico (rodada 2):** 2.727 trechos chegam ao fim; `DT` preso p50 8 min, p90 24 min (mais curto: no pico o ônibus volta antes). 1,0% com `DT` > comprimento + 1 km; 0,2% com `DT` parado e GPS andando. **Mantém 300 m.**
- **Proposta:** manter. Para deixar explícito, um ônibus com `DT ≥ comprimento − 300` vira "fim de linha", fica fora da lista e não conta como "sumiu perto do ponto" (2.4). Fixture: `dt-preso-no-fim`.

### 2.3 Troca de sentido (`SV` 1 ↔ 2)
- **Medido:**
  - Houve 938 trocas diretas 1 ↔ 2. Em 869 o `DT` zerou junto (viagem nova normal). Em **69 (7%)** o `SV` mudou **sem zerar o `DT`** (ex.: NV 11230, 13:00:52, `SV` 1 → 2 com `DT` 14335 → 14335).
  - Períodos em `SV` 0, vazio ou 3 entre viagens: p50 11 min, p90 49 min (n = 274).
- **Regra atual:** `SV` 0 ou vazio fica de fora (correto). Na troca sem zerar, o `DT` antigo é usado no padrão novo, e o tempo sai errado.
- **Proposta:**
  - Manter só `SV` 1 e 2.
  - Se o mesmo `NV` foi visto com outro `SV` na sessão e o `DT` não caiu abaixo de 500 m desde a troca, ignorar o ônibus até o `DT` zerar.
  - É raro (~7% das trocas), mas evita um tempo absurdo.
- **Pico (rodada 2):** 87 de 1.144 trocas (7,6%) sem zerar o `DT`; `SV` 0/vazio entre viagens p50 11 min. **Mantém 500 m.**

### 2.4 Ônibus que some do feed perto do ponto
- **Medido** (125.935 chegadas, simulando uma consulta a cada coleta de 30 s):
  - **Regra atual:** em 22,9% das chegadas, o ônibus some da lista nos 3 min antes de chegar.
    - Em 18.945 casos, ele não está no arquivo. Isso acontece porque **6,3% das respostas do feed (17 de 269) vêm com 200 OK mas incompletas**, com 125 a 2.229 ônibus em vez de ~2.580, terminando numa linha inteira.
    - Em 9.850 casos, o `DT` já passou da `dist` (o 1.2).
    - Em 17.645 casos, o ônibus volta a aparecer.
  - **Descartando as respostas parciais e usando a zona:** 2,3% (`DT > dist + 286`: 2.070; fora do arquivo: 755; HR velho: 21).
  - Com a regra híbrida do 1.2, o "passou" pelo GPS não acontece antes da chegada.
- **Regra atual:** "sumiu a menos de 3 min = passou" erra muito, sobretudo por causa das respostas parciais.
- **Proposta:**
  1. **Resposta parcial = falha.** Se o total de linhas do CSV for menor que 90% da mediana das últimas 5 respostas boas (ou menor que 1.500 sem histórico), o ciclo é tratado como falha de rede e mantém o estado anterior. É uma mudança em `feed.ts`, que precisa devolver o total de linhas.
  2. Um ônibus que some **não** é dado como passado. Só a regra do 1.2 diz que ele passou. Se sumir por 2 consultas seguidas (60 s) sem ter passado, aparece como "sem sinal" e o alvo segue com ele até 3 min.
- **Pico (rodada 2):**
  - 14 de 269 respostas (5,2%) vieram parciais, com 237 a 2.150 ônibus (≤ 82% da mediana de 2.615). A menor resposta completa tem 99% da mediana: o corte de 90% separa as duas sem ambiguidade. **Mantém 0,9.**
  - Mantendo as parciais, o ônibus some antes de chegar em 19,8% das chegadas (regra atual) e 14,5% (proposta). Descartando-as: 7,9% e **1,7%**.
  - Sumiço de verdade, em respostas completas (`bt_sumico.py`): o ônibus está fora da última resposta completa antes de chegar em 0,06% das chegadas (0,20% ao meio-dia). Fica sumido mais de 60 s ("sem sinal") em 0,042% (0,071%) e mais de 3 min em 0,012% (0,026%). **Mantém 60 s e 3 min.**
  - **"Sem sinal" no popup (implementado em 01/12/2026):** enquanto o ônibus seguido está sumido sem ter passado, o popup mostra no fim do cartão "O busão que vinha a X min parou de dar sinal. Fica de olho na rua." (ou "O busão que estava chegando…" com menos de 1 min). Fixture: `some-antes-de-chegar` (8208-01:1, NV 11377, fora de 7 respostas completas seguidas antes de chegar).

### 3.1 Linha que passa duas vezes no mesmo ponto
- **Medido:**
  - 516 dos 1.146 padrões têm ponto repetido. Em 496, só o primeiro e o último ponto são iguais (terminal). Em 133 padrões, 414 pontos se repetem no meio do trajeto (ex.: 101-01:0, Rod. BR-356 2906, nas distâncias 3.519 e 10.694 m).
  - Passagens pela 2ª ocorrência: **1.865 de 130.103 (1,4%)**, sendo 600 no meio do trajeto e 1.265 no ponto final igual ao inicial. A regra atual (`indexOf`) nunca as mostra.
- **Proposta:**
  - O ponto escolhido vira a **lista de índices** em que ele aparece no padrão. Para cada ônibus, vale o **primeiro índice ainda não passado** (1.2) com `dist[i] > DT − 350`.
  - Se o ponto é ao mesmo tempo o último e o primeiro do padrão, o último índice é desembarque e fica de fora.
  - Fixture: `ponto-repetido` (717-02:0, NV 11009, índices 8 e 36).
- **Pico (rodada 2):** 2.389 de 160.987 passagens (1,5%) na 2ª ocorrência, 735 no meio do trajeto. **Mantém.**

### 3.2 Trajetos com shape ruim no GTFS
- **Medido:** a taxa de "o GPS passa a < 35 m do ponto quando o `DT` cruza a `dist`" serve de termômetro do padrão. Nos 415 padrões com ≥ 30 cruzamentos, a mediana é 94% e o p5 é 85%.
  - Só **838-02:0** fica abaixo de 50%, com 7 de 79 (9%). Outros 10 padrões ficam entre 50% e 80% (ex.: 823-01:0 67%, 809-01:0 73%).
  - 838-01:0 não teve ônibus ao meio-dia.
  - 4107-01:1 tem 82% e fator próprio 0,995. Na tabela por linha, a 4107-01 tem MAE de 1,93 min (D30), dentro do esperado.
- **Proposta:**
  - O fator por padrão já corrige a escala.
  - O script de dados marca como **não confiável** o padrão com taxa < 50% em alguma rodada. Hoje só o 838-02:0 entra nessa conta.
  - A extensão esconde esse padrão da escolha de linha, ou mostra o tempo com "≈".
- **Pico (rodada 2):** nos 463 padrões com ≥ 30 cruzamentos, mediana 95% e p5 86%.
  - **838-02:0** de novo abaixo de 50%: 9 de 91 (10%). Nas duas rodadas, o GPS só passa no ponto em 16 de 170 cruzamentos: o trajeto do GTFS não é o que o ônibus faz.
  - **838-01:0** não teve ônibus em nenhuma das duas rodadas. O gerador já refaz a distância dele pela shape (`shape_dist_traveled` quebrado).
  - **4107-01** é confiável: 4107-01:1 com 86% (221/257) e 4107-01:0 com 97% (194/199); MAE do D30 1,97 min no pico, na média das outras linhas.
  - Os outros abaixo de 80% (343-01:0 52%, 903-01:0 70%, 823-01:0 73%…) têm poucos cruzamentos ou ficam acima de 50% nas duas rodadas. O 4103-12:0 (57%) só teve o ônibus de reserva do 3.3.
- **Decisão (fechado):** **marcar como "não confiável" o 838-02:0 e, por precaução, o 838-01:0** (mesma família, distância refeita pela shape e nunca medido). **Não implementado: é mudança de lógica.** A proposta:
  - `dados/src/gerar.ts` lê uma lista `naoConfiaveis` (em `dados/calibracao.json`, ao lado de `porPadrao`) e grava `confiavel: false` no padrão do `bh.json` (campo opcional no contrato de `tipos-dados.ts`);
  - a tela de escolha de linha (`Configurar.tsx`) mostra esses padrões com um aviso, e o popup mostra o tempo com "≈";
  - não esconder: a linha 838 continua tendo ônibus no feed, e sem ela a pessoa fica sem nada.

### 3.3 Sublinha ligada à principal pela "reserva"
- **Medido:** **nenhum** ônibus do feed ao meio-dia usou um NL de reserva. Os 4.186 trechos têm sublinha própria no GTFS: os NLs ativos são todos de sublinhas que existem.
- **Decisão (rodada 1):** irrelevante por ora. Reavaliar no pico, com o mesmo script.
- **Pico (rodada 2, `bt_reserva.py`):** **1 trecho de 5.503**, de 1 veículo: NL 7700 (sublinha 4103-09 na bdlinha, que não existe no GTFS) ligado ao padrão principal 4103-12:0.
  - O GPS desse ônibus só passa nos pontos do padrão em 57% dos cruzamentos (21 de 37), contra 94% dos ônibus com sublinha própria: o trajeto da reserva não é o mesmo.
  - O D30 erra **2,90 min** em 5–15 min (258 previsões), com viés −2,26 min (prevê cedo) e só 14% de previsões mais de 1 min tarde. É mais que o 1,68 das 10 linhas, mas para o lado seguro.
- **Decisão (fechado): sim, a reserva erra mais, mas é rara demais para mudar a regra** (1 de 2.645 veículos no pico, nenhum ao meio-dia), e o erro vai para cedo. Mantém a reserva no padrão principal, sem limitar. Se um dia valer a pena, a mesma marca "≈" do 3.2 serve para o ônibus de NL de reserva.

### 3.4 Linhas agrupadas
- **Medido:** cada ônibus é avaliado no padrão dele (pelo NL e SV), e o GPS passa pelos pontos desse padrão em 92,7% dos cruzamentos (124.820 de 134.706).
- **Decisão:** validado. A junção por grupo (`estimarChegadasDoGrupo`) só soma padrões que contêm o ponto, e cada ônibus usa o próprio padrão.

### 4.1 Algoritmos A–E
Ver o §2. **Vencedor: D30.** Em 5–15 min, o MAE é 1,47 min, contra 3,41 do A e 2,85 da ATUAL.

### 4.2 Erro para mais tarde
Ver o §2, "Margem de segurança". O D30 prevê mais de 1 min tarde em 28% das previsões de 5–15 min; a ATUAL, em 42%; o A, em 54%. **O aviso usa `segundos × 0,85`**, o p80 do erro relativo. Com isso, o aviso chega com tempo de ir a pé em 96% dos casos.

### 4.3 Arranque a frio
Ver a tabela do §2. Na 1ª e na 2ª leitura, o D30 é igual ao perfil (1,79–1,80 min); com 10 min de acompanhamento, cai para 1,63, e no regime para 1,47. A regra ATUAL piora para 4,36 min com 2 min de histórico.

### 4.4 Meio-dia contra pico
**Decidido: parâmetro único.** Detalhe na seção [Rodada 2 (pico)](#rodada-2-pico).
- **O D30 continua vencendo:** 1,68 min em 5–15 min no pico (1,47 ao meio-dia), contra 2,03 do E3, 2,61 do perfil, 2,84 do A e 3,42 da regra antiga. O erro relativo e o "tarde" são os mesmos nas duas faixas.
- **Nenhum número de `PARAMETROS_ETA` muda** (tabela "Parâmetros: meio-dia × pico"). A janela de 45 min ganharia 2 s no pico; não vale.
- **A margem de 0,85** saiu com a notificação e não se aplica. Para registro: o p80 do erro relativo é +0,14 no pico (+0,15 ao meio-dia), então a margem valeria igual.
- **O que difere é o perfil do GTFS**, 23% mais rápido que o real no pico (mediana do erro relativo −0,23, contra −0,10 ao meio-dia). Ele só pesa no arranque a frio: na 1ª leitura, o D30 erra 2,67 min no pico, contra 1,79 ao meio-dia.
- **Proposta, não implementada (é lógica nova):** no arranque, multiplicar o tempo do perfil de cada trecho pela razão observado ÷ programado da linha, quando houver ≥ 3 eventos (o E3, trecho a trecho). No pico, com 5 min de acompanhamento o E3 erra 2,27 contra 2,43 do D30; com 10 min, já empatam (2,13 e 2,08). O ganho é de ~0,2 min em uns 5 min de uso, e só para quem abre o popup em cima da hora. **Não vale a complexidade agora.** Um fator fixo de pico sobre o perfil (≈ 1,2 das 17 às 19 h) seria mais simples, mas foi medido num dia só e precisaria de mais coletas.

Para refazer a rodada 2 (ou outra coleta): `bash coleta.sh <pasta> 135 30` às 16:55 e depois `bash roda_r2.sh` (ajustar as pastas no topo).

### 4.5 Calibração global (0,976) contra fator por padrão
- **Medido:** fator estimado na 1ª metade e avaliado na 2ª, contra a passagem física.

  | Fator | Mediana \|Δt\| | p90 \|Δt\| | Viés | Mediana \|DT − dist\| no ponto | p90 |
  |---|---|---|---|---|---|
  | sem fator (1,000) | 53 s | 168 s | +66 s | 264 m | 753 m |
  | global 0,976 | 19 s | 110 s | +5 s | 89 m | 490 m |
  | **por padrão** | **12 s** | **75 s** | +1 s | **58 m** | **320 m** |

  - O fator global confere: a mediana da razão dá 0,974.
  - Os fatores por padrão variam de p5 0,934 a p95 0,997.
  - No ETA, o D30 vai de 1,52 para 1,47 min (5–15 min).
- **Decisão:** usar o fator por padrão.
  - Rodada 1: `dados/calibracao.json` com 420 padrões, os que tiveram ≥ 8 passagens com `dist` > 2 km.
  - **Rodada 2: refeito juntando meio-dia e pico, com 497 padrões.** Os outros 649 ficam com o global 0,976. No pico, os fatores da rodada 1 (fora da amostra) erram 15 s na mediana, contra 22 s do global; os juntados, 13 s. Nos 403 padrões medidos nas duas rodadas, o fator muda p90 = 0,011 de uma para a outra.
  - **O `bh.json` foi regerado** com a calibração juntada (2,73 MB).

### 4.6 `HR` velho ou no futuro
- **Medido:** em 667.119 linhas, 0,56% tinham `HR` com mais de 3 min e 0,044% estavam mais de 1 min no futuro. A idade fica em p50 25 s, p90 40 s e p99 128 s.
- **Pico (rodada 2):** 0,15% com mais de 3 min e 0,003% no futuro; idade p50 24 s, p99 53 s.
- **Decisão:** manter os limites atuais de `feed.ts` (3 min de idade e 1 min de futuro). Afetam menos de 1% das linhas.

---

## 4. Limitações
- **Meio-dia e pico da tarde, num dia útil só** (terça, 01/12/2026). Não cobre o pico da manhã, a noite, o fim de semana nem a chuva.
- **Verdade de campo pelo GPS** do próprio ônibus, com raio de 35 m e interpolação em linha reta a cada 15–30 s. Pontos com coordenada ruim no GTFS ficam de fora da verdade, não dos números da extensão.
- **Algoritmos medidos em 10 linhas**, nos pontos de índice par. Os casos de borda usam todas.
- **O D30 depende de haver ônibus da frente.** Linhas com intervalo maior que 30 min ficam no perfil, como a 4107-01 em parte do tempo.
- **O fator por padrão vale para 497 de 1.146 padrões.** Os outros não tiveram passagens suficientes nas 4 h e meia das duas coletas.
- **O perfil do GTFS é otimista no pico** (23% mais rápido que o real). O D30 corrige isso com os ônibus da frente, mas o arranque a frio no pico erra ~2,6 min até haver eventos (4.4).
- **Linhas com intervalo grande** (e a reserva do 3.3) ficam mais tempo no perfil.

---

## 5. Checklist da implementação

Implementado em 01/12/2026 (D30, chegada e passagem pelo GPS, descarte de respostas parciais), com o "sem sinal" no popup depois da rodada 2. Cada item usa um recorte de `dados/fixtures/` ou um caso sintético no Vitest. Os itens que a rodada 2 propôs e **não** foram implementados (mudança de lógica) estão no fim.

**`feed.ts`**
- [x] `lerFeedCsv` devolve também `totalLinhas` (todas as linhas do CSV, antes do filtro). *Teste:* um CSV com 3 linhas válidas devolve `totalLinhas = 3`.
- [x] Nova função `respostaParcial(total, historicoTotais)`: verdadeiro se `total < 0,9 × mediana(últimos 5)`, ou se `total < 1500` sem histórico. O ciclo (`ciclo.ts`) trata como falha e mantém o estado anterior. *Teste:* `[2580, 2590, 2575]` com total 1.200 → parcial; com 2.400 → ok.

**`eta.ts`**
- [x] Trocar `estimarChegadas` pelo **D30** (§2, especificação). Precisa de: estado de cruzamentos por veículo; `eventos[padrao][trecho]` com os 3 mais recentes de 30 min; perfil como fallback por trecho; 15 km/h sem perfil. Sai a razão de atraso própria. *Testes:*
  - sem eventos = mesmo resultado do perfil;
  - com um evento de 120 s num trecho programado em 60 s, o tempo cresce 60 s;
  - `chegada-normal.json`: erro < 2 min para o ponto `esperado`, a partir de 10 min antes.
- [x] `atualizarHistorico`: viagem nova quando a queda de `DT` > **300 m** (hoje 50) ou quando muda o NL ou o SV. *Teste:* `dt-recua-pouco.json` mantém o histórico; `dt-recua-muito.json` zera.
- [x] Ponto repetido: receber a lista de índices do ponto e usar o primeiro não passado com `dist[i] > DT − 350`. Se o ponto é o último e também o primeiro do padrão, ignorar o último índice. *Teste:* `ponto-repetido.json`, entre as duas passagens: aparece para o índice 36.
- [x] Regra **"passou" híbrida** e memória por veículo e viagem: passou se o segmento entre as duas últimas leituras ficou a < 35 m do ponto, a atual está a > 35 m e `DT ≥ dist − 350`; ou se `DT > dist + 286`. Passado não volta até a viagem nova. *Testes:*
  - `parado-no-ponto.json`: nunca passado antes de `chegadaFisica`, mesmo com `DT > dist` (14:13:04);
  - passado até `saidaFisica` + 60 s;
  - `chegada-normal.json`: passado até 60 s depois da saída.
- [x] **Zona de chegada:** `Chegada` ganha `situacao: 'a-caminho' | 'no-ponto' | 'no-terminal'`. É `no-ponto` com GPS < 35 m ou `dist − 350 ≤ DT ≤ dist + 286`, sem ter passado. É `no-terminal` com `DT < 150` e `VL = 0`. *Testes:* `parado-no-ponto.json` → `no-ponto` durante a parada; `terminal-dt-zero.json` → `no-terminal` até sair.
- [x] Ônibus "fim de linha" (`DT ≥ dist[último] − 300`) fora da lista. *Teste:* `dt-preso-no-fim.json` não aparece para nenhum ponto depois de chegar.
- [x] Troca de SV sem zerar o DT: ignorar o veículo até `DT < 500`. *Teste sintético:* NV com SV 1 e DT 14.335, depois SV 2 e DT 14.335 → fora da lista.
- [x] Usar `dist` com o fator por padrão: regerar o `bh.json` com `dados/calibracao.json` (no script de dados, não na extensão). O `bh.json` atual sai com a calibração das duas rodadas (`1502-01:1`: `fator` 0,9899). O teste em `dados/` cobre o fator aplicado (`padroes.test.ts`), não o valor de um padrão, que muda a cada recalibração.

**`regras.ts`**
- [x] `textoBadge`: `já` quando `segundos < 60` **ou** `situacao === 'no-ponto'`. *Teste:* ônibus `no-ponto` com previsão de 90 s → `já`.
- [x] ~~`quemNotificar`~~ (removido com a notificação em 01/12/2026): só ônibus `a-caminho` com `DT < dist − 350` e não passados, avisando quando `segundos × 0,85 ≤ (caminhada + 2) × 60`. *Testes:*
  - 8 min previstos e caminhada de 5 → avisa (6,8 ≤ 7);
  - um ônibus `no-ponto` ou passado não avisa.
- [x] `atualizarAlvo`: o alvo é dado como `passou` só pela regra híbrida. Se sumir sem passar, vira "sem sinal" e é seguido por até 3 min. *Teste:* alvo a 120 s some numa resposta parcial (descartada) → continua; some 2 ciclos sem passar → "sem sinal", não "passou".
- [x] Popup: ônibus `no-terminal` aparece como "sai do terminal, ≥ X min" e só vai para o badge se for o único. *Teste:* lista com um ônibus `no-terminal` a 6 min e outro a caminho a 9 min → badge 9.
- [x] Popup: **"sem sinal" do ônibus seguido** (rodada 2). `passoDoCiclo` devolve `alvoSemSinal`; `ciclo.ts` grava `alvoSemSinal: { segundos }` (a última previsão do ônibus) em `UltimaConsulta`; `Principal.tsx` mostra `textoAlvoSemSinal` no fim do cartão. *Testes:* `regras.test.ts` (a frase; recorte real `some-antes-de-chegar.json`: "sem sinal" só com o ônibus sumido, nunca "passou" antes de chegar, "passou" depois de sair) e `passo.test.ts` (alvo sumido há 90 s → `alvoSemSinal`).

**Propostas da rodada 2, não implementadas (mudam a lógica):**
- [ ] Padrão "não confiável" (3.2): `naoConfiaveis` em `dados/calibracao.json` com `838-02:0` e `838-01:0` → `confiavel: false` no `bh.json` → aviso na escolha de linha e "≈" no popup.
- [ ] Arranque a frio no pico (4.4): perfil × razão da linha enquanto não há eventos no trecho. Ganho medido de ~0,2 min por ~5 min de uso; fica para quando houver mais coletas.
