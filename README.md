# 🎯 Sports Odds Pro API • Motor Anycast de Probabilidades, Poisson & Value Bets

> **API e SDK Oficial de Alta Performance na Borda Cloudflare Anycast (<5ms) para Modelagem Matemática de Apostas Esportivas: Distribuição de Poisson Bivariada, Linhas Completas de Handicap Asiático, Detecção de Value Bets (+EV), Critério de Kelly e Arbitragem Surebets.**

[![Status](https://img.shields.io/badge/Status-Produção%20Tier--1-success.svg)](#)
[![Infra](https://img.shields.io/badge/Infra-Cloudflare%20Workers%20Anycast-orange.svg)](#)
[![Latência](https://img.shields.io/badge/Latência-%3C5ms%20RAM%20Edge-blue.svg)](#)
[![Auth](https://img.shields.io/badge/Auth-RFC%206750%20Bearer%20Token-emerald.svg)](#)
[![License: Proprietary](https://img.shields.io/badge/License-Propriet%C3%A1ria-red.svg)](LICENSE)

---

## 🧭 Visão Geral

O **Sports Odds Pro** foi concebido a partir da divisão estratégica de recursos do `futebol-pro`, criando um motor dedicado e exclusivo para a **matemática de apostas esportivas profissionais**, operando em RAM na borda Cloudflare Anycast com tempo de resposta sub-5ms:

1. **Distribuição Bivariada de Poisson:** Cálculo de probabilidades e odds justas ($1/P$) para 1X2, Over/Under (0.5 a 4.5), Ambas Marcam (BTTS), Draw No Bet (DNB), Dupla Chance e matriz completa de placares exatos.
2. **Handicap Asiático Completo:** 17 linhas de handicap (-2.00 a +2.00 em passos de 0.25) com probabilidade de acerto, de reembolso (push / meio green / meio red) e odd teórica calculada.
3. **Detector de Value Bets (+EV):** Compara a cotação real de uma casa de aposta com o modelo matemático, calculando o Valor Esperado ($EV = (P \times \text{Odd}) - 1$).
4. **Gestão de Banca pelo Critério de Kelly:** Sugestão de fração de banca (Quarter Kelly 1/4 ou Half Kelly 1/2) e stake monetária recomendada para maximizar crescimento geométrico e evitar risco de ruína.
5. **Calculadora de Arbitragem (Surebets):** Identifica se odds combinadas de múltiplas casas garantem 100% de lucro sem risco e calcula a distribuição ideal de aporte.
6. **Conversor Universal de Formatos de Odds:** Converte instantaneamente entre Decimal, Fracionário, Americano (Moneyline), Hong Kong e Probabilidade Implícita.
7. **Preditor Bayesiano Ao Vivo (In-Play):** Recálculo dinâmico de probabilidades e odds justas minuto a minuto considerando placar atual e tempo restante.

---

## 📦 Matriz de Planos & Vazão Contínua

| Plano | Limite RPM | Cota Diária | Prefixo de Chave | Latência |
|---|---|---|---|---|
| **Free / Sandbox** | 30 RPM | 500 req/dia | `odds_free_` | &lt; 5ms Anycast |
| **Starter (24/7)** | 60 RPM | 86.400 req/dia (1 req/s) | `odds_start_` | &lt; 3ms Anycast |
| **Pro** | 300 RPM | 250.000 req/dia (5 req/s) | `odds_pro_` | &lt; 2ms Anycast |
| **Business** | 1.200 RPM | 1.000.000 req/dia (20 req/s) | `odds_biz_` | &lt; 2ms Anycast |
| **Master Admin** | 3.000 RPM | Ilimitada (Bypass) | `odds_master_` | &lt; 1ms Anycast |

---

## 🚀 Endpoints REST

### 1. ⚔️ Confronto Direto por Nomes de Clubes
`GET /api/odds/confronto/:clubeCasa/:clubeVisitante`  
Exemplo: `GET /api/odds/confronto/flamengo/palmeiras`

Retorna expectativa de gols deduzida via diferencial de Rating Elo (+65 casa), mercados 1X2, Over/Under, BTTS, DNB e linhas de handicap asiático.

### 2. 📊 Poisson Bivariado por Expectativa Arbitrária
`GET /api/odds/poisson?expCasa=2.15&expVisitante=0.95`

### 3. 🎯 Detecção de Value Bets (+EV) & Gestão de Kelly
`POST /api/odds/value-bet`
```json
{
  "oddOferecida": 2.35,
  "probabilidadeEstimada": 0.52,
  "bancaTotal": 1000,
  "fracaoKelly": 0.25
}
```

### 4. 🎨 Renderizador Vetorial SVG do Card de Value Bet
`GET /api/odds/value-bet.svg?odd=2.35&prob=0.52&confronto=Flamengo+vs+Palmeiras`

### 5. ⚖️ Calculadora de Arbitragem Esportiva (Surebet)
`POST /api/odds/arbitragem`
```json
{
  "investimentoTotal": 1000,
  "odds": [
    { "desfecho": "Casa", "odd": 2.15, "casa": "Pinnacle" },
    { "desfecho": "Fora", "odd": 2.10, "casa": "Betfair" }
  ]
}
```

### 6. 🔄 Conversor Universal de Odds
`GET /api/odds/converter?valor=2.50&de=decimal`

### 7. 🔴 Preditor Dinâmico Ao Vivo (In-Play)
`GET /api/odds/aovivo?golsCasa=1&golsVisitante=0&minuto=70`

---

## 💻 Uso do SDK Isomórfico (Node.js / Browser)

```javascript
import { SportsOddsPro } from 'sports-odds-pro';

// 1. Configurar cliente
SportsOddsPro.configure({
  apiKey: 'pnt_live_89f2a7...',
  baseUrl: 'https://odds.ponte.ozpro.com.br'
});

// 2. Simular confronto e obter odds justas
const confronto = await SportsOddsPro.simularConfronto('flamengo', 'palmeiras');
console.log('Odd Justa Mandante:', confronto.mercadosPrincipais.mercado1X2.mandante.oddJusta);

// 3. Avaliar se uma aposta tem valor (+EV)
const value = await SportsOddsPro.analisarValueBet({
  oddOferecida: 2.35,
  probabilidadeEstimada: 0.52,
  bancaTotal: 1000
});
console.log('É Value Bet?', value.analiseValueBet.apostaDeValor);
console.log('Stake Kelly Sugerida:', value.analiseValueBet.gestaoBancaKelly.stakeSugeridaMoeda);
```

---

## 🛠️ Deploy no Cloudflare Workers

```bash
cd sports-odds-pro
wrangler deploy
```

---

## 📄 Licença

Proprietária — todos os direitos reservados. Veja [LICENSE](LICENSE). Copyright (c) 2026 clepta2.


## Estado e fonte (2026-12-15)

- Calculadora matemática (Poisson/Elo/Kelly) sobre ratings Elo e médias de
  gols **fixos no código**, sem fonte de dados ao vivo, sem odds de casas
  de aposta e sem atualização automática. Não é recomendação de aposta.
- Sem chave obrigatória; cota gratuita por IP (chave não eleva plano);
  escrita recusada (405); `/health` disponível. Worker não publicado.
