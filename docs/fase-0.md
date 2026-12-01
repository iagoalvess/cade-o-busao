# Fase 0 — validação dos dados

**Data:** 01/12/2026 (coletas entre 11:27 e 11:35, horário de Brasília, terça-feira, dia útil)
**Escopo:** fechar a checklist da Fase 0 (validar os dados da PBH antes de construir) com evidência real, sem implementar nada.

## Como foi feito

- **Feed:** 13 chamadas ao `https://temporeal.pbh.gov.br/?param=C` no total: 1 com o curl sem user-agent, 8 coletas com cerca de 45 s de intervalo (`c01`–`c08`) e 4 coletas com 12 s de intervalo (`q1`–`q4`).
- **GTFS:** versão oficial atual, baixada do endereço do portal (ver item 6): `feed_version 202611301906`, arquivos de 30/11/2026. O GTFS antigo da V1 (`BusTracker.DataImporter/Data/*.txt`, de 14/12/2025) **não está no git**, nem na tag `v1`. A tag só guarda o `.gitkeep`, e os `.txt` estão no `.gitignore` (`**/Data/*.txt`). As análises usaram o GTFS novo.
- **Tabela de linhas:** `bhtrans_bdlinha.csv` oficial, baixada do portal (2.772 linhas, codificação ISO-8859-1).
- Dados e saídas ficaram fora do repositório, em `<pasta-de-análise>\` (`feed/`, `oficial/`, `saidas/`), e os scripts de análise em `<pasta-de-análise>\scripts\` (`comum.py`, `analise_feed.py`, `dt_vs_shape.py`, `dt_vs_shape2.py`, `cadencia.py`, `tamanho_json.py`). Foram rodados com `py -3 -I -X utf8`.

Dicionário de dados oficial do feed, baixado do portal (`dicionario_arquivo_convencional.csv`):

| Campo | Descrição oficial |
|---|---|
| EV | Código do evento. O evento 105 é um evento de posição |
| HR | Data/hora `AAAAMMDDhhmmss` |
| LT / LG | Latitude / longitude em WGS84 |
| NV | Número de ordem do veículo |
| VL | Velocidade instantânea do veículo |
| NL | Código do número de linha (arquivo de conversão das linhas do sistema convencional) |
| DG | Direção do veículo |
| SV | Sentido do veículo em uma viagem ((1) ida, (2) volta) |
| DT | Distância percorrida |

---

## 1. O feed responde sem navegador (user-agent do Chrome) — **ok**

**Teste**
```
curl "https://temporeal.pbh.gov.br/?param=C"                        → 403, 2.986 bytes ("Acesso Bloqueado", página do GoCache)
curl -A "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36" ...
                                                                     → 200, 166.284 bytes, 2.586 ônibus
```
Também simulei a chamada do service worker de uma extensão, com o mesmo UA mais `Origin: chrome-extension://…`, `Sec-Fetch-Site: none`, `Sec-Fetch-Mode: cors`, `Sec-Fetch-Dest: empty`, `sec-ch-ua*`, `Accept-Language: pt-BR` e `Accept-Encoding: gzip, deflate, br, zstd`. Resultado: **200**, com `Content-Encoding: br` (50 KB trafegados em vez de 166 KB).

**Cabeçalhos da resposta que importam**
- `Content-Type: text/html; charset=utf-8`, embora o conteúdo seja CSV. Ler com `response.text()`.
- `content-disposition: attachment; filename=tempo_real_convencional_csv_011226112746.csv`
- **Não há `Access-Control-Allow-Origin`.** A extensão precisa de `host_permissions` para `https://temporeal.pbh.gov.br/*` (o plano já prevê). Com essa permissão, o fetch do service worker não passa pelo CORS.
- `x-ratelimit-limit: 1000` e `x-ratelimit-remaining: 968 → 981`, numa janela que não é informada. O limite parece ser por IP. Uma consulta a cada 30 s fica muito abaixo dele.
- O servidor manda cookies (`__goc_session__`), mas não precisa deles: todas as coletas foram sem cookie.

**Conclusão:** a extensão não precisa de nenhum cabeçalho extra. O user-agent que o Chrome envia sozinho basta. A extensão não deve (e nem consegue) trocar o UA. Resta um risco: o firewall (GoCache) pode passar a exigir JS ou cookie no futuro. Se isso acontecer, a leitura do feed, que fica isolada num arquivo, mostra o erro.

## 2. `DT` — unidade e significado — **ok, com ressalva (ver Decisão 1)**

**Testes**
1. **Variação com o tempo** (8 coletas, 18.030 pares da mesma `NV` em coletas seguidas): o `DT` cresceu em 9.742 pares, ficou igual em 8.153 (ônibus parados ou na garagem) e diminuiu em 135.
2. **Escala:** em pares em que o ônibus andou mais de 100 m em linha reta (n = 7.950), ΔDT ÷ distância em linha reta = **1,02 na mediana** (p10 0,94, p90 1,25: a rua tem curvas). Supondo `DT` em metros, a velocidade ΔDT/ΔHR fica em p10 5 km/h, **mediana 15,5 km/h** e p90 31 km/h, com máximo de 61 km/h. É coerente com ônibus urbano. **`DT` está em metros.**
3. **Reinício:** nas 135 quedas, o `DT` volta para perto de 0 (ex.: `NV 41114`: 19.553 → 113; `NV 20678`: 20.726 → 0). Em 73 das 135 quedas, o `SV` mudou junto (1 → 2 etc.). Nas outras, a troca de `SV` veio em outra coleta ou a linha é circular (`SV` continua 1). **O `DT` zera no começo de cada viagem (cada sentido).**
4. **Comparação com o `shape_dist_traveled`** (`dt_vs_shape2.py`). Para cada ônibus da última coleta com `SV` 1 ou 2, a linha é ligada ao GTFS (item 4) e a posição é projetada nos shapes da **sublinha** (`trip_short_name`) no sentido certo (item 3). Quando o shape passa duas vezes pelo mesmo lugar, vale o trecho cuja distância fica mais perto do `DT`.
   - `shape_dist_traveled` está em **km**: a soma das distâncias entre os pontos do shape ÷ o valor final = 1.000,0 na mediana de 200 shapes.
   - **ΔDT ÷ Δshape_dist** do mesmo ônibus entre a 1ª e a 8ª coleta (n = 1.208): **0,983 na mediana** (p10 0,95, p90 1,01). O `DT` avança junto com a posição no shape.
   - **Posição absoluta:** `DT ÷ shape_dist` = **0,976 na mediana** (p25 0,966, p75 0,985; n = 1.339 com shape_dist > 3 km). O `DT` fica cerca de 2,4% "atrás" do GTFS: ele é medido pelo ônibus (odômetro ou GPS), e o shape foi desenhado no mapa.
   - Erro absoluto |DT − fator × shape_dist| em 1.613 ônibus:

     | fator | mediana | p75 | p90 | < 300 m | < 500 m |
     |---|---|---|---|---|---|
     | 1,000 (direto) | 260 m | 459 m | 750 m | 57% | 78% |
     | 0,976 (calibrado) | **84 m** | 244 m | 495 m | **80%** | **90%** |

   - 45 de 1.613 (2,8%) ficam a mais de 5 km. A maioria são ônibus parados no ponto final com o `DT` da viagem anterior ainda sem zerar (ex.: linha 62, `DT` ≈ 38 km = o comprimento da rota, com o ônibus no início dela).
   - Por categoria: entre os ônibus em `SV` 1/2, 3–5% estão **fora do shape** (> 40 m), por desvio, garagem ou shape desatualizado.

   Exemplos (conferidos um a um):
   ```
   NV=31435 1502-01 SV=2 DT=5557 m  → shape 42 (dir 1) a 14 m da posição, shape_dist=5528 m
   NV=11267 SC01B-01 SV=1 DT=3038 m → shape 283 (dir 0) a 3 m da posição, shape_dist=3086 m
   NV=40817 8203-07 SV=2 DT=19799 m → shape 344 (dir 1) a 0 m da posição, shape_dist=19804 m
   NV=21159 8108-01 SV=1 DT=10883 m → shape 250 (dir 0) a 2 m da posição, shape_dist=11166 m
   ```

**Conclusão:** `DT` = **metros percorridos desde o início da viagem atual (sentido atual)**. Ele zera na troca de sentido e acompanha o `shape_dist_traveled` (km × 1000), com escala cerca de 2% menor. A conta do plano, `(distância do ponto − DT) ÷ velocidade`, funciona. O erro típico é de algumas centenas de metros (< 1 min a 15 km/h), maior perto do fim de rotas longas. Para não ficar sempre otimista (o `DT` atrasado faz o ônibus parecer mais longe), vale aplicar o fator ~0,976 (ou ajustar por linha no build). Veja a Decisão 1.

Regras que a extensão vai precisar:
- `DT` maior que o comprimento do padrão, ou ônibus parado com `DT` perto do total → "fim de linha", ignorar (o plano já prevê).
- `DT` vazio em 3 de 2.586 linhas → ignorar.

## 3. `SV` ↔ `direction_id` — **ok**

**Valores na c01:** `1` = 1.359, `0` = 710, `2` = 371, vazio = 88, `3` = 58.

**Teste:** para cada ônibus da c08, vi em qual `direction_id` do GTFS a distância no shape fica a menos de 300 m do `DT` (`dt_vs_shape.py`, todas as sublinhas da rota, sem desfazer sobreposição de trechos):

| SV | casa só com `direction_id` 0 | casa só com `direction_id` 1 | mediana DT − shape (dir 0 / dir 1) |
|---|---|---|---|
| 1 | 682 | 5 | −174 m / +5.023 m |
| 2 | 10 | 232 | +947 m / −142 m |

- **`SV=1` ↔ `direction_id=0`** (`trip_direction_name` "PC1 - …") e **`SV=2` ↔ `direction_id=1`** ("PC2 - …"). Isso bate com o dicionário oficial ((1) ida, (2) volta).
- **Linhas circulares / de um sentido só:** 194 das 326 rotas do GTFS têm só `direction_id=0`. Os ônibus delas aparecem com `SV=1` (708 na c08) e o `DT` bate com o shape do sentido 0 do mesmo jeito. Poucos (22) aparecem com `SV=2` numa rota de sentido único, e para eles o `DT` bate pior (27% a < 300 m). Tratar como sentido 0 ou ignorar.
- **`SV=0`** (709 veículos), **vazio** (85) e **`3`** (53): 92%, 97% e 60% deles estão com `VL=0`. São ônibus fora de viagem (garagem, ponto final, recolhendo). **A extensão considera só `SV` 1 e 2.**

## 4. `NL` ↔ `route_short_name` — **ok (98,5% dos ônibus)**

**Caminho:** `NL` (feed) → `NumeroLinha` da `bhtrans_bdlinha.csv` → `Linha` (ex.: `5201-03`) → parte antes do hífen = `route_short_name` (`5201`), e o sufixo `03` = **`trip_short_name`** das viagens do GTFS (sublinha).

**Resultado (todas as 8 coletas):**
- 386 `NL` distintos ativos, **379 ligados a uma rota do GTFS (98,2%)**. Na c01, **2.548 de 2.586 ônibus (98,5%)**.
- **Todos** os `NL` ativos apontam para uma sublinha com sufixo (`-01`, `-03` …). Nenhum aponta para a linha "mãe" sem sufixo. Não foi preciso tirar zero à esquerda (`0100-01` não aparece no feed).
- **O sufixo existe como `trip_short_name` da rota em 378 de 379 casos** (2.547 de 2.548 ônibus). Com isso dá para escolher **o shape e a sequência de pontos da sublinha certa**, e não só da rota. Exemplo: `5201-03` "DONA CLARA/BURITIS" → rota `5201`, `trip_short_name` `03` → shape 121 (sentido 0) e 120 (sentido 1).
- A falha do sufixo: `NL 1212` = `3052-03`, mas a rota `3052` só tem `01` e `02` no GTFS. Usar a rota sem sublinha como reserva.

**O que não liga:**

| NL | Motivo | Ônibus (c01) |
|---|---|---|
| 3635, 3636, 3637 | `9999-0x` "LINHA ESPECIAL USO INTERNO CONCESSIONÁRIAS" (não é linha de passageiro) | 17 |
| 1246, 1249, 1271 | não existem na bdlinha atual | 16 |
| vazio | sem `NL` | 3 |

Ou seja, tirando o uso interno, só 16 ônibus (0,6%) ficam sem linha.

Há também 14 rotas convencionais do GTFS sem nenhum ônibus no feed naquela hora (`10, 2033, 3151, 533, 535, 5350, 6150, 639, 646, 709, 710, 732, 812, 8550`). Devem ser linhas de pico, noturnas ou de fim de semana. É normal.

**Cuidado com a cópia antiga:** o `BusTracker.Worker/bhtrans_bdlinha.csv` da V1 foi estragado pelo Excel. 13 linhas viraram datas (`30-03` → `30/mar`, `30-06` → `30/jun` …) e o arquivo foi convertido para UTF-8. **Usar sempre a versão oficial** (ISO-8859-1).

## 5. Frequência de atualização (`HR`) — **ok**

**Testes**
1. **Coletas rápidas** (`cadencia.py`): 4 coletas com cerca de 13 s de intervalo.
   ```
   q1 11:33:36  md5 56813392  HR mediano 11:33:22
   q2 11:33:50  md5 56813392  (arquivo idêntico ao q1; 0 veículos com HR novo)
   q3 11:34:03  md5 ef57c5e6  HR mediano 11:33:46  (99% dos veículos com HR novo)
   q4 11:34:17  md5 6701b8e3  HR mediano 11:34:09  (99% com HR novo)
   ```
   O arquivo é regenerado em lote a cada **~20–25 s**: o HR mediano avança 24 s e depois 23 s. Isso bate com a descrição do portal ("atualizados a cada 20 segundos").
2. **Intervalo entre leituras do mesmo veículo** (de um arquivo novo para o seguinte): 15 s (1.187), 30 s (949), 31 s (245), 16 s (163). **Cada ônibus manda posição a cada 15 s**, às vezes a cada 30 s. Nas 8 coletas de ~45 s, os intervalos foram 45, 60 e 75 s (múltiplos de 15). Em 109 de 18.157 pares o HR repetiu.
3. **Idade da leitura** (hora da coleta − HR, horário de Brasília): mediana entre 12 e 42 s, conforme o momento da coleta. Leituras com mais de 3 min: **0,0–0,2%** (1 a 5 veículos por coleta), e alguns têm relógio adiantado ou atrasado (até 304.699 s ≈ 3,5 dias).

**Conclusão:** o `HR` está no **horário local de Brasília** (`AAAAMMDDhhmmss`, sem fuso), e a extensão deve compará-lo com o relógio local em `America/Sao_Paulo`. O feed muda a cada ~20 s, então consultar a cada 30 s (o plano) está bom. A velocidade medida deve usar ΔDT/Δ**HR**, não o intervalo entre consultas. Se o HR não mudou, não há leitura nova, e a velocidade não deve ser recalculada. A regra "HR com mais de 3 min = sem sinal" afeta menos de 0,2% dos ônibus. A regra também precisa descartar HR no futuro.

## 6. Fontes oficiais e licença — **ok**

Portal: **dados.pbh.gov.br** (CKAN). A organização dos dois conjuntos é a **Superintendência de Mobilidade (SUMOB)**. **Licença: Creative Commons Atribuição (CC-BY)** (`license_id: cc-by`, http://www.opendefinition.org/licenses/cc-by).

| Dado | Página do conjunto | Arquivo | Versão baixada |
|---|---|---|---|
| GTFS (convencional, MOVE e suplementar) | https://dados.pbh.gov.br/dataset/gtfs | https://s3.amazonaws.com/mobilibus-uploads/gtfs/GTFSBHTRANS.zip (endereço fixo; o portal diz que ele é "atualizado diariamente") | `Last-Modified: 30/11/2026 19:10 GMT`, 53,7 MB; `feed_info`: publicador Bus2, `feed_version 202611301906`, válido de 07/09/2023 a **31/12/2026** |
| Tempo real (feed) | https://dados.pbh.gov.br/dataset/tempo_real_onibus_-_coordenada | `https://temporeal.pbh.gov.br?param=C` (também `param=D` em JSON e `param=X` em log bruto) | — |
| Tabela de linhas (`bhtrans_bdlinha.csv`) | mesma página do tempo real ("Arquivo de conversão das linhas do sistema convencional") | https://ckan.pbh.gov.br/dataset/730aaa4b-d14c-4755-aed6-433cb0ad9430/resource/150bddd0-9a2c-4731-ade9-54aa56717fb6/download/bhtrans_bdlinha.csv | `last_modified 10/03/2026`, 114.220 bytes, 2.772 linhas |
| Dicionário do feed | mesma página | …/resource/825337e5-8cd5-43d9-ac52-837d80346721/download/dicionario_arquivo_convencional.csv | 23/03/2022 |

Os conjuntos antigos "(Desativado) GTFS Estático do Sistema Convencional" e "… Suplementar" **não** devem ser usados.

O GTFS traz duas agências: `37926` (convencional, 303 rotas) e `39102` (suplementar, 23 rotas). O feed `param=C` só tem o convencional, então o script de dados pode filtrar pela agência `37926`. Isso também reduz o JSON.

O `calendar.txt` e o `feed_info.txt` do GTFS atual **vencem em 31/12/2026**. O arquivo é republicado sempre, então a próxima versão deve estender a data, mas o script de dados não deve confiar em `start_date`/`end_date` (ver Decisão 2).

Texto sugerido para o README: *"Dados: Prefeitura de Belo Horizonte / SUMOB, Portal de Dados Abertos (dados.pbh.gov.br), conjuntos 'GTFS' e 'Tempo Real Ônibus - Coordenada atualizada', licença CC-BY."*

## 7. Tamanho do JSON — **ok (1,36 MB, meta < 3 MB)**

**Teste** (`tamanho_json.py`, GTFS de 30/11/2026, JSON sem espaços e em UTF-8):
- Para cada combinação (rota, sentido, shape), uma viagem representativa: 1.142 padrões distintos, que somam 65.322 paradas.
- `pontos`: `[id, nome, lat, lon]` com 5 casas decimais, só os pontos usados (9.828 de 9.925).
- `padroes`: `{r: route_short_name, d: direction_id, s: [índices dos pontos], m: [distância em metros, inteiro]}`.
- `linhas_bdlinha`: `NL → [linha, nome]` (a tabela inteira, 2.771 linhas).

| Parte | Tamanho | gzip |
|---|---|---|
| pontos | 562 KB | 163 KB |
| linhas (bdlinha inteira) | 132 KB | 34 KB |
| padrões (sequência + distância) | 686 KB | 257 KB |
| rotas (nome curto + nome longo) | 15 KB | 5 KB |
| **Total** | **1,36 MB** | **458 KB** |

**Conclusão:** cabe com folga. Ainda dá para cortar mais filtrando só a agência convencional, só as sublinhas que existem na bdlinha e só as `NL` sem `9999`. **Os shapes não são necessários** porque a conta usa o `DT`. Se um dia forem (ex.: projetar a posição), os 1.144 shapes têm 257.592 pontos, cerca de 3,4 MB sem simplificar. Isso estoura a meta e exigiria simplificação (Douglas-Peucker).

Se a velocidade de reserva "tabela de horários do GTFS" (§4, opção 2) entrar, ela pede tempos por trecho e faixa horária. Isso não foi medido aqui; uma tabela por padrão × poucas faixas deve somar algumas centenas de KB.

---

## Decisões necessárias

> **Decididas em 01/12/2026:** as três recomendações abaixo foram aceitas. O algoritmo do tempo de chegada (velocidade e calibração) vai ser escolhido por backtest com várias linhas, em `docs/algoritmo-eta.md`.

### Decisão 1 — calibrar o `DT` contra o `shape_dist_traveled`
O plano diz que a distância do ponto vem do `shape_dist_traveled` e a do ônibus vem do `DT`. Isso confere, mas o `DT` fica em média **2,4% abaixo** do GTFS (mediana 0,976). Usando os dois direto, o erro mediano é de 260 m (p90 750 m), e sempre do mesmo lado: o ônibus parece mais longe, e a previsão chega atrasada. Para um ponto a 20 km do início da rota, são cerca de 480 m, quase 2 min a 15 km/h.

**Recomendação:** manter a conta do plano, mas no script de dados gravar a distância de cada ponto já multiplicada por um fator de calibração: global (0,976) ou, melhor, por padrão, medido com algumas coletas do feed no build. Calibrado, o erro mediano cai para 84 m (80% < 300 m). Conferir na etapa 5 contra o SIU Mobile.

### Decisão 2 — vigência do GTFS (vence em 31/12/2026)
O `calendar.txt` e o `feed_end_date` do GTFS atual terminam em **31/12/2026**, daqui a 30 dias. Se o script de dados filtrar viagens por data de vigência, a extensão fica sem dados em janeiro.

**Recomendação:** o script de dados ignora `start_date`/`end_date` e usa os padrões (sequência e distância), que não dependem de data. Antes da Release, baixar o GTFS de novo e conferir se a vigência foi estendida.

### Decisão 3 (menor) — o que mostrar para `SV` 0, vazio ou 3, e para rotas de um sentido só
Cerca de 32% dos ônibus do feed estão com `SV` 0, vazio ou 3, quase todos parados. Em 194 rotas só existe `direction_id=0`.

**Recomendação:** considerar só `SV` 1 e 2. Em rota de um sentido só, usar o sentido 0 do GTFS para qualquer `SV`. Na escolha de linha do popup, mostrar as rotas circulares com um sentido só.
