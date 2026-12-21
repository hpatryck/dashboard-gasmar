/**
 * Tipos e estilos compartilhados pelos componentes do dashboard.
 * Os componentes foram copiados do dashboard real (app/page.tsx) e generalizados;
 * por enquanto, só o dashboard da simulação os usa, para não arriscar o dashboard real.
 */
import type { Nivel } from '@/lib/simulacao/motor';

/** Campos comuns às tabelas leituras_sensor e leituras_simulacao. */
export interface LeituraBase {
  id: number;
  espessura_mm: number;
  desgaste_percentual: number;
  desgaste_er_percentual: number;
  temperatura: number;
  umidade: number;
  tensao: number;
  criado_em: string;
}

/** Classes Tailwind de cada nível (mesmas cores do dashboard real). */
export const ESTILO_NIVEL: Record<Nivel, { card: string; texto: string; icone: string }> = {
  OK: { card: 'border-slate-200 bg-white hover:shadow-md', texto: 'text-emerald-600', icone: 'text-blue-900' },
  ATENCAO: { card: 'border-amber-300 bg-amber-50', texto: 'text-amber-600', icone: 'text-amber-500' },
  CRITICO: { card: 'border-orange-300 bg-orange-50', texto: 'text-orange-600', icone: 'text-orange-500' },
  SUBSTITUIR: { card: 'border-red-300 bg-red-50', texto: 'text-red-600', icone: 'text-red-500' },
};

/** Configuração do eixo X dos gráficos (tempo real no protótipo, anos simulados na simulação). */
export interface EixoX {
  chave: string;
  tipo: 'number' | 'category';
  formatar: (valor: unknown) => string;
  rotulo?: string;
}

export interface LinhaReferencia {
  y: number;
  rotulo: string;
  cor: string;
}

export const ESTILO_TOOLTIP = { backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' };
