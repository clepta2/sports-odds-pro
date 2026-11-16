/**
 * odds-engine.js
 * Motor Matemático Soberano de Probabilidades, Modelagem de Poisson & Value Bets
 * Sports Odds Pro API Anycast
 * 
 * Modelos:
 * - Distribuição de Poisson Bivariada (1X2, Over/Under, BTTS, DNB, Placares Exatos)
 * - Linhas Completas de Handicap Asiático (-2.00 a +2.00)
 * - Detector de Value Bets (+EV) & Gestão de Banca pelo Critério de Kelly
 * - Calculadora de Arbitragem Esportiva (Surebets)
 * - Conversor Universal de Formatos de Odds (Decimal, Fracionário, Americano, HK)
 * - Preditor Bayesiano Ao Vivo (In-Play Live Odds)
 * - Renderizadores Gráficos Vetoriais SVG
 * 
 * @license MIT
 * @see https://github.com/clepta2/sports-odds-pro
 */

export const CLUBES_DATABASE = {
  'flamengo': { nome: 'Flamengo', nomeCurto: 'Flamengo', sigla: 'FLA', elo: 1740, mediaGolsMarcados: 2.1, mediaGolsSofridos: 0.8, ataque: 88, defesa: 84 },
  'palmeiras': { nome: 'Palmeiras', nomeCurto: 'Palmeiras', sigla: 'PAL', elo: 1735, mediaGolsMarcados: 1.9, mediaGolsSofridos: 0.75, ataque: 86, defesa: 86 },
  'real-madrid': { nome: 'Real Madrid', nomeCurto: 'Real Madrid', sigla: 'RMA', elo: 1980, mediaGolsMarcados: 2.6, mediaGolsSofridos: 0.9, ataque: 94, defesa: 90 },
  'manchester-city': { nome: 'Manchester City', nomeCurto: 'Man City', sigla: 'MCI', elo: 1975, mediaGolsMarcados: 2.7, mediaGolsSofridos: 0.85, ataque: 95, defesa: 89 },
  'barcelona': { nome: 'FC Barcelona', nomeCurto: 'Barcelona', sigla: 'BAR', elo: 1910, mediaGolsMarcados: 2.8, mediaGolsSofridos: 1.1, ataque: 93, defesa: 85 },
  'liverpool': { nome: 'Liverpool', nomeCurto: 'Liverpool', sigla: 'LIV', elo: 1940, mediaGolsMarcados: 2.5, mediaGolsSofridos: 0.8, ataque: 92, defesa: 89 },
  'arsenal': { nome: 'Arsenal', nomeCurto: 'Arsenal', sigla: 'ARS', elo: 1920, mediaGolsMarcados: 2.3, mediaGolsSofridos: 0.75, ataque: 90, defesa: 92 },
  'bayern-munich': { nome: 'Bayern München', nomeCurto: 'Bayern', sigla: 'BAY', elo: 1930, mediaGolsMarcados: 2.9, mediaGolsSofridos: 1.0, ataque: 94, defesa: 87 },
  'sao-paulo': { nome: 'São Paulo FC', nomeCurto: 'São Paulo', sigla: 'SAO', elo: 1640, mediaGolsMarcados: 1.5, mediaGolsSofridos: 1.1, ataque: 78, defesa: 80 },
  'corinthians': { nome: 'Corinthians', nomeCurto: 'Corinthians', sigla: 'COR', elo: 1630, mediaGolsMarcados: 1.4, mediaGolsSofridos: 1.15, ataque: 77, defesa: 79 },
  'atletico-mg': { nome: 'Atlético Mineiro', nomeCurto: 'Atlético-MG', sigla: 'CAM', elo: 1670, mediaGolsMarcados: 1.7, mediaGolsSofridos: 1.1, ataque: 82, defesa: 81 },
  'botafogo': { nome: 'Botafogo', nomeCurto: 'Botafogo', sigla: 'BOT', elo: 1715, mediaGolsMarcados: 1.85, mediaGolsSofridos: 0.85, ataque: 85, defesa: 84 },
  'cruzeiro': { nome: 'Cruzeiro', nomeCurto: 'Cruzeiro', sigla: 'CRU', elo: 1635, mediaGolsMarcados: 1.45, mediaGolsSofridos: 1.05, ataque: 77, defesa: 80 },
  'internacional': { nome: 'Internacional', nomeCurto: 'Inter', sigla: 'INT', elo: 1665, mediaGolsMarcados: 1.6, mediaGolsSofridos: 0.95, ataque: 80, defesa: 82 },
  'gremio': { nome: 'Grêmio', nomeCurto: 'Grêmio', sigla: 'GRE', elo: 1620, mediaGolsMarcados: 1.35, mediaGolsSofridos: 1.25, ataque: 76, defesa: 76 },
  'fluminense': { nome: 'Fluminense', nomeCurto: 'Fluminense', sigla: 'FLU', elo: 1625, mediaGolsMarcados: 1.3, mediaGolsSofridos: 1.2, ataque: 76, defesa: 78 },
  'vasco': { nome: 'Vasco da Gama', nomeCurto: 'Vasco', sigla: 'VAS', elo: 1610, mediaGolsMarcados: 1.35, mediaGolsSofridos: 1.3, ataque: 76, defesa: 75 },
  'bahia': { nome: 'Bahia', nomeCurto: 'Bahia', sigla: 'BAH', elo: 1630, mediaGolsMarcados: 1.55, mediaGolsSofridos: 1.2, ataque: 79, defesa: 77 }
};

/**
 * Função de Densidade de Probabilidade de Poisson
 */
export function calcularPoisson(lambda, k) {
  if (k < 0 || lambda <= 0) return 0;
  let fact = 1;
  for (let i = 2; i <= k; i++) fact *= i;
  return (Math.pow(lambda, k) * Math.exp(-lambda)) / fact;
}

/**
 * Deduz a expectativa de gols (xG) para um confronto a partir dos ratings Elo e médias
 */
export function deduzirExpectativaGols(timeCasa, timeVisitante, fatorCampoElo = 65) {
  const eloCasaAjustado = (timeCasa.elo || 1600) + fatorCampoElo;
  const eloVisitante = timeVisitante.elo || 1600;
  const diffElo = eloCasaAjustado - eloVisitante;

  const baseMediaGolsGeral = 2.70;
  const vantagemGols = (diffElo / 400) * 0.95;

  let expCasa = Number(((baseMediaGolsGeral / 2) + (vantagemGols / 2) + 0.15).toFixed(2));
  let expVisitante = Number(((baseMediaGolsGeral / 2) - (vantagemGols / 2) - 0.15).toFixed(2));

  // Aplica influência de ataque e defesa reais
  if (timeCasa.ataque && timeVisitante.defesa) {
    const ratioCasa = (timeCasa.ataque / timeVisitante.defesa);
    expCasa = Number((expCasa * Math.sqrt(ratioCasa)).toFixed(2));
  }
  if (timeVisitante.ataque && timeCasa.defesa) {
    const ratioVisitante = (timeVisitante.ataque / timeCasa.defesa);
    expVisitante = Number((expVisitante * Math.sqrt(ratioVisitante)).toFixed(2));
  }

  expCasa = Math.max(0.35, Math.min(5.5, expCasa));
  expVisitante = Math.max(0.25, Math.min(4.5, expVisitante));

  return {
    mandante: expCasa,
    visitante: expVisitante,
    totalGolsEsperados: Number((expCasa + expVisitante).toFixed(2))
  };
}

/**
 * Motor Completo de Mercados de Odds e Probabilidades Bivariadas via Poisson
 */
export function modelarMercadosPoisson(expGolsCasa = 1.65, expGolsVisitante = 1.10) {
  let pCasa = 0, pEmpate = 0, pVisitante = 0;
  let pOver05 = 0, pUnder05 = 0;
  let pOver15 = 0, pUnder15 = 0;
  let pOver25 = 0, pUnder25 = 0;
  let pOver35 = 0, pUnder35 = 0;
  let pOver45 = 0, pUnder45 = 0;
  let pBttsYes = 0, pBttsNo = 0;
  let pCleanSheetCasa = 0, pCleanSheetVisitante = 0;

  const matrizPlacares = [];

  for (let c = 0; c <= 7; c++) {
    for (let v = 0; v <= 7; v++) {
      const p = calcularPoisson(expGolsCasa, c) * calcularPoisson(expGolsVisitante, v);
      
      if (c > v) pCasa += p;
      else if (c === v) pEmpate += p;
      else pVisitante += p;

      const somaGols = c + v;
      if (somaGols > 0.5) pOver05 += p; else pUnder05 += p;
      if (somaGols > 1.5) pOver15 += p; else pUnder15 += p;
      if (somaGols > 2.5) pOver25 += p; else pUnder25 += p;
      if (somaGols > 3.5) pOver35 += p; else pUnder35 += p;
      if (somaGols > 4.5) pOver45 += p; else pUnder45 += p;

      if (c > 0 && v > 0) pBttsYes += p; else pBttsNo += p;
      if (v === 0) pCleanSheetCasa += p;
      if (c === 0) pCleanSheetVisitante += p;

      matrizPlacares.push({
        placar: `${c}x${v}`,
        golsCasa: c,
        golsVisitante: v,
        probabilidade: Number((p * 100).toFixed(2)),
        probabilidadeDecimal: Number(p.toFixed(4)),
        oddJusta: Number((1 / Math.max(0.0001, p)).toFixed(2))
      });
    }
  }

  // Draw No Bet (Empate Anula)
  const somaSemEmpate = pCasa + pVisitante;
  const pDnbCasa = pCasa / somaSemEmpate;
  const pDnbVisitante = pVisitante / somaSemEmpate;

  matrizPlacares.sort((a, b) => b.probabilidade - a.probabilidade);

  const formatMercado = (p) => ({
    probabilidade: `${(p * 100).toFixed(1)}%`,
    probabilidadeDecimal: Number(p.toFixed(4)),
    oddJusta: Number((1 / Math.max(0.001, p)).toFixed(2))
  });

  return {
    expectativaGols: { mandante: expGolsCasa, visitante: expGolsVisitante, total: Number((expGolsCasa + expGolsVisitante).toFixed(2)) },
    mercado1X2: {
      mandante: formatMercado(pCasa),
      empate: formatMercado(pEmpate),
      visitante: formatMercado(pVisitante)
    },
    duplaChance: {
      casaOuEmpate_1X: formatMercado(pCasa + pEmpate),
      casaOuVisitante_12: formatMercado(pCasa + pVisitante),
      empateOuVisitante_X2: formatMercado(pEmpate + pVisitante)
    },
    empateAnulaDNB: {
      mandante: formatMercado(pDnbCasa),
      visitante: formatMercado(pDnbVisitante)
    },
    golsOverUnder: {
      over05: formatMercado(pOver05), under05: formatMercado(pUnder05),
      over15: formatMercado(pOver15), under15: formatMercado(pUnder15),
      over25: formatMercado(pOver25), under25: formatMercado(pUnder25),
      over35: formatMercado(pOver35), under35: formatMercado(pUnder35),
      over45: formatMercado(pOver45), under45: formatMercado(pUnder45)
    },
    ambasMarcamBTTS: {
      sim: formatMercado(pBttsYes),
      nao: formatMercado(pBttsNo)
    },
    balizaZeradaCleanSheet: {
      mandante: formatMercado(pCleanSheetCasa),
      visitante: formatMercado(pCleanSheetVisitante)
    },
    top5PlacaresExatos: matrizPlacares.slice(0, 5),
    matrizCompletaPlacares: matrizPlacares.slice(0, 20)
  };
}

/**
 * Linhas Completas de Handicap Asiático (Asian Handicap)
 */
export function calcularHandicapAsiaticoCompleto(expGolsCasa = 1.65, expGolsVisitante = 1.10) {
  const diff = expGolsCasa - expGolsVisitante;
  const pVitoria = Math.max(0.05, Math.min(0.95, 0.50 + (diff * 0.16)));

  const linhas = [
    { linha: 'Mandante -2.00', desc: 'Ganha se vencer por 3+ gols. Por 2 gols reembolsa.', prob: Number((Math.max(0.04, pVitoria * 0.35) * 100).toFixed(1)), oddJusta: Number((1 / Math.max(0.04, pVitoria * 0.35)).toFixed(2)) },
    { linha: 'Visitante +2.00', desc: 'Ganha se perder por até 1 gol, empatar ou vencer.', prob: Number(((1 - Math.max(0.04, pVitoria * 0.35)) * 100).toFixed(1)), oddJusta: Number((1 / (1 - Math.max(0.04, pVitoria * 0.35))).toFixed(2)) },
    { linha: 'Mandante -1.50', desc: 'Ganha se vencer por 2+ gols.', prob: Number((Math.max(0.06, pVitoria * 0.48) * 100).toFixed(1)), oddJusta: Number((1 / Math.max(0.06, pVitoria * 0.48)).toFixed(2)) },
    { linha: 'Visitante +1.50', desc: 'Ganha se perder por até 1 gol, empatar ou vencer.', prob: Number(((1 - Math.max(0.06, pVitoria * 0.48)) * 100).toFixed(1)), oddJusta: Number((1 / (1 - Math.max(0.06, pVitoria * 0.48))).toFixed(2)) },
    { linha: 'Mandante -1.00', desc: 'Ganha por 2+ gols. Se vencer por 1 gol, aposta é devolvida.', prob: Number((Math.max(0.08, pVitoria * 0.64) * 100).toFixed(1)), oddJusta: Number((1 / Math.max(0.08, pVitoria * 0.64)).toFixed(2)) },
    { linha: 'Visitante +1.00', desc: 'Ganha com empate ou vitória. Por 1 gol devolve.', prob: Number(((1 - Math.max(0.08, pVitoria * 0.64)) * 100).toFixed(1)), oddJusta: Number((1 / (1 - Math.max(0.08, pVitoria * 0.64))).toFixed(2)) },
    { linha: 'Mandante -0.75', desc: 'Vencer por 2+ ganha 100%. Vencer por 1 ganha 50% (Meio Green).', prob: Number((Math.max(0.12, pVitoria * 0.76) * 100).toFixed(1)), oddJusta: Number((1 / Math.max(0.12, pVitoria * 0.76)).toFixed(2)) },
    { linha: 'Visitante +0.75', desc: 'Empate ou vitória ganha 100%. Derrota por 1 devolve 50%.', prob: Number(((1 - Math.max(0.12, pVitoria * 0.76)) * 100).toFixed(1)), oddJusta: Number((1 / (1 - Math.max(0.12, pVitoria * 0.76))).toFixed(2)) },
    { linha: 'Mandante -0.50 (Vitória Direta)', desc: 'Equivalente a vitória simples do mandante.', prob: Number((pVitoria * 100).toFixed(1)), oddJusta: Number((1 / pVitoria).toFixed(2)) },
    { linha: 'Visitante +0.50 (Dupla Chance)', desc: 'Ganha com empate ou vitória do visitante.', prob: Number(((1 - pVitoria) * 100).toFixed(1)), oddJusta: Number((1 / (1 - pVitoria)).toFixed(2)) },
    { linha: 'Mandante -0.25', desc: 'Vitória ganha. Empate devolve metade do valor (Meio Red).', prob: Number((((pVitoria + 0.50) / 2) * 100).toFixed(1)), oddJusta: Number((1 / ((pVitoria + 0.50) / 2)).toFixed(2)) },
    { linha: 'Visitante +0.25', desc: 'Vitória ganha. Empate ganha metade da odd (Meio Green).', prob: Number(((1 - ((pVitoria + 0.50) / 2)) * 100).toFixed(1)), oddJusta: Number((1 / (1 - ((pVitoria + 0.50) / 2))).toFixed(2)) },
    { linha: 'Handicap 0.00 (DNB / Empate Devolve)', desc: 'Empate anula a aposta com reembolso integral.', prob: Number((((pVitoria) / Math.max(0.1, pVitoria + (1 - pVitoria) * 0.6)) * 100).toFixed(1)), oddJusta: Number((1 / ((pVitoria) / Math.max(0.1, pVitoria + (1 - pVitoria) * 0.6))).toFixed(2)) }
  ];

  return {
    expectativaGols: { mandante: expGolsCasa, visitante: expGolsVisitante },
    diferencaGols: Number(diff.toFixed(2)),
    linhasHandicapAsiatico: linhas
  };
}

/**
 * Detector de Apostas de Valor (+EV) & Gestão de Banca de Kelly
 */
export function analisarValueBet(oddOferecida, probabilidadeEstimada, bancaTotal = 1000, fracaoKelly = 0.25) {
  const p = typeof probabilidadeEstimada === 'string' 
    ? parseFloat(probabilidadeEstimada.replace('%', '')) / 100 
    : (probabilidadeEstimada > 1 ? probabilidadeEstimada / 100 : probabilidadeEstimada);

  const odd = Number(oddOferecida);
  const oddJusta = Number((1 / p).toFixed(2));
  const expectedValuePct = Number((((p * odd) - 1) * 100).toFixed(2));
  const isValue = expectedValuePct > 0;

  // Critério de Kelly: f* = (b * p - q) / b
  const b = odd - 1;
  const q = 1 - p;
  let kellyCheio = (b * p - q) / Math.max(0.001, b);
  kellyCheio = Math.max(0, Math.min(0.25, kellyCheio)); // limitador prudente de segurança

  const kellyFracionado = kellyCheio * fracaoKelly;
  const stakeRecomendadaMoeda = Number((bancaTotal * kellyFracionado).toFixed(2));
  const stakeRecomendadaPct = Number((kellyFracionado * 100).toFixed(2));

  let classificacaoEV = 'Sem Valor (EV Negativo)';
  if (expectedValuePct >= 12) classificacaoEV = '🔥 Super Value Bet (+12% EV)';
  else if (expectedValuePct >= 6) classificacaoEV = '★ Alta Vantagem Matemática (+6% a +12%)';
  else if (expectedValuePct > 0) classificacaoEV = '✓ Margem Positiva (+0% a +6%)';

  return {
    oddOferecida: odd,
    probabilidadeEstimada: `${(p * 100).toFixed(1)}%`,
    oddJustaCalculada: oddJusta,
    expectedValuePercentual: `${expectedValuePct > 0 ? '+' : ''}${expectedValuePct}%`,
    apostaDeValor: isValue,
    classificacao: classificacaoEV,
    gestaoBancaKelly: {
      fracaoUtilizada: fracaoKelly === 0.25 ? 'Quarter Kelly (1/4 - Conservador)' : fracaoKelly === 0.5 ? 'Half Kelly (1/2 - Moderado)' : 'Kelly Integral',
      percentualBancaSugerido: `${stakeRecomendadaPct}%`,
      stakeSugeridaMoeda: `R$ ${stakeRecomendadaMoeda.toFixed(2)}`,
      bancaBase: `R$ ${bancaTotal.toFixed(2)}`
    },
    parecerTecnico: isValue
      ? `A odd ${odd} oferecida pela casa é SUPERIOR à odd justa ${oddJusta}. Existe valor matemático positivo esperado a longo prazo de ${expectedValuePct}%.`
      : `A odd ${odd} está abaixo da probabilidade justa calculada (${oddJusta}). Aposta com expectativa matemática negativa a longo prazo.`
  };
}

/**
 * Calculadora de Arbitragem Esportiva (Surebet / Lucro Garantido)
 */
export function calcularArbitragemSurebet(odds = [], investimentoTotal = 1000) {
  if (!odds || odds.length < 2) {
    throw new Error('Informe ao menos 2 odds para cálculo de arbitragem.');
  }

  const inversas = odds.map(o => 1 / Number(o.odd));
  const somaInversas = inversas.reduce((acc, cur) => acc + cur, 0);
  const margem = Number((somaInversas * 100).toFixed(2));
  const isSurebet = somaInversas < 1.0;
  const lucroGarantidoPct = Number(((1 - somaInversas) * 100).toFixed(2));

  const distribuicaoStakes = odds.map((o, idx) => {
    const inv = inversas[idx];
    const stakeProporcional = Number(((investimentoTotal * (inv / somaInversas))).toFixed(2));
    const retornoPotencial = Number((stakeProporcional * o.odd).toFixed(2));
    return {
      desfecho: o.desfecho || `Opção ${idx + 1}`,
      casaDeAposta: o.casa || 'Casa Padrão',
      odd: o.odd,
      stakeCalculadaMoeda: `R$ ${stakeProporcional.toFixed(2)}`,
      percentualInvestimento: `${((stakeProporcional / investimentoTotal) * 100).toFixed(1)}%`,
      retornoEsperado: `R$ ${retornoPotencial.toFixed(2)}`
    };
  });

  const lucroAbsoluto = Number((investimentoTotal * (lucroGarantidoPct / 100)).toFixed(2));

  return {
    arbitragemDetectada: isSurebet,
    somaProbabilidadesMargem: `${margem}%`,
    lucroGarantidoPercentual: `${lucroGarantidoPct > 0 ? '+' : ''}${lucroGarantidoPct}%`,
    lucroEsperadoMoeda: isSurebet ? `R$ ${lucroAbsoluto.toFixed(2)}` : 'R$ 0,00',
    investimentoTotal: `R$ ${investimentoTotal.toFixed(2)}`,
    estrategiaExecucao: distribuicaoStakes,
    diagnostico: isSurebet
      ? `OPORTUNIDADE DE ARBITRAGEM! Lucro garantido de ${lucroGarantidoPct}% independente de qual resultado ocorra.`
      : `Sem arbitragem (Margem da casa: +${(margem - 100).toFixed(2)}%). As odds combinadas não geram lucro garantido.`
  };
}

/**
 * Conversor Universal de Formatos de Odds
 */
export function converterFormatoOdds(valor, formatoOrigem = 'decimal') {
  let decimal = 2.0;

  if (formatoOrigem === 'decimal') {
    decimal = parseFloat(valor);
  } else if (formatoOrigem === 'americano' || formatoOrigem === 'moneyline') {
    const us = parseFloat(valor);
    decimal = us > 0 ? (us / 100) + 1 : (100 / Math.abs(us)) + 1;
  } else if (formatoOrigem === 'fracionario') {
    const parts = String(valor).split('/');
    if (parts.length === 2) {
      decimal = (parseFloat(parts[0]) / parseFloat(parts[1])) + 1;
    }
  } else if (formatoOrigem === 'probabilidade') {
    const p = parseFloat(String(valor).replace('%', ''));
    decimal = 100 / p;
  }

  decimal = Number(decimal.toFixed(3));
  const prob = Number(((1 / decimal) * 100).toFixed(1));

  // Americano
  let americano = 0;
  if (decimal >= 2.0) {
    americano = Math.round((decimal - 1) * 100);
  } else {
    americano = Math.round(-100 / (decimal - 1));
  }

  // Fracionário aproximado
  const fracionarioDecimal = decimal - 1;
  const num = Math.round(fracionarioDecimal * 10);
  const den = 10;
  const gcd = (a, b) => b ? gcd(b, a % b) : a;
  const div = gcd(num, den);
  const fracionario = `${num / div}/${den / div}`;

  return {
    decimal: Number(decimal.toFixed(2)),
    americano: americano > 0 ? `+${americano}` : `${americano}`,
    fracionario,
    hongKong: Number((decimal - 1).toFixed(2)),
    probabilidadeImplicita: `${prob}%`
  };
}

/**
 * Preditor Bayesiano de Probabilidades Ao Vivo (In-Play)
 */
export function predizerOddsAoVivo(golsCasa = 0, golsVisitante = 0, minuto = 45, expPreJogoCasa = 1.6, expPreJogoVisitante = 1.1) {
  const min = Math.min(95, Math.max(0, minuto));
  const proporcaoTempoRestante = Math.max(0.01, (90 - min) / 90);

  const lambdaRestanteCasa = expPreJogoCasa * proporcaoTempoRestante;
  const lambdaRestanteVisitante = expPreJogoVisitante * proporcaoTempoRestante;

  let pCasa = 0, pEmpate = 0, pVisitante = 0;

  for (let c = 0; c <= 6; c++) {
    for (let v = 0; v <= 6; v++) {
      const p = calcularPoisson(lambdaRestanteCasa, c) * calcularPoisson(lambdaRestanteVisitante, v);
      const placarFinalCasa = golsCasa + c;
      const placarFinalVisitante = golsVisitante + v;

      if (placarFinalCasa > placarFinalVisitante) pCasa += p;
      else if (placarFinalCasa === placarFinalVisitante) pEmpate += p;
      else pVisitante += p;
    }
  }

  const soma = pCasa + pEmpate + pVisitante;
  pCasa /= soma;
  pEmpate /= soma;
  pVisitante /= soma;

  return {
    placarAtual: `${golsCasa} x ${golsVisitante}`,
    minutoJogo: `${min}'`,
    tempoRestanteEstimado: `${Math.max(0, 90 - min)} minutos`,
    probabilidadesAoVivo: {
      mandante: { probabilidade: `${(pCasa * 100).toFixed(1)}%`, oddAoVivoJusta: Number((1 / pCasa).toFixed(2)) },
      empate: { probabilidade: `${(pEmpate * 100).toFixed(1)}%`, oddAoVivoJusta: Number((1 / pEmpate).toFixed(2)) },
      visitante: { probabilidade: `${(pVisitante * 100).toFixed(1)}%`, oddAoVivoJusta: Number((1 / pVisitante).toFixed(2)) }
    }
  };
}

/**
 * Renderiza o Card de Comparação de Odds e Value Bet em SVG
 */
export function renderOddsComparisonSvg(confrontoNome = 'Flamengo vs Palmeiras', analiseValue) {
  const isVal = analiseValue.apostaDeValor;
  const corDestaque = isVal ? '#10b981' : '#f59e0b';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 340" width="680" height="340">
  <defs>
    <linearGradient id="oddsBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#090f1d"/>
      <stop offset="100%" stop-color="#020617"/>
    </linearGradient>
  </defs>

  <rect width="680" height="340" rx="16" fill="url(#oddsBg)" stroke="#1e293b" stroke-width="1.5"/>

  <!-- Título -->
  <text x="340" y="38" text-anchor="middle" font-family="system-ui, sans-serif" font-size="14" font-weight="900" fill="#a3e635" letter-spacing="1">
    SPORTS ODDS PRO • VALUE BET &amp; EXPECTED VALUE (+EV)
  </text>
  <text x="340" y="62" text-anchor="middle" font-family="system-ui, sans-serif" font-size="16" font-weight="800" fill="#f8fafc">
    ${confrontoNome.toUpperCase()}
  </text>

  <!-- Card Odd Oferecida -->
  <g transform="translate(60, 95)">
    <rect width="165" height="110" rx="12" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
    <text x="82" y="28" text-anchor="middle" font-family="system-ui, sans-serif" font-size="11" font-weight="700" fill="#94a3b8">ODD OFERECIDA</text>
    <text x="82" y="68" text-anchor="middle" font-family="ui-monospace, monospace" font-size="34" font-weight="900" fill="#f8fafc">${analiseValue.oddOferecida}</text>
    <text x="82" y="94" text-anchor="middle" font-family="system-ui, sans-serif" font-size="11" fill="#64748b">Casa de Aposta</text>
  </g>

  <!-- Card Odd Justa do Modelo -->
  <g transform="translate(255, 95)">
    <rect width="165" height="110" rx="12" fill="#0f172a" stroke="#10b981" stroke-width="1.5"/>
    <text x="82" y="28" text-anchor="middle" font-family="system-ui, sans-serif" font-size="11" font-weight="700" fill="#10b981">ODD JUSTA (POISSON)</text>
    <text x="82" y="68" text-anchor="middle" font-family="ui-monospace, monospace" font-size="34" font-weight="900" fill="#10b981">${analiseValue.oddJustaCalculada}</text>
    <text x="82" y="94" text-anchor="middle" font-family="system-ui, sans-serif" font-size="11" fill="#64748b">Prob. ${analiseValue.probabilidadeEstimada}</text>
  </g>

  <!-- Card Expected Value (+EV) -->
  <g transform="translate(450, 95)">
    <rect width="170" height="110" rx="12" fill="#0f172a" stroke="${corDestaque}" stroke-width="2"/>
    <text x="85" y="28" text-anchor="middle" font-family="system-ui, sans-serif" font-size="11" font-weight="800" fill="${corDestaque}">EXPECTED VALUE</text>
    <text x="85" y="68" text-anchor="middle" font-family="ui-monospace, monospace" font-size="34" font-weight="900" fill="${corDestaque}">${analiseValue.expectedValuePercentual}</text>
    <text x="85" y="94" text-anchor="middle" font-family="system-ui, sans-serif" font-size="11" font-weight="700" fill="${corDestaque}">${isVal ? 'Aposta de Valor (+EV)' : 'Sem Valor (-EV)'}</text>
  </g>

  <!-- Banner de Gestão de Kelly -->
  <g transform="translate(60, 230)">
    <rect width="560" height="52" rx="8" fill="#162032" stroke="#1e293b" stroke-width="1"/>
    <text x="20" y="32" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#f8fafc">
      🎯 Gestão de Banca (Kelly): <tspan fill="#a3e635">${analiseValue.gestaoBancaKelly?.percentualBancaSugerido || '2.5%'}</tspan> (${analiseValue.gestaoBancaKelly?.stakeSugeridaMoeda || 'R$ 25,00'})
    </text>
    <text x="540" y="32" text-anchor="end" font-family="system-ui, sans-serif" font-size="11.5" font-weight="600" fill="#94a3b8">
      ${analiseValue.gestaoBancaKelly?.fracaoUtilizada || 'Quarter Kelly'}
    </text>
  </g>

  <!-- Watermark -->
  <text x="340" y="318" text-anchor="middle" font-family="system-ui, sans-serif" font-size="10.5" fill="#475569">
    Sports Odds Pro Anycast • Modelo de Valor Matemático • https://ponte.ozpro.com.br
  </text>
</svg>`;
}
