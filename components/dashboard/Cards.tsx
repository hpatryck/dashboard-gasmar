import type { ReactNode } from 'react';
import { Activity, AlertTriangle, CheckCircle, Gauge, ShieldAlert } from 'lucide-react';
import type { Nivel } from '@/lib/simulacao/motor';
import { ROTULO_NIVEL } from '@/lib/simulacao/motor';
import { ESTILO_NIVEL } from './tipos';

/** Número no formato brasileiro (vírgula decimal). */
const fmt = (v: number, casas: number) =>
  v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

const MENSAGEM_UT: Record<Nivel, string> = {
  OK: 'Espessura segura',
  ATENCAO: 'Desgaste acelerado',
  CRITICO: 'Desgaste crítico',
  SUBSTITUIR: 'Risco de ruptura',
};

const MENSAGEM_ER: Record<Nivel, string> = {
  OK: 'Corrosão controlada',
  ATENCAO: 'Corrosão ativa',
  CRITICO: 'Perda de massa elevada',
  SUBSTITUIR: 'Perda de massa severa',
};

function Status({ nivel, mensagens }: { nivel: Nivel; mensagens: Record<Nivel, string> }) {
  const Icone = nivel === 'OK' ? CheckCircle : nivel === 'ATENCAO' ? AlertTriangle : ShieldAlert;
  return (
    <p className={`mt-4 text-sm flex items-center gap-1.5 font-bold ${ESTILO_NIVEL[nivel].texto}`}>
      <Icone size={16} /> {ROTULO_NIVEL[nivel]}: {mensagens[nivel]}
    </p>
  );
}

export function CardUT({ espessura, desgaste, nivel }: { espessura: number; desgaste: number; nivel: Nivel | null }) {
  const estilo = nivel ? ESTILO_NIVEL[nivel] : ESTILO_NIVEL.OK;
  return (
    <div className={`p-6 rounded-2xl border transition-all duration-500 shadow-sm ${estilo.card}`}>
      <div className="flex justify-between items-start mb-4">
        <div>
          <p className="text-slate-500 font-medium text-sm uppercase tracking-wider">Transdutor UT</p>
          <p className="text-xs font-bold text-blue-600 mt-1">Desgaste: {fmt(desgaste, 1)}%</p>
        </div>
        <Activity className={estilo.icone} size={24} />
      </div>
      <p className="text-4xl font-bold tracking-tight text-slate-800">
        {fmt(espessura, 2)} <span className="text-lg font-medium text-slate-400">mm</span>
      </p>
      {nivel && <Status nivel={nivel} mensagens={MENSAGEM_UT} />}
    </div>
  );
}

export function CardER({ desgaste, nivel }: { desgaste: number; nivel: Nivel | null }) {
  const estilo = nivel ? ESTILO_NIVEL[nivel] : ESTILO_NIVEL.OK;
  return (
    <div className={`p-6 rounded-2xl border transition-all duration-500 shadow-sm ${estilo.card}`}>
      <div className="flex justify-between items-start mb-4">
        <p className="text-slate-500 font-medium text-sm uppercase tracking-wider">Sonda de Resistência</p>
        <Gauge className="text-orange-500" size={24} />
      </div>
      <p className="text-4xl font-bold tracking-tight text-slate-800">
        {fmt(desgaste, 1)} <span className="text-lg font-medium text-slate-400">%</span>
      </p>
      {nivel && <Status nivel={nivel} mensagens={MENSAGEM_ER} />}
    </div>
  );
}

/** Card simples de valor (temperatura, umidade, categoria ISO, vida remanescente...). */
export function CardValor({
  titulo,
  valor,
  unidade,
  icone,
  fundoIcone = 'bg-slate-50',
  rodape,
}: {
  titulo: string;
  valor: string;
  unidade?: string;
  icone: ReactNode;
  fundoIcone?: string;
  rodape?: ReactNode;
}) {
  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start mb-4">
        <p className="text-slate-500 font-medium text-sm uppercase tracking-wider">{titulo}</p>
        <div className={`p-2 rounded-lg ${fundoIcone}`}>{icone}</div>
      </div>
      <p className="text-4xl font-bold text-slate-800 tracking-tight">
        {valor} {unidade && <span className="text-lg font-medium text-slate-400">{unidade}</span>}
      </p>
      {rodape && <div className="mt-4 text-sm text-slate-500">{rodape}</div>}
    </div>
  );
}
