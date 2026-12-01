# Algoritmo do tempo de chegada (ETA)

> **Rodada 1: meio-dia.** Coleta de 01/12/2026 (terça), 12:32–14:47. A rodada 2 (pico, 16:55–19:10) ainda não foi analisada. Os números abaixo **não cobrem o horário de pico** e devem ser refeitos com ele (caso 4.4).

**Resumo**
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

As saídas da rodada 1 estão em `<pasta-de-análise>\backtest\r1\`: `casos.md`, `algoritmos.md`, `regras.md`, `regras_filtra.md` e `extra.md`.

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

Nas diametrais pelo Centro (9211-01 e 1502-01), o perfil puro (1,65 e 1,28) e o E3 (1,44 e 1,21) ficam um pouco à frente do D30. Ali há muito semáforo, e o tempo de um trecho varia de um ônibus para o outro. É o primeiro ponto a conferir no pico.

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

## 3. Casos de borda

A numeração segue `docs/backtest-casos.md`. Os parâmetros saem da rodada 1 (meio-dia) e todos os padrões entram, salvo onde está dito. **M_antes = 350 m** e **M_depois = 286 m** são o p5 e o p95 de `DT − dist` (com o fator do padrão) no instante em que o GPS está mais perto do ponto. Foram calculados na 2ª metade da coleta, com o fator estimado na 1ª, sobre 72.277 passagens.

### 1.1 Ônibus parado no ponto ou a poucos metros
- **Medido:**
  - Com o ônibus parado (`VL = 0`), o `DT` **nunca recua**: 0,00% de 128.540 pares. Em 88% dos pares ele varia 20 m ou menos, e o p95 da variação entre duas leituras é 106 m. Numa parada inteira, a variação vai até p95 = 259 m.
  - O problema não é a oscilação. É o **deslocamento** entre o `DT` e a `dist` no ponto: com o GPS no ponto, `DT − dist` vai de **−350 m (p5) a +286 m (p95)**. Com o fator global, vai de −551 a +408 m.
  - Exemplo (fixture `parado-no-ponto`): 1502-01:1, NV 31355, parado na Av. Amazonas 478 das 14:13:29 às 14:15:26. O `DT` fica em 11.520 m, mas a `dist` é 11.332 m: 188 m "depois" do ponto.
- **Regra atual:** com `DT ≥ dist`, o ônibus some da lista enquanto ainda está parado no ponto. O caso 1.2 mostra quanto isso acontece.
- **Proposta: zona de chegada.** O ônibus está "no ponto" (badge `já`, popup "no ponto") se:
  - o GPS está a < 35 m do ponto; **ou**
  - `dist − 350 ≤ DT ≤ dist + 286` e ele ainda não foi dado como passado (1.2).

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

### 1.3 Ônibus que "volta" depois de passar
- **Medido:**
  - Em 440.943 pares de leituras seguidas (mesmo NV, NL e SV), o `DT` caiu 1.053 vezes (0,24%).
  - Quedas abaixo de 300 m: só 6 (ruído; ex.: NV 31466, 2874 → 2839).
  - Quedas de 300 m ou mais: 1.047. Em 1.036 delas, o `DT` foi para menos de 500 m (viagem nova de verdade). As outras 11 caíram no meio da rota (ex.: NV 21286, 29506 → 20510).
  - "Volta" depois de dado como passado: 2 de 130.103 passagens na regra atual; nenhuma com a zona.
- **Regra atual:** `atualizarHistorico` zera o histórico numa queda > 50 m. Não há memória de "passou".
- **Proposta: memória por veículo e viagem.** Ponto dado como passado não volta. A memória só é liberada quando a viagem é nova: queda de `DT` > 300 m ou troca de `NL`/`SV`. Esse limite de 300 m também passa a ser o de `atualizarHistorico`, no lugar dos 50 m. Fixtures: `dt-recua-pouco`, `dt-recua-muito`.

### 1.4 Passagem entre duas leituras (sem leitura na zona)
- **Medido:**
  - Em 127.240 passagens, 96,3% têm alguma leitura com `DT` na zona [−350, +286] entre 2 min antes da chegada e 30 s depois da saída; 91% têm alguma leitura com GPS a < 100 m.
  - Previsão < 60 s em alguma leitura antes da chegada: D30 em 82% das chegadas, regra ATUAL em 77%.
- **Regra atual:** `já` só quando a previsão é < 60 s.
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

### 2.2 `DT` que não zera no fim da viagem
- **Medido:**
  - Não é defeito, é a espera no ponto final. Em 2.336 trechos que chegam ao fim (`DT ≥ comprimento − 300`), o `DT` fica preso até a próxima viagem por p50 **14 min**, p90 36 min e p95 46 min. Exemplo: 33-01:0, NV 31512, chegou às 13:22:36, e o `DT` ficou igual até 13:51:46.
  - 1,0% dos trechos têm `DT` maior que o comprimento + 1 km.
  - Em 0,3% dos trechos, o `DT` fica parado ≥ 4 min com o GPS andando > 500 m (ex.: 5201-03:0, NV 21184, 13:24).
- **Regra atual:** esse ônibus passa de todos os pontos (`DT ≥ dist`) e some da lista. Está certo para o padrão atual.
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

### 3.1 Linha que passa duas vezes no mesmo ponto
- **Medido:**
  - 516 dos 1.146 padrões têm ponto repetido. Em 496, só o primeiro e o último ponto são iguais (terminal). Em 133 padrões, 414 pontos se repetem no meio do trajeto (ex.: 101-01:0, Rod. BR-356 2906, nas distâncias 3.519 e 10.694 m).
  - Passagens pela 2ª ocorrência: **1.865 de 130.103 (1,4%)**, sendo 600 no meio do trajeto e 1.265 no ponto final igual ao inicial. A regra atual (`indexOf`) nunca as mostra.
- **Proposta:**
  - O ponto escolhido vira a **lista de índices** em que ele aparece no padrão. Para cada ônibus, vale o **primeiro índice ainda não passado** (1.2) com `dist[i] > DT − 350`.
  - Se o ponto é ao mesmo tempo o último e o primeiro do padrão, o último índice é desembarque e fica de fora.
  - Fixture: `ponto-repetido` (717-02:0, NV 11009, índices 8 e 36).

### 3.2 Trajetos com shape ruim no GTFS
- **Medido:** a taxa de "o GPS passa a < 35 m do ponto quando o `DT` cruza a `dist`" serve de termômetro do padrão. Nos 415 padrões com ≥ 30 cruzamentos, a mediana é 94% e o p5 é 85%.
  - Só **838-02:0** fica abaixo de 50%, com 7 de 79 (9%). Outros 10 padrões ficam entre 50% e 80% (ex.: 823-01:0 67%, 809-01:0 73%).
  - 838-01:0 não teve ônibus ao meio-dia.
  - 4107-01:1 tem 82% e fator próprio 0,995. Na tabela por linha, a 4107-01 tem MAE de 1,93 min (D30), dentro do esperado.
- **Proposta:**
  - O fator por padrão já corrige a escala.
  - O script de dados marca como **não confiável** o padrão com taxa < 50% em alguma rodada. Hoje só o 838-02:0 entra nessa conta.
  - A extensão esconde esse padrão da escolha de linha, ou mostra o tempo com "≈".
  - Decidir depois do pico, com 838-01:0 medido.

### 3.3 Sublinha ligada à principal pela "reserva"
- **Medido:** **nenhum** ônibus do feed ao meio-dia usou um NL de reserva. Os 4.186 trechos têm sublinha própria no GTFS: os NLs ativos são todos de sublinhas que existem.
- **Decisão:** irrelevante por ora. Reavaliar no pico, com o mesmo script.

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
**Pendente.** A coleta de pico (16:55–19:10) grava em `<pasta-de-análise>\backtest\feed_pico\`. Para refazer tudo:
```
cd <pasta-de-análise>\scripts
py -3 -I -X utf8 bt_carrega.py ..\backtest\feed_pico ..\backtest\r2\cache.pkl
py -3 -I -X utf8 bt_casos.py   ..\backtest\r2\cache.pkl ..\backtest\r2
py -3 -I -X utf8 bt_algos.py   ..\backtest\r2\cache.pkl ..\backtest\r2
py -3 -I -X utf8 bt_regras.py  ..\backtest\r2\cache.pkl ..\backtest\r2 filtra
```
Para outra coleta de pico: `bash coleta.sh <pasta> 135 30`, iniciando às 16:55.

A comparar no pico:
- se o D30 continua vencendo;
- ~~se a margem de 0,85 basta~~ (sem notificação desde 01/12/2026, não se aplica);
- se M_antes e M_depois mudam;
- os fatores por padrão: juntar as duas rodadas em `calibracao.json`.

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
  - `dados/calibracao.json` foi gravado com **420 padrões**, os que tiveram ≥ 8 passagens com `dist` > 2 km, estimados com todos os dados da rodada 1. Os outros 726 ficam com o global 0,976.
  - **O `bh.json` ainda não foi regerado.** Isso fica para a implementação, depois do pico, juntando as duas rodadas.

### 4.6 `HR` velho ou no futuro
- **Medido:** em 667.119 linhas, 0,56% tinham `HR` com mais de 3 min e 0,044% estavam mais de 1 min no futuro. A idade fica em p50 25 s, p90 40 s e p99 128 s.
- **Decisão:** manter os limites atuais de `feed.ts` (3 min de idade e 1 min de futuro). Afetam menos de 1% das linhas.

---

## 4. Limitações
- **Só meio-dia, num dia útil** (terça, 12:11–14:47). Não cobre pico, noite, fim de semana nem chuva.
- **Verdade de campo pelo GPS** do próprio ônibus, com raio de 35 m e interpolação em linha reta a cada 15–30 s. Pontos com coordenada ruim no GTFS ficam de fora da verdade, não dos números da extensão.
- **Algoritmos medidos em 10 linhas**, nos pontos de índice par. Os casos de borda usam todas.
- **O D30 depende de haver ônibus da frente.** Linhas com intervalo maior que 30 min ficam no perfil, como a 4107-01 em parte do tempo.
- **O fator por padrão vale para 420 de 1.146 padrões.** Os outros não tiveram passagens suficientes nas 2 h.
- **Parâmetros podem mudar no pico:** 300 m, 350/286 m, 35 m e 30 min (a margem 0,85 saiu com a notificação, em 01/12/2026).

---

## 5. Checklist da implementação (não implementado)

Cada item usa um recorte de `dados/fixtures/` ou um caso sintético no Vitest.

**`feed.ts`**
- [ ] `lerFeedCsv` devolve também `totalLinhas` (todas as linhas do CSV, antes do filtro). *Teste:* um CSV com 3 linhas válidas devolve `totalLinhas = 3`.
- [ ] Nova função `respostaParcial(total, historicoTotais)`: verdadeiro se `total < 0,9 × mediana(últimos 5)`, ou se `total < 1500` sem histórico. O ciclo (`ciclo.ts`) trata como falha e mantém o estado anterior. *Teste:* `[2580, 2590, 2575]` com total 1.200 → parcial; com 2.400 → ok.

**`eta.ts`**
- [ ] Trocar `estimarChegadas` pelo **D30** (§2, especificação). Precisa de: estado de cruzamentos por veículo; `eventos[padrao][trecho]` com os 3 mais recentes de 30 min; perfil como fallback por trecho; 15 km/h sem perfil. Sai a razão de atraso própria. *Testes:*
  - sem eventos = mesmo resultado do perfil;
  - com um evento de 120 s num trecho programado em 60 s, o tempo cresce 60 s;
  - `chegada-normal.json`: erro < 2 min para o ponto `esperado`, a partir de 10 min antes.
- [ ] `atualizarHistorico`: viagem nova quando a queda de `DT` > **300 m** (hoje 50) ou quando muda o NL ou o SV. *Teste:* `dt-recua-pouco.json` mantém o histórico; `dt-recua-muito.json` zera.
- [ ] Ponto repetido: receber a lista de índices do ponto e usar o primeiro não passado com `dist[i] > DT − 350`. Se o ponto é o último e também o primeiro do padrão, ignorar o último índice. *Teste:* `ponto-repetido.json`, entre as duas passagens: aparece para o índice 36.
- [ ] Regra **"passou" híbrida** e memória por veículo e viagem: passou se o segmento entre as duas últimas leituras ficou a < 35 m do ponto, a atual está a > 35 m e `DT ≥ dist − 350`; ou se `DT > dist + 286`. Passado não volta até a viagem nova. *Testes:*
  - `parado-no-ponto.json`: nunca passado antes de `chegadaFisica`, mesmo com `DT > dist` (14:13:04);
  - passado até `saidaFisica` + 60 s;
  - `chegada-normal.json`: passado até 60 s depois da saída.
- [ ] **Zona de chegada:** `Chegada` ganha `situacao: 'a-caminho' | 'no-ponto' | 'no-terminal'`. É `no-ponto` com GPS < 35 m ou `dist − 350 ≤ DT ≤ dist + 286`, sem ter passado. É `no-terminal` com `DT < 150` e `VL = 0`. *Testes:* `parado-no-ponto.json` → `no-ponto` durante a parada; `terminal-dt-zero.json` → `no-terminal` até sair.
- [ ] Ônibus "fim de linha" (`DT ≥ dist[último] − 300`) fora da lista. *Teste:* `dt-preso-no-fim.json` não aparece para nenhum ponto depois de chegar.
- [ ] Troca de SV sem zerar o DT: ignorar o veículo até `DT < 500`. *Teste sintético:* NV com SV 1 e DT 14.335, depois SV 2 e DT 14.335 → fora da lista.
- [ ] Usar `dist` com o fator por padrão: regerar o `bh.json` com `dados/calibracao.json` (no script de dados, não na extensão). *Teste* em `dados/`: o padrão `1502-01:1` sai com `fator` 0,9916.

**`regras.ts`**
- [ ] `textoBadge`: `já` quando `segundos < 60` **ou** `situacao === 'no-ponto'`. *Teste:* ônibus `no-ponto` com previsão de 90 s → `já`.
- [x] ~~`quemNotificar`~~ (removido com a notificação em 01/12/2026): só ônibus `a-caminho` com `DT < dist − 350` e não passados, avisando quando `segundos × 0,85 ≤ (caminhada + 2) × 60`. *Testes:*
  - 8 min previstos e caminhada de 5 → avisa (6,8 ≤ 7);
  - um ônibus `no-ponto` ou passado não avisa.
- [ ] `atualizarAlvo`: o alvo é dado como `passou` só pela regra híbrida. Se sumir sem passar, vira "sem sinal" e é seguido por até 3 min. *Teste:* alvo a 120 s some numa resposta parcial (descartada) → continua; some 2 ciclos sem passar → "sem sinal", não "passou".
- [ ] Popup: ônibus `no-terminal` aparece como "sai do terminal, ≥ X min" e só vai para o badge se for o único. *Teste:* lista com um ônibus `no-terminal` a 6 min e outro a caminho a 9 min → badge 9.
