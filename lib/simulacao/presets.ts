/**
 * Cenários pré-definidos. Os quatro coincidem com os casos de teste da monografia
 * (CLAUDE.md, seção 4), o que facilita a verificação do modelo no capítulo de resultados.
 *
 * ATENÇÃO: os valores do Porto do Itaqui são HIPÓTESES (ainda sem fonte bibliográfica).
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
    id: 'itaqui',
    nome: 'Porto do Itaqui',
    descricao: 'Costeiro e industrial, moderado (hipótese, sem fonte)',
    ambiente: { T: 26.5, RH: 80, Pd: 10, Sd: 100 },
  },
  {
    id: 'itaqui-severo',
    nome: 'Itaqui severo',
    descricao: 'Mais maresia e SO₂ (hipótese, sem fonte)',
    ambiente: { T: 26.5, RH: 80, Pd: 20, Sd: 300 },
  },
  {
    id: 'interior',
    nome: 'Interior / urbano',
    descricao: 'Cenário de contraste, pouca contaminação',
    ambiente: { T: 20, RH: 60, Pd: 5, Sd: 3 },
  },
  {
    id: 'extremo',
    nome: 'Extremo',
    descricao: 'Perto do limite da norma',
    ambiente: { T: 28, RH: 90, Pd: 50, Sd: 700 },
  },
];
