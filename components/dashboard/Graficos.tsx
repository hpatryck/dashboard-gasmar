'use client';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ESTILO_TOOLTIP, type EixoX, type LinhaReferencia } from './tipos';

const TICK = { fill: '#64748b', fontSize: 12, fontWeight: 500 };
const fmt = (v: unknown, casas: number) =>
  Number(v).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

function eixoXProps(x: EixoX) {
  return {
    dataKey: x.chave,
    type: x.tipo,
    domain: x.tipo === 'number' ? (['dataMin', 'dataMax'] as [string, string]) : undefined,
    stroke: '#94a3b8',
    tickFormatter: x.formatar,
    tick: TICK,
    tickMargin: 12,
    label: x.rotulo ? { value: x.rotulo, position: 'insideBottom' as const, offset: -26, fill: '#64748b', fontSize: 12 } : undefined,
  };
}

function Linhas({ linhas }: { linhas?: LinhaReferencia[] }) {
  return (
    <>
      {linhas?.map((l) => (
        <ReferenceLine
          key={l.rotulo}
          y={l.y}
          stroke={l.cor}
          strokeDasharray="6 4"
          label={{ value: l.rotulo, position: 'insideTopLeft', fill: l.cor, fontSize: 11 }}
        />
      ))}
    </>
  );
}

/** "Curva de Redução de Espessura (UT)", copiada do dashboard real com eixo X configurável. */
export function GraficoEspessura({
  dados,
  x,
  yMax = 14,
  linhas,
  titulo = 'Curva de Redução de Espessura (UT)',
}: {
  dados: object[];
  x: EixoX;
  yMax?: number;
  linhas?: LinhaReferencia[];
  titulo?: string;
}) {
  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm h-[400px] flex flex-col">
      <h2 className="text-lg font-bold text-blue-900 mb-6">{titulo}</h2>
      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={dados} margin={{ bottom: 30 }}>
            <defs>
              <linearGradient id="colorEspecSim" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#003366" stopOpacity={0.15} />
                <stop offset="95%" stopColor="#003366" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
            <XAxis {...eixoXProps(x)} />
            <YAxis stroke="#94a3b8" fontSize={12} unit="mm" domain={[0, yMax]} tick={{ fill: '#64748b', fontWeight: 500 }} />
            <Tooltip contentStyle={ESTILO_TOOLTIP} labelFormatter={x.formatar} formatter={(v) => `${fmt(v, 2)} mm`} />
            <Linhas linhas={linhas} />
            <Area
              type="monotone"
              dataKey="espessura_mm"
              name="Espessura"
              stroke="#003366"
              strokeWidth={3}
              fillOpacity={1}
              fill="url(#colorEspecSim)"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** "Correlação Multi-Sonda de Corrosão (%)", copiada do dashboard real com eixo X configurável. */
export function GraficoMultiSonda({
  dados,
  x,
  linhas,
  mostrarPontos = true,
}: {
  dados: object[];
  x: EixoX;
  linhas?: LinhaReferencia[];
  mostrarPontos?: boolean;
}) {
  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm h-[400px] flex flex-col">
      <h2 className="text-lg font-bold text-blue-900 mb-6">Correlação Multi-Sonda de Corrosão (%)</h2>
      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={dados} margin={{ bottom: 30 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
            <XAxis {...eixoXProps(x)} />
            <YAxis stroke="#94a3b8" fontSize={12} unit="%" domain={[0, 100]} tick={{ fill: '#64748b', fontWeight: 500 }} />
            <Tooltip contentStyle={ESTILO_TOOLTIP} labelFormatter={x.formatar} formatter={(v) => `${fmt(v, 1)}%`} />
            <Legend verticalAlign="top" height={36} iconType="circle" />
            <Linhas linhas={linhas} />
            <Line
              type="monotone"
              dataKey="desgaste_percentual"
              name="UT"
              stroke="#003366"
              strokeWidth={3}
              dot={mostrarPontos ? { r: 3, fill: '#003366' } : false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="desgaste_er_percentual"
              name="ER"
              stroke="#f97316"
              strokeWidth={2}
              dot={mostrarPontos ? { r: 3, fill: '#f97316' } : false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
