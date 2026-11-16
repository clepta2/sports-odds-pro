/**
 * worker.js — Sports Odds Pro Anycast Worker
 * Cloudflare Worker Anycast para Modelagem Matemática de Apostas, Poisson & Value Bets
 * 
 * Endpoints:
 * - GET  /api/odds/health
 * - GET  /api/odds/clubes
 * - GET  /api/odds/confronto/:casa/:visitante
 * - GET  /api/odds/poisson?expCasa=X&expVisitante=Y
 * - GET  /api/odds/handicap/:casa/:visitante
 * - POST /api/odds/value-bet
 * - GET  /api/odds/value-bet.svg
 * - POST /api/odds/arbitragem
 * - GET  /api/odds/converter?valor=X&de=formato
 * - GET  /api/odds/aovivo?golsCasa=X&golsVisitante=Y&minuto=M
 * 
 * @license MIT
 * @see https://github.com/clepta2/sports-odds-pro
 */

import {
  CLUBES_DATABASE,
  deduzirExpectativaGols,
  modelarMercadosPoisson,
  calcularHandicapAsiaticoCompleto,
  analisarValueBet,
  calcularArbitragemSurebet,
  converterFormatoOdds,
  predizerOddsAoVivo,
  renderOddsComparisonSvg
} from './odds-engine.js';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key',
  'Access-Control-Max-Age': '86400',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Ponte-Version': '3.0.0'
};

const PLANOS_CONFIG = {
  free: { nome: 'Free / Sandbox', rpm: 30, cotaDiaria: 500, prefixo: 'odds_free_' },
  starter: { nome: 'Starter 86.400 (1 req/s)', rpm: 60, cotaDiaria: 86400, prefixo: 'odds_start_' },
  pro: { nome: 'Pro (5 req/s)', rpm: 300, cotaDiaria: 250000, prefixo: 'odds_pro_' },
  business: { nome: 'Business Enterprise (20 req/s)', rpm: 1200, cotaDiaria: 1000000, prefixo: 'odds_biz_' },
  master: { nome: 'Master Admin (Bypass Ilimitado)', rpm: 3000, cotaDiaria: Infinity, prefixo: 'odds_master_' }
};

const minuteBuckets = new Map();
const dailyBuckets = new Map();
const WINDOW_MINUTE_MS = 60 * 1000;
const WINDOW_DAILY_MS = 86400 * 1000;
const BOOT_TIME = Date.now();

function resolverPlanoEChave(request) {
  const authHeader = request.headers.get('Authorization') || '';
  const xApiKey = request.headers.get('x-api-key') || '';
  const url = new URL(request.url);
  const queryKey = url.searchParams.get('key') || url.searchParams.get('api_key') || '';

  let token = '';
  if (authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else if (xApiKey) {
    token = xApiKey.trim();
  } else if (queryKey) {
    token = queryKey.trim();
  }

  if (!token) {
    const clientIp = request.headers.get('cf-connecting-ip') || request.headers.get('x-real-ip') || 'anonymous_ip';
    return { plano: 'free', keyId: `ip_${clientIp}`, config: PLANOS_CONFIG.free, isAnonymous: true };
  }

  if (token.startsWith('odds_master_') || token.startsWith('fut_master_') || token.startsWith('pnt_master_')) {
    return { plano: 'master', keyId: token, config: PLANOS_CONFIG.master, isAnonymous: false };
  }
  if (token.startsWith('odds_biz_') || token.startsWith('fut_biz_') || token.startsWith('pnt_biz_')) {
    return { plano: 'business', keyId: token, config: PLANOS_CONFIG.business, isAnonymous: false };
  }
  if (token.startsWith('odds_pro_') || token.startsWith('fut_pro_') || token.startsWith('pnt_pro_')) {
    return { plano: 'pro', keyId: token, config: PLANOS_CONFIG.pro, isAnonymous: false };
  }
  if (token.startsWith('odds_start_') || token.startsWith('fut_start_') || token.startsWith('pnt_start_')) {
    return { plano: 'starter', keyId: token, config: PLANOS_CONFIG.starter, isAnonymous: false };
  }
  if (token.startsWith('odds_free_') || token.startsWith('fut_free_') || token.startsWith('pnt_test_')) {
    return { plano: 'free', keyId: token, config: PLANOS_CONFIG.free, isAnonymous: false };
  }

  return { plano: 'starter', keyId: token, config: PLANOS_CONFIG.starter, isAnonymous: false };
}

function aplicarRateLimit(keyId, config) {
  const now = Date.now();

  let dailyBucket = dailyBuckets.get(keyId);
  if (!dailyBucket || now > dailyBucket.resetAt) {
    dailyBucket = { count: 0, resetAt: now + WINDOW_DAILY_MS };
    dailyBuckets.set(keyId, dailyBucket);
  }

  let minBucket = minuteBuckets.get(keyId);
  if (!minBucket || now > minBucket.resetAt) {
    minBucket = { count: 0, resetAt: now + WINDOW_MINUTE_MS };
    minuteBuckets.set(keyId, minBucket);
  }

  const isMaster = config.cotaDiaria === Infinity;
  const resetMinSeconds = Math.max(1, Math.ceil((minBucket.resetAt - now) / 1000));
  const resetDailySeconds = Math.max(1, Math.ceil((dailyBucket.resetAt - now) / 1000));

  if (!isMaster && dailyBucket.count >= config.cotaDiaria) {
    return {
      ok: false,
      error: 'DAILY_LIMIT_EXCEEDED',
      message: `Cota diária de requisições excedida para o plano ${config.nome} (${config.cotaDiaria} req/dia).`,
      plano: config.nome,
      cotaDiaria: config.cotaDiaria,
      resetEmSegundos: resetDailySeconds
    };
  }

  if (!isMaster && minBucket.count >= config.rpm) {
    return {
      ok: false,
      error: 'RATE_LIMIT_EXCEEDED',
      message: `Limite de taxa por minuto excedido (${config.rpm} RPM).`,
      plano: config.nome,
      rpm: config.rpm,
      resetEmSegundos: resetMinSeconds
    };
  }

  dailyBucket.count++;
  minBucket.count++;

  return {
    ok: true,
    plano: config.nome,
    rpmRestante: Math.max(0, config.rpm - minBucket.count),
    cotaRestante: isMaster ? 'Ilimitada' : Math.max(0, config.cotaDiaria - dailyBucket.count),
    resetMinEmSegundos: resetMinSeconds,
    resetDailyEmSegundos: resetDailySeconds
  };
}

export default {
  async fetch(request, env = {}, ctx) {
    const t0 = performance.now();
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, '') || '/';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const { plano, keyId, config, isAnonymous } = resolverPlanoEChave(request);
    const rateCheck = aplicarRateLimit(keyId, config);

    if (!rateCheck.ok) {
      return new Response(JSON.stringify(rateCheck, null, 2), {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          'Retry-After': String(rateCheck.resetEmSegundos || 60),
          ...CORS_HEADERS
        }
      });
    }

    const rateHeaders = {
      'x-odds-plan': plano,
      'x-odds-ratelimit-limit': String(config.rpm),
      'x-odds-ratelimit-remaining': String(rateCheck.rpmRestante),
      'x-odds-edge-latency': `${Math.max(1, Math.round(performance.now() - t0))}ms`
    };

    // 1. HEALTHCHECK & METADADOS
    if (path === '/' || path === '/api/odds/health') {
      return new Response(JSON.stringify({
        ok: true,
        servico: 'Sports Odds Pro API — Anycast Edge Betting Engine',
        versao: '1.0.0',
        borda: 'Cloudflare Workers Anycast (<5ms)',
        uptimeSegundos: Math.floor((Date.now() - BOOT_TIME) / 1000),
        totalClubesModelados: Object.keys(CLUBES_DATABASE).length,
        planoAtivo: config.nome,
        autenticacao: isAnonymous ? 'Modo Anônimo (Free Sandbox)' : 'Autenticado RFC 6750',
        recursosSuportados: [
          'Poisson Bivariado (1X2, Over/Under, BTTS, DNB, Placares)',
          'Linhas de Handicap Asiático (-2.00 a +2.00)',
          'Detector de Value Bets (+EV) & Gestão de Banca de Kelly',
          'Calculadora de Arbitragem Esportiva (Surebets)',
          'Conversor de Formatos de Odds (Decimal, Americano, Fracionário)',
          'Preditor Bayesiano de Probabilidades In-Play Ao Vivo',
          'Renderizador Vetorial SVG de Cards de Odds'
        ],
        documentacao: 'https://github.com/clepta2/sports-odds-pro'
      }, null, 2), {
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS_HEADERS, ...rateHeaders }
      });
    }

    // 2. CATÁLOGO DE CLUBES E RATINGS ELO
    if (path === '/api/odds/clubes') {
      return new Response(JSON.stringify({
        ok: true,
        totalClubes: Object.keys(CLUBES_DATABASE).length,
        clubes: CLUBES_DATABASE
      }, null, 2), {
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS_HEADERS, ...rateHeaders }
      });
    }

    // 3. CONFRONTO DIRETO POR SLUG DOS CLUBES
    if (path.startsWith('/api/odds/confronto/')) {
      const parts = path.split('/');
      const slugCasa = parts[4]?.toLowerCase();
      const slugVisitante = parts[5]?.toLowerCase();

      const timeCasa = CLUBES_DATABASE[slugCasa];
      const timeVisitante = CLUBES_DATABASE[slugVisitante];

      if (!timeCasa || !timeVisitante) {
        return new Response(JSON.stringify({
          ok: false,
          erro: 'CLUBES_NAO_ENCONTRADOS',
          mensagem: 'Informe dois clubes cadastrados válidos.',
          exemplo: '/api/odds/confronto/flamengo/palmeiras',
          clubesDisponiveis: Object.keys(CLUBES_DATABASE)
        }), {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...CORS_HEADERS, ...rateHeaders }
        });
      }

      const xg = deduzirExpectativaGols(timeCasa, timeVisitante);
      const mercados = modelarMercadosPoisson(xg.mandante, xg.visitante);
      const handicaps = calcularHandicapAsiaticoCompleto(xg.mandante, xg.visitante);

      return new Response(JSON.stringify({
        ok: true,
        confronto: `${timeCasa.nomeCurto} vs ${timeVisitante.nomeCurto}`,
        modelo: 'Distribuição de Poisson Bivariada Calibrada por Elo',
        ratingsElo: {
          mandante: timeCasa.elo,
          visitante: timeVisitante.elo,
          fatorMandoCampo: '+65 Elo Mandante'
        },
        expectativaGols: xg,
        mercadosPrincipais: mercados,
        handicapAsiatico: handicaps
      }, null, 2), {
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS_HEADERS, ...rateHeaders }
      });
    }

    // 4. MODELO DE POISSON ARBITRÁRIO POR EXPECTATIVA DE GOLS
    if (path === '/api/odds/poisson') {
      const expCasa = parseFloat(url.searchParams.get('expCasa') || url.searchParams.get('home') || '1.65');
      const expVisitante = parseFloat(url.searchParams.get('expVisitante') || url.searchParams.get('away') || '1.10');

      const mercados = modelarMercadosPoisson(expCasa, expVisitante);
      return new Response(JSON.stringify({
        ok: true,
        parametros: { expGolsCasa: expCasa, expGolsVisitante: expVisitante },
        mercados
      }, null, 2), {
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS_HEADERS, ...rateHeaders }
      });
    }

    // 5. HANDICAP ASIÁTICO ESPECÍFICO
    if (path.startsWith('/api/odds/handicap/')) {
      const parts = path.split('/');
      const slugCasa = parts[4]?.toLowerCase();
      const slugVisitante = parts[5]?.toLowerCase();

      const timeCasa = CLUBES_DATABASE[slugCasa] || { elo: 1650, ataque: 80, defesa: 80 };
      const timeVisitante = CLUBES_DATABASE[slugVisitante] || { elo: 1600, ataque: 78, defesa: 78 };

      const xg = deduzirExpectativaGols(timeCasa, timeVisitante);
      const handicaps = calcularHandicapAsiaticoCompleto(xg.mandante, xg.visitante);

      return new Response(JSON.stringify({
        ok: true,
        confronto: `${timeCasa.nomeCurto || slugCasa} vs ${timeVisitante.nomeCurto || slugVisitante}`,
        ...handicaps
      }, null, 2), {
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS_HEADERS, ...rateHeaders }
      });
    }

    // 6. DETECTOR DE VALUE BETS & EXPECTED VALUE (+EV)
    if (path === '/api/odds/value-bet') {
      let oddOferecida = 2.10;
      let probEstimada = 0.52;
      let bancaTotal = 1000;
      let fracaoKelly = 0.25;

      if (request.method === 'POST') {
        try {
          const body = await request.json();
          if (body.oddOferecida) oddOferecida = body.oddOferecida;
          if (body.probabilidadeEstimada) probEstimada = body.probabilidadeEstimada;
          if (body.bancaTotal) bancaTotal = body.bancaTotal;
          if (body.fracaoKelly) fracaoKelly = body.fracaoKelly;
        } catch (_) {}
      } else {
        if (url.searchParams.get('odd')) oddOferecida = parseFloat(url.searchParams.get('odd'));
        if (url.searchParams.get('prob')) probEstimada = parseFloat(url.searchParams.get('prob'));
        if (url.searchParams.get('banca')) bancaTotal = parseFloat(url.searchParams.get('banca'));
      }

      const analise = analisarValueBet(oddOferecida, probEstimada, bancaTotal, fracaoKelly);
      return new Response(JSON.stringify({
        ok: true,
        analiseValueBet: analise
      }, null, 2), {
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS_HEADERS, ...rateHeaders }
      });
    }

    // 7. RENDERIZADOR SVG DO CARD DE VALUE BET
    if (path === '/api/odds/value-bet.svg') {
      const oddOferecida = parseFloat(url.searchParams.get('odd') || '2.25');
      const probEstimada = parseFloat(url.searchParams.get('prob') || '0.52');
      const confronto = url.searchParams.get('confronto') || 'Flamengo vs Palmeiras';

      const analise = analisarValueBet(oddOferecida, probEstimada, 1000, 0.25);
      const svg = renderOddsComparisonSvg(confronto, analise);

      return new Response(svg, {
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': 'public, max-age=60',
          ...CORS_HEADERS,
          ...rateHeaders
        }
      });
    }

    // 8. CALCULADORA DE ARBITRAGEM ESPORTIVA (SUREBET)
    if (path === '/api/odds/arbitragem' || path === '/api/odds/surebet') {
      let odds = [
        { desfecho: 'Casa', odd: 2.15, casa: 'Pinnacle' },
        { desfecho: 'Fora', odd: 1.95, casa: 'Betfair' }
      ];
      let investimento = 1000;

      if (request.method === 'POST') {
        try {
          const body = await request.json();
          if (body.odds && Array.isArray(body.odds)) odds = body.odds;
          if (body.investimentoTotal) investimento = body.investimentoTotal;
        } catch (_) {}
      } else {
        const odd1 = parseFloat(url.searchParams.get('odd1') || '2.15');
        const odd2 = parseFloat(url.searchParams.get('odd2') || '1.95');
        odds = [
          { desfecho: 'Opção 1', odd: odd1, casa: 'Casa A' },
          { desfecho: 'Opção 2', odd: odd2, casa: 'Casa B' }
        ];
        if (url.searchParams.get('investimento')) investimento = parseFloat(url.searchParams.get('investimento'));
      }

      const resArbitragem = calcularArbitragemSurebet(odds, investimento);
      return new Response(JSON.stringify({
        ok: true,
        ...resArbitragem
      }, null, 2), {
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS_HEADERS, ...rateHeaders }
      });
    }

    // 9. CONVERSOR UNIVERSAL DE FORMATOS DE ODDS
    if (path === '/api/odds/converter') {
      const valor = url.searchParams.get('valor') || url.searchParams.get('odd') || '2.20';
      const de = (url.searchParams.get('de') || 'decimal').toLowerCase();

      const resultado = converterFormatoOdds(valor, de);
      return new Response(JSON.stringify({
        ok: true,
        valorOriginal: valor,
        formatoOrigem: de,
        conversoes: resultado
      }, null, 2), {
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS_HEADERS, ...rateHeaders }
      });
    }

    // 10. PREDITOR DINÂMICO BAYESIANO AO VIVO (IN-PLAY)
    if (path === '/api/odds/aovivo' || path === '/api/odds/inplay') {
      const gCasa = parseInt(url.searchParams.get('golsCasa') || url.searchParams.get('gc') || '0', 10);
      const gFora = parseInt(url.searchParams.get('golsVisitante') || url.searchParams.get('gv') || '0', 10);
      const min = parseInt(url.searchParams.get('minuto') || url.searchParams.get('min') || '45', 10);
      const expCasa = parseFloat(url.searchParams.get('expCasa') || '1.6');
      const expFora = parseFloat(url.searchParams.get('expFora') || '1.1');

      const predicao = predizerOddsAoVivo(gCasa, gFora, min, expCasa, expFora);
      return new Response(JSON.stringify({
        ok: true,
        modelo: 'Bayesian In-Play Live Odds Engine',
        predicao
      }, null, 2), {
        headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS_HEADERS, ...rateHeaders }
      });
    }

    return new Response(JSON.stringify({
      ok: false,
      erro: 'ROTA_NAO_ENCONTRADA',
      mensagem: `A rota "${path}" não existe em Sports Odds Pro API.`,
      rotasValidas: [
        'GET  /api/odds/health',
        'GET  /api/odds/clubes',
        'GET  /api/odds/confronto/:casa/:visitante',
        'GET  /api/odds/poisson?expCasa=1.7&expVisitante=1.1',
        'GET  /api/odds/handicap/:casa/:visitante',
        'POST /api/odds/value-bet',
        'GET  /api/odds/value-bet.svg',
        'POST /api/odds/arbitragem',
        'GET  /api/odds/converter?valor=2.20&de=decimal',
        'GET  /api/odds/aovivo?golsCasa=1&golsVisitante=0&minuto=60'
      ]
    }), {
      status: 404,
      headers: { 'Content-Type': 'application/json', ...CORS_HEADERS, ...rateHeaders }
    });
  }
};
