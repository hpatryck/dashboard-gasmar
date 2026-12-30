/**
 * Motor de simulação do gêmeo digital (em sentido amplo) do tanque.
 *
 * Funções puras, sem dependência de React, banco ou camada visual.
 * As fórmulas seguem exatamente a seção 2.2 do TCC:
 *  - Taxa de corrosão do aço carbono no 1º ano: ISO 9223:2012 (função dose-resposta).
 *  - Espessura ao longo do tempo: eq. 7 (taxa constante; simplificação declarada no texto,
 *    pois a função da norma vale para o 1º ano de exposição).
 *  - Taxa de corrosão entre medições: eq. 1.
 *  - Vida remanescente: eq. 2 (base API 653).
 */

/** Condições ambientais de entrada do modelo. */
export interface Ambiente {
  /** Temperatura média anual, em °C. */
  T: number;
  /** Umidade relativa média anual, em %. */
  RH: number;
  /** Deposição de SO₂ (poluição industrial), em mg/(m²·dia). */
  Pd: number;
  /** Deposição de cloretos (maresia), em mg/(m²·dia). */
  Sd: number;
}

/** Faixas de validade da ISO 9223:2012 (Tabela 3: T de −17,1 a 28,7 °C); servem de limites para os sliders. */
export const FAIXAS: Record<keyof Ambiente, { min: number; max: number; unidade: string }> = {
  T: { min: -17.1, max: 28.7, unidade: '°C' },
  RH: { min: 34, max: 93, unidade: '%' },
  Pd: { min: 0.7, max: 150.4, unidade: 'mg/(m²·dia)' },
  Sd: { min: 0.4, max: 760.5, unidade: 'mg/(m²·dia)' },
};

/** Retorna a lista de variáveis fora da faixa de validade da norma (vazia se tudo estiver dentro). */
export function foraDaFaixa(amb: Ambiente): (keyof Ambiente)[] {
  return (Object.keys(FAIXAS) as (keyof Ambiente)[]).filter(
    (k) => amb[k] < FAIXAS[k].min || amb[k] > FAIXAS[k].max,
  );
}

/** Termo de temperatura f_St da ISO 9223. */
export function fSt(T: number): number {
  return T <= 10 ? 0.15 * (T - 10) : -0.054 * (T - 10);
}

/**
 * Taxa de corrosão do aço carbono no 1º ano (ISO 9223:2012), em µm/ano.
 *
 * r_corr = 1,77·Pd^0,52·exp(0,020·RH + f_St) + 0,102·Sd^0,62·exp(0,033·RH + 0,040·T)
 */
export function rCorr({ T, RH, Pd, Sd }: Ambiente): number {
  const termoSO2 = 1.77 * Math.pow(Pd, 0.52) * Math.exp(0.02 * RH + fSt(T));
  const termoCloretos = 0.102 * Math.pow(Sd, 0.62) * Math.exp(0.033 * RH + 0.04 * T);
  return termoSO2 + termoCloretos;
}

/**
 * Espessura após τ anos com taxa constante (eq. 7), em mm.
 * t(τ) = t0 − r_corr·τ/1000. Limitada a 0 (não existe espessura negativa).
 *
 * @param t0 espessura inicial, em mm
 * @param r  taxa de corrosão, em µm/ano
 * @param anos tempo simulado τ, em anos
 */
export function espessura(t0: number, r: number, anos: number): number {
  return Math.max(0, t0 - (r * anos) / 1000);
}

/** Desgaste percentual: (1 − t/t_nom)·100. Limitado a 0–100%. */
export function desgaste(t: number, tNom: number): number {
  const d = (1 - t / tNom) * 100;
  return Math.min(100, Math.max(0, d));
}

export type Nivel = 'OK' | 'ATENCAO' | 'CRITICO' | 'SUBSTITUIR';

/** Rótulos para a interface. */
export const ROTULO_NIVEL: Record<Nivel, string> = {
  OK: 'OK',
  ATENCAO: 'ATENÇÃO',
  CRITICO: 'CRÍTICO',
  SUBSTITUIR: 'SUBSTITUIR',
};

/** Limites inferiores (em % de desgaste) de cada nível. */
export const LIMIARES_NIVEL = { ATENCAO: 20, CRITICO: 50, SUBSTITUIR: 75 } as const;

/**
 * Nível de desgaste, com as mesmas faixas do protótipo:
 * OK < 20% ≤ ATENÇÃO < 50% ≤ CRÍTICO < 75% ≤ SUBSTITUIR.
 */
export function nivel(desgastePct: number): Nivel {
  if (desgastePct >= LIMIARES_NIVEL.SUBSTITUIR) return 'SUBSTITUIR';
  if (desgastePct >= LIMIARES_NIVEL.CRITICO) return 'CRITICO';
  if (desgastePct >= LIMIARES_NIVEL.ATENCAO) return 'ATENCAO';
  return 'OK';
}

/** Taxa de corrosão entre duas medições (eq. 1), em mm/ano: CR = (t_prev − t_atual)/Δt. */
export function taxaCorrosao(tPrev: number, tAtual: number, dtAnos: number): number {
  if (dtAnos <= 0) throw new Error('Δt precisa ser positivo');
  return (tPrev - tAtual) / dtAnos;
}

/**
 * Vida remanescente (eq. 2, base API 653), em anos: VR = (t_atual − t_min)/CR.
 * Retorna Infinity se não há corrosão (CR ≤ 0) e 0 se t_atual já está abaixo de t_min.
 *
 * @param CR taxa de corrosão em mm/ano
 */
export function vidaRemanescente(tAtual: number, tMin: number, CR: number): number {
  if (tAtual <= tMin) return 0;
  if (CR <= 0) return Infinity;
  return (tAtual - tMin) / CR;
}

export type CategoriaISO = 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'CX';

/** Categoria de corrosividade (ISO 9223, aço carbono, 1º ano) a partir de r_corr em µm/ano. */
export function categoriaISO(r: number): CategoriaISO {
  if (r <= 1.3) return 'C1';
  if (r <= 25) return 'C2';
  if (r <= 50) return 'C3';
  if (r <= 80) return 'C4';
  if (r <= 200) return 'C5';
  return 'CX'; // a norma define CX até 700 µm/ano; acima disso continua CX
}

/**
 * Anos até atingir um desgaste-alvo, com taxa constante. Útil para saber
 * quando cada alerta dispara. A espessura-alvo é t_alvo = t_nom·(1 − pct/100), e
 * τ = (t0 − t_alvo)·1000 / r_corr. Por padrão, t0 = t_nom.
 * Retorna 0 se o alvo já foi atingido em τ = 0.
 */
export function anosAteDesgaste(pct: number, tNom: number, r: number, t0: number = tNom): number {
  const tAlvo = tNom * (1 - pct / 100);
  if (t0 <= tAlvo) return 0;
  if (r <= 0) return Infinity;
  return ((t0 - tAlvo) * 1000) / r;
}
