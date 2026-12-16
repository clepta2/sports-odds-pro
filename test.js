import { SportsOddsPro } from './sports-odds-pro.js';
import worker from './worker.js';

// Cota e por IP e chave nao eleva plano: cada chamada de teste usa um IP
// proprio, exceto o laco de rate-limit (token *_free_*), que usa IP fixo.
const fetchOriginal = worker.fetch.bind(worker);
let contadorIpTeste = 0;
worker.fetch = (req, env, ctx) => {
  const auth = req.headers.get('Authorization') || '';
  const ip = auth.includes('_free_') ? '198.51.100.10' : `203.0.${Math.floor(++contadorIpTeste / 250)}.${(contadorIpTeste % 250) + 1}`;
  const headers = new Headers(req.headers);
  if (!headers.has('cf-connecting-ip')) headers.set('cf-connecting-ip', ip);
  return fetchOriginal(new Request(req, { headers }), env, ctx);
};

console.log('🧪 Iniciando Bateria de Testes do SportsOddsPro API & SDK Oficial...\n');

let passCount = 0;
let failCount = 0;

function assert(condition, message) {
  if (condition) {
    passCount++;
    console.log(`  ✅ ${message}`);
  } else {
    failCount++;
    console.error(`  ❌ FALHA: ${message}`);
    throw new Error(message);
  }
}

// ─── 1. AUTENTICAÇÃO RFC 6750 & MATRIZ DE PLANOS ───
console.log('--- 1. Padrão de Autenticação RFC 6750 & Resolução de Nível ---');

// 1.1 Anônimo (Free)
const resFree = await worker.fetch(new Request('https://api.test/api/odds/health'), {});
assert(resFree.status === 200, 'Requisição anônima responde HTTP 200');
assert(resFree.headers.get('x-odds-plan') === 'free', 'Requisição anônima recebe plano free');
assert(resFree.headers.get('x-odds-ratelimit-limit') === '30', 'Plano free tem limite de 30 RPM');

// 1.2 Starter
const resStarter = await worker.fetch(new Request('https://api.test/api/odds/health', {
  headers: { 'Authorization': 'Bearer odds_start_live123' }
}), {});
assert(resStarter.headers.get('x-odds-plan') === 'free', 'Token odds_start_ NAO eleva plano (sem chave obrigatoria)');
assert(resStarter.headers.get('x-odds-ratelimit-limit') === '30', 'Cota unica gratuita de 30 RPM sem elevacao por chave');

// 1.3 Pro
const resPro = await worker.fetch(new Request('https://api.test/api/odds/health', {
  headers: { 'x-api-key': 'odds_pro_live456' }
}), {});
assert(resPro.headers.get('x-odds-plan') === 'free', 'Header x-api-key odds_pro_ NAO eleva plano (sem chave obrigatoria)');
assert(resPro.headers.get('x-odds-ratelimit-limit') === '30', 'Cota unica gratuita de 30 RPM sem elevacao por chave');

// 1.4 Business
const resBiz = await worker.fetch(new Request('https://api.test/api/odds/health', {
  headers: { 'Authorization': 'Bearer odds_biz_live789' }
}), {});
assert(resBiz.headers.get('x-odds-plan') === 'free', 'Token odds_biz_ NAO eleva plano (sem chave obrigatoria)');
assert(resBiz.headers.get('x-odds-ratelimit-limit') === '30', 'Cota unica gratuita de 30 RPM sem elevacao por chave');

// 1.5 Master Admin
const resMaster = await worker.fetch(new Request('https://api.test/api/odds/health', {
  headers: { 'Authorization': 'Bearer odds_master_suite' }
}), {});
assert(resMaster.headers.get('x-odds-plan') === 'free', 'Token odds_master_ NAO eleva plano (sem chave obrigatoria)');
assert(resMaster.headers.get('x-odds-ratelimit-limit') === '30', 'Cota unica gratuita de 30 RPM sem elevacao por chave');


// ─── 2. RATE LIMITING DINÂMICO & HTTP 429 ───
console.log('\n--- 2. Rate Limiting Dinâmico & Bloqueio HTTP 429 ---');

let atingiu429 = false;
let retryAfterHeader = null;

for (let i = 0; i < 35; i++) {
  const r = await worker.fetch(new Request('https://api.test/api/odds/health', {
    headers: { 'Authorization': 'Bearer odds_free_test_flood' }
  }), {});
  if (r.status === 429) {
    atingiu429 = true;
    retryAfterHeader = r.headers.get('Retry-After');
    break;
  }
}
assert(atingiu429, 'Rate limiter bloqueia com HTTP 429 ao ultrapassar cota RPM do plano free');
assert(retryAfterHeader !== null, 'Header Retry-After retornado no 429');


// ─── 3. HEALTHCHECK & METADADOS DA BORDA ANYCAST ───
console.log('\n--- 3. Healthcheck & Metadados da Borda Anycast ---');

const dataHealth = await (await worker.fetch(new Request('https://api.test/api/odds/health'), {})).json();
assert(dataHealth.ok === true, 'Health reporta status ok: true');
assert(dataHealth.servico.includes('Sports Odds Pro'), 'Nome do serviço validado');
assert(dataHealth.totalClubesModelados >= 15, 'Mínimo de 15 clubes cadastrados');
assert(dataHealth.recursosSuportados.length >= 6, 'Recursos matemáticos listados');


// ─── 4. CATÁLOGO DE CLUBES E RATINGS ELO ───
console.log('\n--- 4. Catálogo de Clubes & Ratings Elo ---');

const resClubes = await worker.fetch(new Request('https://api.test/api/odds/clubes', {
  headers: { 'Authorization': 'Bearer odds_master_suite' }
}), {});
assert(resClubes.status === 200, 'Endpoint /api/odds/clubes responde 200');
const dataClubes = await resClubes.json();
assert(dataClubes.clubes.flamengo.elo >= 1700, 'Rating Elo do Flamengo validado');
assert(dataClubes.clubes['real-madrid'].elo >= 1900, 'Rating Elo do Real Madrid validado');
assert(dataClubes.clubes.palmeiras.ataque > 70, 'Índice de ataque modelado');


// ─── 5. SIMULADOR DE CONFRONTO ELO & POISSON BIVARIADO ───
console.log('\n--- 5. Simulador de Confronto Elo & Poisson Bivariado ---');

const resConf = await worker.fetch(new Request('https://api.test/api/odds/confronto/flamengo/palmeiras', {
  headers: { 'Authorization': 'Bearer odds_master_suite' }
}), {});
assert(resConf.status === 200, 'Endpoint /confronto/:casa/:visitante responde 200');
const dataConf = await resConf.json();
assert(dataConf.confronto === 'Flamengo vs Palmeiras', 'Nomes dos clubes no confronto validados');
assert(dataConf.ratingsElo.fatorMandoCampo.includes('+65'), 'Acréscimo de mando de campo aplicado');
assert(dataConf.mercadosPrincipais.mercado1X2.mandante.oddJusta > 1.0, 'Odd justa 1X2 mandante calculada');
assert(dataConf.mercadosPrincipais.mercado1X2.empate.oddJusta > 1.0, 'Odd justa 1X2 empate calculada');
assert(dataConf.mercadosPrincipais.mercado1X2.visitante.oddJusta > 1.0, 'Odd justa 1X2 visitante calculada');
assert(dataConf.mercadosPrincipais.golsOverUnder.over25.oddJusta > 1.0, 'Mercado Over 2.5 calculado');
assert(dataConf.mercadosPrincipais.ambasMarcamBTTS.sim.oddJusta > 1.0, 'Mercado Ambas Marcam (BTTS) calculado');
assert(dataConf.mercadosPrincipais.empateAnulaDNB.mandante.oddJusta > 1.0, 'Mercado Draw No Bet (DNB) calculado');
assert(dataConf.mercadosPrincipais.top5PlacaresExatos.length === 5, 'Top 5 placares mais prováveis retornados');
assert(dataConf.handicapAsiatico.linhasHandicapAsiatico.length >= 10, 'Linhas de handicap asiático calculadas');


// ─── 6. MODELO POISSON ARBITRÁRIO VIA QUERY PARAMS ───
console.log('\n--- 6. Modelo Poisson Arbitrário via Query Params ---');

const resPoiss = await worker.fetch(new Request('https://api.test/api/odds/poisson?expCasa=2.20&expVisitante=0.85', {
  headers: { 'Authorization': 'Bearer odds_master_suite' }
}), {});
assert(resPoiss.status === 200, 'Endpoint /api/odds/poisson responde 200');
const dataPoiss = await resPoiss.json();
assert(dataPoiss.parametros.expGolsCasa === 2.20, 'Parâmetro expCasa validado');
assert(dataPoiss.mercados.top5PlacaresExatos.length === 5, 'Top placares do modelo arbitrário gerados');


// ─── 7. LINHAS DE HANDICAP ASIÁTICO (-2.00 A +2.00) ───
console.log('\n--- 7. Linhas de Handicap Asiático (-2.00 a +2.00) ---');

const resHand = await worker.fetch(new Request('https://api.test/api/odds/handicap/real-madrid/barcelona', {
  headers: { 'Authorization': 'Bearer odds_master_suite' }
}), {});
assert(resHand.status === 200, 'Endpoint /api/odds/handicap responde 200');
const dataHand = await resHand.json();
assert(dataHand.linhasHandicapAsiatico.some(l => l.linha.includes('-0.50')), 'Linha -0.50 calculada');
assert(dataHand.linhasHandicapAsiatico.some(l => l.linha.includes('-1.00')), 'Linha -1.00 com reembolso calculada');
assert(dataHand.linhasHandicapAsiatico.some(l => l.linha.includes('0.00')), 'Linha DNB 0.00 calculada');


// ─── 8. DETECTOR DE VALUE BETS & GESTÃO DE BANCA DE KELLY ───
console.log('\n--- 8. Detector de Value Bets & Gestão de Banca de Kelly ---');

// 8.1 Aposta com Valor (+EV)
const resValPos = await worker.fetch(new Request('https://api.test/api/odds/value-bet', {
  method: 'POST',
  headers: { 'Authorization': 'Bearer odds_master_suite', 'Content-Type': 'application/json' },
  body: JSON.stringify({ oddOferecida: 2.30, probabilidadeEstimada: 0.52, bancaTotal: 1000, fracaoKelly: 0.25 })
}), {});
assert(resValPos.status === 200, 'Endpoint POST /value-bet responde 200');
const dataValPos = await resValPos.json();
assert(dataValPos.analiseValueBet.apostaDeValor === true, 'Aposta identificada com +EV com sucesso');
assert(dataValPos.analiseValueBet.expectedValuePercentual.startsWith('+'), 'Expected value positivo retornado');
assert(dataValPos.analiseValueBet.gestaoBancaKelly.stakeSugeridaMoeda.includes('R$'), 'Stake em moeda sugerida pelo Kelly');

// 8.2 Aposta sem Valor (-EV)
const resValNeg = await worker.fetch(new Request('https://api.test/api/odds/value-bet', {
  method: 'POST',
  headers: { 'Authorization': 'Bearer odds_master_suite', 'Content-Type': 'application/json' },
  body: JSON.stringify({ oddOferecida: 1.60, probabilidadeEstimada: 0.50 })
}), {});
const dataValNeg = await resValNeg.json();
assert(dataValNeg.analiseValueBet.apostaDeValor === false, 'Aposta desvantajosa identificada com apostaDeValor: false');
assert(dataValNeg.analiseValueBet.classificacao.includes('Sem Valor'), 'Classificação sem valor atribuída');


// ─── 9. CARD SVG DE VALUE BET ───
console.log('\n--- 9. Renderizador Vetorial SVG de Value Bet ---');

const resSvg = await worker.fetch(new Request('https://api.test/api/odds/value-bet.svg?odd=2.40&prob=0.55&confronto=Flamengo+vs+Palmeiras', {
  headers: { 'Authorization': 'Bearer odds_master_suite' }
}), {});
assert(resSvg.status === 200, 'Endpoint /value-bet.svg responde 200');
assert(resSvg.headers.get('Content-Type').includes('image/svg+xml'), 'Header image/svg+xml retornado');
const svgText = await resSvg.text();
assert(svgText.includes('SPORTS ODDS PRO'), 'Marca dágua validada no SVG');
assert(svgText.includes('EXPECTED VALUE'), 'Card exibe bloco de Expected Value');


// ─── 10. CALCULADORA DE ARBITRAGEM ESPORTIVA (SUREBET) ───
console.log('\n--- 10. Calculadora de Arbitragem Esportiva (Surebet) ---');

// 10.1 Cenário de Arbitragem com Lucro Garantido (Surebet)
// Casa A paga 2.15 em Casa, Casa B paga 2.15 em Fora (Soma inversas = 0.465 + 0.465 = 0.93 < 1.00)
const resSure = await worker.fetch(new Request('https://api.test/api/odds/arbitragem', {
  method: 'POST',
  headers: { 'Authorization': 'Bearer odds_master_suite', 'Content-Type': 'application/json' },
  body: JSON.stringify({
    investimentoTotal: 1000,
    odds: [
      { desfecho: 'Flamengo', odd: 2.15, casa: 'Pinnacle' },
      { desfecho: 'Palmeiras', odd: 2.15, casa: 'Betfair' }
    ]
  })
}), {});
assert(resSure.status === 200, 'Endpoint POST /arbitragem responde 200');
const dataSure = await resSure.json();
assert(dataSure.arbitragemDetectada === true, 'Oportunidade de Surebet detectada com sucesso');
assert(dataSure.lucroGarantidoPercentual.startsWith('+'), 'Lucro garantido percentual positivo');
assert(dataSure.estrategiaExecucao.length === 2, 'Distribuição de stakes calculada para as duas casas');

// 10.2 Cenário normal sem arbitragem (Margem da casa > 100%)
const resNoSure = await worker.fetch(new Request('https://api.test/api/odds/arbitragem', {
  method: 'POST',
  headers: { 'Authorization': 'Bearer odds_master_suite', 'Content-Type': 'application/json' },
  body: JSON.stringify({
    investimentoTotal: 1000,
    odds: [
      { desfecho: 'Flamengo', odd: 1.85, casa: 'Bet365' },
      { desfecho: 'Palmeiras', odd: 1.85, casa: 'Betano' }
    ]
  })
}), {});
const dataNoSure = await resNoSure.json();
assert(dataNoSure.arbitragemDetectada === false, 'Detecta ausência de arbitragem quando margem > 100%');


// ─── 11. CONVERSOR UNIVERSAL DE FORMATOS DE ODDS ───
console.log('\n--- 11. Conversor Universal de Formatos de Odds ---');

// 11.1 De Decimal para Outros Formatos
const resConvDec = await worker.fetch(new Request('https://api.test/api/odds/converter?valor=2.50&de=decimal', {
  headers: { 'Authorization': 'Bearer odds_master_suite' }
}), {});
assert(resConvDec.status === 200, 'Endpoint /converter responde 200');
const dataConvDec = await resConvDec.json();
assert(dataConvDec.conversoes.decimal === 2.5, 'Decimal 2.50 preservado');
assert(dataConvDec.conversoes.americano === '+150', 'Convertido para Americano +150');
assert(dataConvDec.conversoes.probabilidadeImplicita === '40%', 'Probabilidade implícita 40% calculada');

// 11.2 De Americano para Decimal
const resConvUs = await worker.fetch(new Request('https://api.test/api/odds/converter?valor=+100&de=americano', {
  headers: { 'Authorization': 'Bearer odds_master_suite' }
}), {});
const dataConvUs = await resConvUs.json();
assert(dataConvUs.conversoes.decimal === 2.0, 'Americano +100 convertido para Decimal 2.00');


// ─── 12. PREDITOR DINÂMICO BAYESIANO AO VIVO (IN-PLAY) ───
console.log('\n--- 12. Preditor Dinâmico Bayesiano Ao Vivo (In-Play) ---');

const resLive = await worker.fetch(new Request('https://api.test/api/odds/aovivo?golsCasa=1&golsVisitante=0&minuto=75&expCasa=1.8&expFora=1.0', {
  headers: { 'Authorization': 'Bearer odds_master_suite' }
}), {});
assert(resLive.status === 200, 'Endpoint /api/odds/aovivo responde 200');
const dataLive = await resLive.json();
assert(dataLive.predicao.placarAtual === '1 x 0', 'Placar atual validado');
assert(dataLive.predicao.minutoJogo === "75'", 'Minuto de jogo validado');
assert(dataLive.predicao.probabilidadesAoVivo.mandante.oddAoVivoJusta < 1.5, 'Odd do mandante em vantagem cai significativamente aos 75min');


// ─── 13. VALIDAÇÃO DO SDK OFICIAL SPORTSODDSPRO ───
console.log('\n--- 13. Validação do SDK Oficial SportsOddsPro ---');

const origFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const req = input instanceof Request ? input : new Request(input, init);
  return await worker.fetch(req, {});
};

SportsOddsPro.configure({ baseUrl: 'https://api.test', apiKey: 'odds_master_sdk_test' });

const sdkHealth = await SportsOddsPro.getHealth();
assert(sdkHealth.ok === true && sdkHealth.servico.includes('Sports Odds'), 'SDK getHealth funciona');

const sdkClubes = await SportsOddsPro.getClubes();
assert(sdkClubes.ok === true && sdkClubes.totalClubes >= 15, 'SDK getClubes funciona');

const sdkConf = await SportsOddsPro.simularConfronto('flamengo', 'palmeiras');
assert(sdkConf.ok === true && sdkConf.mercadosPrincipais.mercado1X2.mandante.oddJusta > 1, 'SDK simularConfronto funciona');

const sdkPoiss = await SportsOddsPro.calcularPoisson(2.0, 1.2);
assert(sdkPoiss.ok === true && sdkPoiss.mercados.top5PlacaresExatos.length === 5, 'SDK calcularPoisson funciona');

const sdkHand = await SportsOddsPro.getHandicap('flamengo', 'palmeiras');
assert(sdkHand.ok === true && sdkHand.linhasHandicapAsiatico.length >= 10, 'SDK getHandicap funciona');

const sdkValue = await SportsOddsPro.analisarValueBet({ oddOferecida: 2.4, probabilidadeEstimada: 0.55 });
assert(sdkValue.ok === true && sdkValue.analiseValueBet.apostaDeValor === true, 'SDK analisarValueBet funciona');

const sdkSvgUrl = SportsOddsPro.getValueBetSvgUrl('Flamengo vs Palmeiras', 2.3, 0.52);
assert(sdkSvgUrl.includes('/value-bet.svg'), 'SDK getValueBetSvgUrl gera URL correta');

const sdkArb = await SportsOddsPro.calcularArbitragem([
  { desfecho: 'Casa', odd: 2.15, casa: 'Pinnacle' },
  { desfecho: 'Fora', odd: 2.15, casa: 'Betfair' }
]);
assert(sdkArb.ok === true && sdkArb.arbitragemDetectada === true, 'SDK calcularArbitragem funciona');

const sdkConv = await SportsOddsPro.converterOdds(2.20, 'decimal');
assert(sdkConv.ok === true && sdkConv.conversoes.americano === '+120', 'SDK converterOdds funciona');

const sdkAoVivo = await SportsOddsPro.getOddsAoVivo(1, 0, 70);
assert(sdkAoVivo.ok === true && sdkAoVivo.predicao.probabilidadesAoVivo.mandante.oddAoVivoJusta > 1, 'SDK getOddsAoVivo funciona');

globalThis.fetch = origFetch;

console.log(`\n🎉 Todos os ${passCount} testes foram executados e APROVADOS com sucesso! Zero falhas (${failCount}).\n`);
