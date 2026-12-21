import { describe, expect, it } from 'vitest';
import { extrairAlertas } from './alertas';
import { Parametros, avancar, estadoInicial, montarLeitura } from './leitura';
import { anosAteDesgaste, rCorr } from './motor';

describe('extrairAlertas', () => {
  it('dispara cada nível uma vez, na ordem, e o alerta de t_min', () => {
    const p: Parametros = { ambiente: { T: 26.5, RH: 80, Pd: 10, Sd: 100 }, t0: 10, tNom: 10, tMin: 3 };
    let e = estadoInicial(p);
    const serie = [];
    for (let ano = 0; ano <= 100; ano++) {
      const l = montarLeitura(e, p, () => 0.5);
      serie.push({
        tempo_simulado_anos: l.tempo_simulado_anos,
        nivel: l.nivel,
        espessura_mm: l.esp_ut,
        espessura_minima_mm: l.esp_min,
      });
      e = avancar(e, p, 1);
    }
    const alertas = extrairAlertas(serie);
    expect(alertas.map((a) => a.tipo === 'nivel' ? a.nivel : 't_min')).toEqual([
      'ATENCAO',
      'CRITICO',
      't_min',
      'SUBSTITUIR',
    ]);
    // com passo de 1 ano, cada alerta aparece no 1º ano inteiro após o instante exato
    const r = rCorr(p.ambiente);
    expect(alertas[0].anos).toBe(Math.ceil(anosAteDesgaste(20, 10, r)));
    expect(alertas[1].anos).toBe(Math.ceil(anosAteDesgaste(50, 10, r)));
    expect(alertas[3].anos).toBe(Math.ceil(anosAteDesgaste(75, 10, r)));
  });

  it('série vazia ou toda OK não gera alertas', () => {
    expect(extrairAlertas([])).toEqual([]);
    expect(
      extrairAlertas([{ tempo_simulado_anos: 0, nivel: 'OK', espessura_mm: 10, espessura_minima_mm: 2.5 }]),
    ).toEqual([]);
  });
});
