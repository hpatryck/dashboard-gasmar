import { describe, expect, it } from 'vitest';
import {
  anosAteDesgaste,
  categoriaISO,
  desgaste,
  espessura,
  foraDaFaixa,
  fSt,
  nivel,
  rCorr,
  taxaCorrosao,
  vidaRemanescente,
} from './motor';

/**
 * Casos calculados à mão (CLAUDE.md, seção 4 / TCC seção 5.2.1).
 * r em µm/ano (1 casa decimal); anos até 75% de desgaste com t0 = t_nom = 10 mm.
 */
const CASOS = [
  { T: 26.5, RH: 80, Pd: 10, Sd: 100, r: 83.6, anos75: 89.7 },
  { T: 26.5, RH: 80, Pd: 20, Sd: 300, r: 158.8, anos75: 47.2 },
  { T: 20, RH: 60, Pd: 5, Sd: 3, r: 11.2, anos75: 672 },
  { T: 28, RH: 90, Pd: 50, Sd: 700, r: 384.8, anos75: 19.5 },
];

describe('rCorr: casos de teste da monografia', () => {
  it.each(CASOS)('T=$T RH=$RH Pd=$Pd Sd=$Sd → $r µm/ano', ({ T, RH, Pd, Sd, r }) => {
    // tolerância de meia unidade na 1ª casa decimal
    expect(Math.abs(rCorr({ T, RH, Pd, Sd }) - r)).toBeLessThanOrEqual(0.05);
  });

  it.each(CASOS)('T=$T RH=$RH Pd=$Pd Sd=$Sd → 75% em $anos75 anos', ({ T, RH, Pd, Sd, anos75 }) => {
    const anos = anosAteDesgaste(75, 10, rCorr({ T, RH, Pd, Sd }));
    expect(Math.abs(anos - anos75)).toBeLessThanOrEqual(0.5);
    // conferência cruzada: a espessura nesse instante é 2,5 mm e o nível vira SUBSTITUIR
    const t = espessura(10, rCorr({ T, RH, Pd, Sd }), anos);
    expect(t).toBeCloseTo(2.5, 9);
    expect(nivel(desgaste(t, 10))).toBe('SUBSTITUIR');
  });
});

describe('fSt', () => {
  it('é contínua em 10 °C e muda de inclinação', () => {
    expect(fSt(10)).toBe(0);
    expect(fSt(0)).toBeCloseTo(-1.5);
    expect(fSt(20)).toBeCloseTo(-0.54);
  });
});

describe('espessura e desgaste', () => {
  it('segue t(τ) = t0 − r·τ/1000', () => {
    expect(espessura(10, 100, 0)).toBe(10);
    expect(espessura(10, 100, 10)).toBeCloseTo(9);
    expect(espessura(10, 100, 50)).toBeCloseTo(5);
  });
  it('não fica negativa', () => {
    expect(espessura(10, 100, 1000)).toBe(0);
  });
  it('desgaste = (1 − t/t_nom)·100, limitado a 0–100', () => {
    expect(desgaste(10, 10)).toBe(0);
    expect(desgaste(5, 10)).toBeCloseTo(50);
    expect(desgaste(2, 10)).toBeCloseTo(80);
    expect(desgaste(11, 10)).toBe(0);
    expect(desgaste(-1, 10)).toBe(100);
  });
});

describe('nivel', () => {
  it('respeita as fronteiras 20/50/75', () => {
    expect(nivel(0)).toBe('OK');
    expect(nivel(19.99)).toBe('OK');
    expect(nivel(20)).toBe('ATENCAO');
    expect(nivel(49.99)).toBe('ATENCAO');
    expect(nivel(50)).toBe('CRITICO');
    expect(nivel(74.99)).toBe('CRITICO');
    expect(nivel(75)).toBe('SUBSTITUIR');
    expect(nivel(100)).toBe('SUBSTITUIR');
  });
});

describe('taxaCorrosao (eq. 1) e vidaRemanescente (eq. 2)', () => {
  it('recupera a taxa do modelo a partir de duas espessuras', () => {
    const r = 83.6; // µm/ano
    const t1 = espessura(10, r, 5);
    const t2 = espessura(10, r, 6);
    expect(taxaCorrosao(t1, t2, 1)).toBeCloseTo(r / 1000, 9);
  });
  it('rejeita Δt não positivo', () => {
    expect(() => taxaCorrosao(10, 9, 0)).toThrow();
  });
  it('VR = (t_atual − t_min)/CR', () => {
    expect(vidaRemanescente(8, 2.5, 0.1)).toBeCloseTo(55);
  });
  it('VR = 0 abaixo de t_min e ∞ sem corrosão', () => {
    expect(vidaRemanescente(2, 2.5, 0.1)).toBe(0);
    expect(vidaRemanescente(8, 2.5, 0)).toBe(Infinity);
  });
});

describe('categoriaISO', () => {
  it('classifica pelas faixas da ISO 9223 (aço carbono)', () => {
    expect(categoriaISO(1)).toBe('C1');
    expect(categoriaISO(1.3)).toBe('C1');
    expect(categoriaISO(11.2)).toBe('C2');
    expect(categoriaISO(25)).toBe('C2');
    expect(categoriaISO(40)).toBe('C3');
    expect(categoriaISO(80)).toBe('C4');
    expect(categoriaISO(83.6)).toBe('C5');
    expect(categoriaISO(158.8)).toBe('C5');
    expect(categoriaISO(384.8)).toBe('CX');
  });
});

describe('anosAteDesgaste', () => {
  it('aceita t0 diferente de t_nom', () => {
    // t_nom = 10 → alvo de 75% = 2,5 mm; partindo de 8 mm com r = 100 µm/ano → 55 anos
    expect(anosAteDesgaste(75, 10, 100, 8)).toBeCloseTo(55);
  });
  it('retorna 0 se o alvo já foi atingido', () => {
    expect(anosAteDesgaste(20, 10, 100, 7)).toBe(0);
  });
});

describe('foraDaFaixa', () => {
  it('aponta variáveis fora da faixa de validade da norma', () => {
    expect(foraDaFaixa({ T: 26.5, RH: 80, Pd: 10, Sd: 100 })).toEqual([]);
    expect(foraDaFaixa({ T: 35, RH: 20, Pd: 10, Sd: 100 })).toEqual(['T', 'RH']);
  });
});
