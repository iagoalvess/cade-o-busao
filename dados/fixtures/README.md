# Recortes reais do feed para testes

Leituras reais do feed da PBH, coletadas em 01/12/2026, uma a cada 30 s: a rodada 1 do backtest (meio-dia, 12:32–14:47) e, no `some-antes-de-chegar.json`, a rodada 2 (pico, 16:55–19:10); o método está em [`docs/algoritmo-eta.md`](../../docs/algoritmo-eta.md). Cada arquivo traz um caso de borda e serve de entrada para os testes do Vitest de `extensao/utils/eta.ts` e `regras.ts`.

| Arquivo | Caso (`docs/backtest-casos.md`) | O que mostra |
|---|---|---|
| `chegada-normal.json` | 4.1 | `5201-03:0` passa por um ponto no meio da rota sem parar muito |
| `parado-no-ponto.json` | 1.1, 1.2 | `1502-01:1` fica ~2 min parado na Av. Amazonas 478. O `DT` cruza a `dist` **antes** de o ônibus chegar, então a regra atual o daria como passado com ele ainda chegando |
| `terminal-dt-zero.json` | 2.1 | `1502-01:1` fica parado no início da viagem com `DT` ≈ 0 e depois sai |
| `ponto-repetido.json` | 3.1 | `717-02:0` passa duas vezes pelo mesmo ponto (índices 8 e 36). `indexOf` só enxerga a 1ª passagem |
| `dt-recua-pouco.json` | 1.3 | O `DT` cai 35 m (2874 → 2839) sem viagem nova. É ruído, e o ônibus não pode "voltar" |
| `dt-recua-muito.json` | 1.3, 2.3 | O `DT` cai de 29506 para 20510 sem voltar ao início. Raro (11 em 440 mil pares de leituras) |
| `dt-preso-no-fim.json` | 2.2 | `1502-01:0` chega ao fim da rota, e o `DT` fica no comprimento total até a próxima viagem |
| `some-antes-de-chegar.json` | 2.4 (pico) | `8208-01:1`, NV 11377, fica fora de 7 respostas completas seguidas (17:21–17:24) a ~950 m do ponto, volta e passa às 17:24:38. É o "sem sinal" do ônibus seguido. Tem também `coletas` |

## Formato (JSON, um caso por arquivo)

```jsonc
{
  "caso": "parado-no-ponto",
  "descricao": "…",
  "veiculo": "31355",                 // NV
  "padrao": {                         // cópia do padrão de extensao/public/dados/bh.json, mais:
    "id": "1502-01:1", "linha": "1502", "sublinha": "1502-01", "sentido": 1, "nl": [66, 3334],
    "fator": 0.976,                   // fator já aplicado em `dist` (bh.json de hoje)
    "fatorProposto": 0.9916,          // fator por padrão de dados/calibracao.json (rodada 1)
    "pontos": ["…"], "dist": [...], "perfis": [...],
    "coords": [[lat, lon], ...]       // coordenadas de cada ponto, na ordem de `pontos`
  },
  "leituras": [                       // só deste veículo, sem HR repetido, em ordem
    ["20261201141401", "31355", 66, 2, 11520, -19.919465, -43.93935, 0]
    //  HR (Brasília),  NV,     NL, SV, DT (m), LT,       LG,        VL
    //  (parado no ponto com DT 188 m além da dist 11332)
  ],
  "esperado": [                       // um item por ponto de interesse
    {
      "indicePonto": 43, "ponto": "14784840", "nomePonto": "Avenida Amazonas 478", "distPonto": 11332,
      "chegadaFisica": "20261201141329",  // 1º instante do GPS (interpolado) a < 35 m do ponto
      "saidaFisica":   "20261201141526",  // último instante a < 35 m
      "menorDistanciaM": 7,
      "dtCruzaDist":   "20261201141304"   // quando o DT cruza dist (bh.json): é o "passou" da regra atual
    }
  ]
}
```

- Os horários estão em `AAAAMMDDhhmmss`, horário de Brasília, como o `HR` do feed. Leia com `lerHorarioFeed`.
- `chegadaFisica` e `saidaFisica` são a verdade de campo: o GPS do ônibus a menos de 35 m do ponto. Um teste da regra "passou" deve dar o ônibus como passado depois de `saidaFisica`, nunca antes de `chegadaFisica`.
- Só no recorte do pico: `coletas` = `[hora da coleta, HR do ônibus nela ou null]`, uma por resposta **completa** do feed (as parciais, caso 2.4, ficam de fora). `null` = o ônibus não veio naquela resposta. A `dist` desse recorte já vem com o fator do padrão juntando as duas rodadas (`fator` 0,9688), sem `fatorProposto`.
- Os arquivos foram gerados por `bt_fixtures.py` e `bt_fixture_semsinal.py` (pico), fora do repositório (caminho em `docs/algoritmo-eta.md`). Tamanho total: ~60 KB.
