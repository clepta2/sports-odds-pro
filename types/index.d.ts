export interface ClubeOdds {
  nome: string;
  nomeCurto: string;
  sigla: string;
  elo: number;
  mediaGolsMarcados: number;
  mediaGolsSofridos: number;
  ataque: number;
  defesa: number;
}

export interface MercadoProbabilidade {
  probabilidade: string;
  probabilidadeDecimal: number;
  oddJusta: number;
}

export interface MercadosPoisson {
  expectativaGols: { mandante: number; visitante: number; total: number };
  mercado1X2: {
    mandante: MercadoProbabilidade;
    empate: MercadoProbabilidade;
    visitante: MercadoProbabilidade;
  };
  duplaChance: {
    casaOuEmpate_1X: MercadoProbabilidade;
    casaOuVisitante_12: MercadoProbabilidade;
    empateOuVisitante_X2: MercadoProbabilidade;
  };
  empateAnulaDNB: {
    mandante: MercadoProbabilidade;
    visitante: MercadoProbabilidade;
  };
  golsOverUnder: Record<string, MercadoProbabilidade>;
  ambasMarcamBTTS: {
    sim: MercadoProbabilidade;
    nao: MercadoProbabilidade;
  };
  balizaZeradaCleanSheet: {
    mandante: MercadoProbabilidade;
    visitante: MercadoProbabilidade;
  };
  top5PlacaresExatos: Array<{
    placar: string;
    golsCasa: number;
    golsVisitante: number;
    probabilidade: number;
    oddJusta: number;
  }>;
}

export interface ValueBetAnalise {
  oddOferecida: number;
  probabilidadeEstimada: string;
  oddJustaCalculada: number;
  expectedValuePercentual: string;
  apostaDeValor: boolean;
  classificacao: string;
  gestaoBancaKelly: {
    fracaoUtilizada: string;
    percentualBancaSugerido: string;
    stakeSugeridaMoeda: string;
    bancaBase: string;
  };
  parecerTecnico: string;
}

export interface ArbitragemResultado {
  arbitragemDetectada: boolean;
  somaProbabilidadesMargem: string;
  lucroGarantidoPercentual: string;
  lucroEsperadoMoeda: string;
  investimentoTotal: string;
  estrategiaExecucao: Array<{
    desfecho: string;
    casaDeAposta: string;
    odd: number;
    stakeCalculadaMoeda: string;
    percentualInvestimento: string;
    retornoEsperado: string;
  }>;
  diagnostico: string;
}

export declare class SportsOddsPro {
  static baseUrl: string;
  static apiKey: string;

  static configure(config?: { apiKey?: string; baseUrl?: string }): void;
  static getHealth(): Promise<{ ok: boolean; servico: string; versao: string; borda: string }>;
  static getClubes(): Promise<{ ok: boolean; totalClubes: number; clubes: Record<string, ClubeOdds> }>;
  static simularConfronto(clubeCasa: string, clubeVisitante: string): Promise<{ ok: boolean; confronto: string; mercadosPrincipais: MercadosPoisson; handicapAsiatico: any }>;
  static calcularPoisson(expCasa?: number, expVisitante?: number): Promise<{ ok: boolean; mercados: MercadosPoisson }>;
  static getHandicap(clubeCasa: string, clubeVisitante: string): Promise<{ ok: boolean; confronto: string; linhasHandicapAsiatico: any[] }>;
  static analisarValueBet(options: { oddOferecida: number; probabilidadeEstimada: number | string; bancaTotal?: number; fracaoKelly?: number }): Promise<{ ok: boolean; analiseValueBet: ValueBetAnalise }>;
  static getValueBetSvgUrl(confronto: string, odd: number, prob: number): string;
  static calcularArbitragem(odds: Array<{ desfecho: string; odd: number; casa?: string }>, investimentoTotal?: number): Promise<{ ok: boolean } & ArbitragemResultado>;
  static converterOdds(valor: number | string, formatoOrigem?: 'decimal' | 'americano' | 'fracionario' | 'probabilidade'): Promise<{ ok: boolean; conversoes: any }>;
  static getOddsAoVivo(golsCasa?: number, golsVisitante?: number, minuto?: number, expCasa?: number, expFora?: number): Promise<{ ok: boolean; predicao: any }>;
}

export default SportsOddsPro;
