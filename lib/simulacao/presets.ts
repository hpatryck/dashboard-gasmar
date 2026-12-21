/**
 * Cenários pré-definidos. Os quatro coincidem com os casos de teste da monografia
 * (CLAUDE.md, seção 4), o que facilita a verificação do modelo no capítulo de resultados.
 *
 * São cenários hipotéticos e genéricos, sem referência a uma localidade: os valores
 * estão dentro das faixas de validade da ISO 9223 e foram escolhidos para cobrir
 * categorias de corrosividade distintas (C2, C5 e CX).
 */
import type { Ambiente } from './motor';

export interface Preset {
  id: string;
  nome: string;
  descricao: string;
  ambiente: Ambiente;
}

export const PRESETS: Preset[] = [
  {
    id: 'costeiro',
    nome: 'Costeiro industrial',
    descricao: 'Maresia e poluição industrial moderadas (C5)',
    ambiente: { T: 26.5, RH: 80, Pd: 10, Sd: 100 },
  },
  {
    id: 'costeiro-severo',
    nome: 'Costeiro industrial severo',
    descricao: 'Mais cloretos e SO₂ (C5)',
    ambiente: { T: 26.5, RH: 80, Pd: 20, Sd: 300 },
  },
  {
    id: 'interior',
    nome: 'Interior / urbano',
    descricao: 'Longe do mar, pouca contaminação (C2)',
    ambiente: { T: 20, RH: 60, Pd: 5, Sd: 3 },
  },
  {
    id: 'extremo',
    nome: 'Extremo',
    descricao: 'Perto do limite superior da norma (CX)',
    ambiente: { T: 28, RH: 90, Pd: 50, Sd: 700 },
  },
];
