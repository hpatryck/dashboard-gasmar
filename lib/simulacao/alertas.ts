/**
 * Alertas da simulação, derivados da série de leituras: cada mudança de nível de desgaste
 * e o instante em que a espessura atinge t_min (vida remanescente zerada).
 */
import { Nivel, ROTULO_NIVEL } from './motor';

export interface PontoAlerta {
  tempo_simulado_anos: number;
  nivel: Nivel;
  espessura_mm: number;
  espessura_minima_mm: number;
}

export interface Alerta {
  anos: number;
  tipo: 'nivel' | 't_min';
  nivel: Nivel;
  mensagem: string;
}

/** Percorre a série (ordenada pelo tempo simulado) e devolve os alertas em ordem. */
export function extrairAlertas(serie: PontoAlerta[]): Alerta[] {
  const alertas: Alerta[] = [];
  let anterior: Nivel = 'OK';
  let tMinAtingida = false;

  for (const p of serie) {
    if (p.nivel !== anterior) {
      alertas.push({
        anos: p.tempo_simulado_anos,
        tipo: 'nivel',
        nivel: p.nivel,
        mensagem: `Nível ${ROTULO_NIVEL[p.nivel]} (era ${ROTULO_NIVEL[anterior]})`,
      });
      anterior = p.nivel;
    }
    if (!tMinAtingida && p.espessura_mm <= p.espessura_minima_mm) {
      tMinAtingida = true;
      alertas.push({
        anos: p.tempo_simulado_anos,
        tipo: 't_min',
        nivel: p.nivel,
        mensagem: `Espessura mínima admissível atingida (${p.espessura_minima_mm.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} mm)`,
      });
    }
  }
  return alertas;
}
