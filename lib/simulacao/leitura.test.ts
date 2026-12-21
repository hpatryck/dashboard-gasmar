import { describe, expect, it } from 'vitest';
import { espessura, rCorr } from './motor';
import {
  Parametros,
  RUIDO_ER_PP,
  avancar,
  avancarComAmostras,
  estadoInicial,
  montarLeitura,
  validarLeitura,
} from './leitura';

const COSTEIRO: Parametros = {
  ambiente: { T: 26.5, RH: 80, Pd: 10, Sd: 100 },
  t0: 10,
  tNom: 10,
  tMin: 2.5,
  cenario: 'teste',
};

describe('avancar', () => {
  it('com ambiente constante, os passos reproduzem a eq. 7', () => {
    let e = estadoInicial(COSTEIRO);
    for (let i = 0; i < 40; i++) e = avancar(e, COSTEIRO, 0.25);
    expect(e.anos).toBeCloseTo(10, 9);
    expect(e.espessura).toBeCloseTo(espessura(10, rCorr(COSTEIRO.ambiente), 10), 9);
  });

  it('se o ambiente muda, a espessura continua de onde parou', () => {
    let e = estadoInicial(COSTEIRO);
    e = avancar(e, COSTEIRO, 10);
    const antes = e.espessura;
    const outro = { ...COSTEIRO, ambiente: { T: 20, RH: 60, Pd: 5, Sd: 3 } };
    e = avancar(e, outro, 1);
    expect(e.espessura).toBeCloseTo(antes - rCorr(outro.ambiente) / 1000, 9);
  });
});

describe('montarLeitura', () => {
  it('usa os nomes do JSON do protótipo e calcula os campos extras', () => {
    let e = estadoInicial(COSTEIRO);
    e = avancar(e, COSTEIRO, 50);
    const l = montarLeitura(e, COSTEIRO, () => 0.5); // ruído zero
    const r = rCorr(COSTEIRO.ambiente);
    expect(l.esp_ut).toBeCloseTo(10 - (r * 50) / 1000, 9);
    expect(l.desg_ut).toBeCloseTo((r * 50) / 100, 9); // (1 − t/10)·100
    expect(l.desg_er).toBeCloseTo(l.desg_ut, 9);
    expect(l.categoria_iso).toBe('C5');
    expect(l.nivel).toBe('ATENCAO'); // ~41,8%
    // VR = (t − t_min)/CR, CR pela eq. 1 = r/1000
    expect(l.vida_remanescente_anos!).toBeCloseTo((l.esp_ut - 2.5) / (r / 1000), 6);
  });

  it('o ruído da ER fica dentro de ±RUIDO_ER_PP', () => {
    const e = avancar(estadoInicial(COSTEIRO), COSTEIRO, 30);
    const baixo = montarLeitura(e, COSTEIRO, () => 0);
    const alto = montarLeitura(e, COSTEIRO, () => 0.999999);
    expect(baixo.desg_ut - baixo.desg_er).toBeCloseTo(RUIDO_ER_PP, 4);
    expect(alto.desg_er - alto.desg_ut).toBeCloseTo(RUIDO_ER_PP, 4);
  });

  it('a leitura do instante zero tem VR pela taxa do modelo', () => {
    const l = montarLeitura(estadoInicial(COSTEIRO), COSTEIRO, () => 0.5);
    expect(l.tempo_simulado_anos).toBe(0);
    expect(l.desg_ut).toBe(0);
    expect(l.vida_remanescente_anos!).toBeCloseTo(7.5 / (rCorr(COSTEIRO.ambiente) / 1000), 6);
  });

  it('VR vira 0 abaixo de t_min', () => {
    const e = avancar(estadoInicial(COSTEIRO), COSTEIRO, 100);
    expect(montarLeitura(e, COSTEIRO).vida_remanescente_anos).toBe(0);
  });
});

describe('validarLeitura', () => {
  const valida = montarLeitura(avancar(estadoInicial(COSTEIRO), COSTEIRO, 5), COSTEIRO);

  it('aceita uma leitura gerada pelo próprio motor', () => {
    const v = validarLeitura(JSON.parse(JSON.stringify(valida)));
    expect(v.ok).toBe(true);
  });

  it('rejeita campo faltando, texto no lugar de número e nível desconhecido', () => {
    const semEsp: Partial<typeof valida> = { ...valida };
    delete semEsp.esp_ut;
    expect(validarLeitura(semEsp).ok).toBe(false);
    expect(validarLeitura({ ...valida, temp: '26' }).ok).toBe(false);
    expect(validarLeitura({ ...valida, nivel: 'PERIGO' }).ok).toBe(false);
    expect(validarLeitura(null).ok).toBe(false);
  });
});

describe('avancarComAmostras', () => {
  it('quadros pequenos geram exatamente uma leitura por ano, na espessura da eq. 7', () => {
    let e = estadoInicial(COSTEIRO);
    const anos: number[] = [];
    const espessuras: number[] = [];
    for (let q = 0; q < 600; q++) {
      // 600 quadros de 1/60 s a 1 ano/s = 10 anos
      const r = avancarComAmostras(e, COSTEIRO, 1 / 60, 100, 1, () => 0.5);
      e = r.estado;
      for (const a of r.amostras) {
        anos.push(a.tempo_simulado_anos);
        espessuras.push(a.esp_ut);
      }
    }
    expect(anos).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    espessuras.forEach((t, i) => expect(t).toBeCloseTo(espessura(10, rCorr(COSTEIRO.ambiente), i + 1), 9));
  });

  it('um quadro grande gera várias leituras e para no horizonte', () => {
    const r = avancarComAmostras(estadoInicial(COSTEIRO), COSTEIRO, 500, 100);
    expect(r.amostras).toHaveLength(100);
    expect(r.estado.anos).toBe(100);
    expect(avancarComAmostras(r.estado, COSTEIRO, 1, 100).amostras).toHaveLength(0);
  });
});
