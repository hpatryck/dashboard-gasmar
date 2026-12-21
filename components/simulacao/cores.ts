import type { Nivel } from '@/lib/simulacao/motor';

/** Cores de cada nível na interface do simulador (as mesmas do dashboard). */
export const COR_NIVEL: Record<Nivel, { texto: string; fundo: string }> = {
  OK: { texto: 'text-emerald-600', fundo: 'bg-emerald-500' },
  ATENCAO: { texto: 'text-amber-600', fundo: 'bg-amber-500' },
  CRITICO: { texto: 'text-orange-600', fundo: 'bg-orange-500' },
  SUBSTITUIR: { texto: 'text-red-600', fundo: 'bg-red-600' },
};
