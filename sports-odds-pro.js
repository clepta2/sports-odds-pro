/**
 * sports-odds-pro.js
 * SDK Oficial para Node.js, Browser e Edge Runtimes
 * Sports Odds Pro API — Anycast Edge Betting Engine & Mathematical Odds
 * 
 * @license MIT
 * @see https://github.com/clepta2/sports-odds-pro
 */

export class SportsOddsPro {
  static baseUrl = 'https://odds.ponte.ozpro.com.br';
  static apiKey = '';

  /**
   * Configura o cliente global com URL base e chave de autenticação
   * @param {Object} config - { apiKey?: string, baseUrl?: string }
   */
  static configure(config = {}) {
    if (config.baseUrl) this.baseUrl = config.baseUrl.replace(/\/$/, '');
    if (config.apiKey) this.apiKey = config.apiKey;
  }

  /**
   * Headers padrão para requisição com autenticação RFC 6750
   * @private
   */
  static _getHeaders() {
    const headers = {
      'Accept': 'application/json',
      'User-Agent': 'SportsOddsPro-SDK/1.0.0'
    };
    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
      headers['x-api-key'] = this.apiKey;
    }
    return headers;
  }

  /**
   * Consulta a telemetria e integridade do cluster Anycast
   * @returns {Promise<Object>}
   */
  static async getHealth() {
    const resp = await fetch(`${this.baseUrl}/api/odds/health`, {
      method: 'GET',
      headers: this._getHeaders()
    });
    if (!resp.ok) throw new Error(`Erro ao consultar healthcheck: HTTP ${resp.status}`);
    return await resp.json();
  }

  /**
   * Lista todos os clubes e seus ratings Elo oficiais
   * @returns {Promise<Object>}
   */
  static async getClubes() {
    const resp = await fetch(`${this.baseUrl}/api/odds/clubes`, {
      method: 'GET',
      headers: this._getHeaders()
    });
    if (!resp.ok) throw new Error(`Erro ao listar clubes: HTTP ${resp.status}`);
    return await resp.json();
  }

  /**
   * Modela todas as probabilidades de mercado entre dois clubes via Poisson e Elo
   * @param {string} clubeCasa - Ex: 'flamengo'
   * @param {string} clubeVisitante - Ex: 'palmeiras'
   * @returns {Promise<Object>}
   */
  static async simularConfronto(clubeCasa, clubeVisitante) {
    const resp = await fetch(`${this.baseUrl}/api/odds/confronto/${clubeCasa}/${clubeVisitante}`, {
      method: 'GET',
      headers: this._getHeaders()
    });
    if (!resp.ok) throw new Error(`Erro ao simular confronto: HTTP ${resp.status}`);
    return await resp.json();
  }

  /**
   * Modela mercados por expectativa pura de gols arbitrária (Poisson Bivariado)
   * @param {number} expCasa - Expectativa de gols do mandante (ex: 1.85)
   * @param {number} expVisitante - Expectativa de gols do visitante (ex: 1.10)
   * @returns {Promise<Object>}
   */
  static async calcularPoisson(expCasa = 1.65, expVisitante = 1.10) {
    const resp = await fetch(`${this.baseUrl}/api/odds/poisson?expCasa=${expCasa}&expVisitante=${expVisitante}`, {
      method: 'GET',
      headers: this._getHeaders()
    });
    if (!resp.ok) throw new Error(`Erro ao calcular Poisson: HTTP ${resp.status}`);
    return await resp.json();
  }

  /**
   * Obtém as 17 linhas de handicap asiático calculadas para o confronto
   * @param {string} clubeCasa 
   * @param {string} clubeVisitante 
   * @returns {Promise<Object>}
   */
  static async getHandicap(clubeCasa, clubeVisitante) {
    const resp = await fetch(`${this.baseUrl}/api/odds/handicap/${clubeCasa}/${clubeVisitante}`, {
      method: 'GET',
      headers: this._getHeaders()
    });
    if (!resp.ok) throw new Error(`Erro ao calcular handicap: HTTP ${resp.status}`);
    return await resp.json();
  }

  /**
   * Analisa se uma odd oferecida pela casa tem valor esperado positivo (+EV) e sugere stake (Kelly)
   * @param {Object} options - { oddOferecida: number, probabilidadeEstimada: number|string, bancaTotal?: number, fracaoKelly?: number }
   * @returns {Promise<Object>}
   */
  static async analisarValueBet(options = {}) {
    const resp = await fetch(`${this.baseUrl}/api/odds/value-bet`, {
      method: 'POST',
      headers: { ...this._getHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify(options)
    });
    if (!resp.ok) throw new Error(`Erro ao analisar Value Bet: HTTP ${resp.status}`);
    return await resp.json();
  }

  /**
   * Obtém a URL do Card SVG de Value Bet
   * @param {string} confronto - Ex: 'Flamengo vs Palmeiras'
   * @param {number} odd - Ex: 2.25
   * @param {number} prob - Ex: 0.52
   * @returns {string}
   */
  static getValueBetSvgUrl(confronto, odd, prob) {
    return `${this.baseUrl}/api/odds/value-bet.svg?confronto=${encodeURIComponent(confronto)}&odd=${odd}&prob=${prob}`;
  }

  /**
   * Calcula oportunidade de arbitragem esportiva (Surebet / Lucro Garantido)
   * @param {Array<{ desfecho: string, odd: number, casa?: string }>} odds 
   * @param {number} [investimentoTotal=1000] 
   * @returns {Promise<Object>}
   */
  static async calcularArbitragem(odds, investimentoTotal = 1000) {
    const resp = await fetch(`${this.baseUrl}/api/odds/arbitragem`, {
      method: 'POST',
      headers: { ...this._getHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ odds, investimentoTotal })
    });
    if (!resp.ok) throw new Error(`Erro ao calcular arbitragem: HTTP ${resp.status}`);
    return await resp.json();
  }

  /**
   * Converte valor de odd entre formatos (Decimal, Americano, Fracionário, Hong Kong, Probabilidade)
   * @param {number|string} valor 
   * @param {'decimal'|'americano'|'fracionario'|'probabilidade'} [formatoOrigem='decimal'] 
   * @returns {Promise<Object>}
   */
  static async converterOdds(valor, formatoOrigem = 'decimal') {
    const resp = await fetch(`${this.baseUrl}/api/odds/converter?valor=${encodeURIComponent(valor)}&de=${formatoOrigem}`, {
      method: 'GET',
      headers: this._getHeaders()
    });
    if (!resp.ok) throw new Error(`Erro ao converter odds: HTTP ${resp.status}`);
    return await resp.json();
  }

  /**
   * Recalcula probabilidades dinâmicas in-play em tempo real (Ao Vivo)
   * @param {number} golsCasa 
   * @param {number} golsVisitante 
   * @param {number} minuto 
   * @param {number} [expCasa=1.6] 
   * @param {number} [expFora=1.1] 
   * @returns {Promise<Object>}
   */
  static async getOddsAoVivo(golsCasa = 0, golsVisitante = 0, minuto = 45, expCasa = 1.6, expFora = 1.1) {
    const resp = await fetch(`${this.baseUrl}/api/odds/aovivo?golsCasa=${golsCasa}&golsVisitante=${golsVisitante}&minuto=${minuto}&expCasa=${expCasa}&expFora=${expFora}`, {
      method: 'GET',
      headers: this._getHeaders()
    });
    if (!resp.ok) throw new Error(`Erro ao calcular odds ao vivo: HTTP ${resp.status}`);
    return await resp.json();
  }
}

export default SportsOddsPro;
