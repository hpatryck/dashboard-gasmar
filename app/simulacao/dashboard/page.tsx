'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Bell,
  Clock,
  Cpu,
  Download,
  Droplets,
  Factory,
  Hourglass,
  ShieldAlert,
  Thermometer,
  Trash2,
  Waves,
  Zap,
} from 'lucide-react';
import { CardER, CardUT, CardValor } from '@/components/dashboard/Cards';
import { GraficoEspessura, GraficoMultiSonda } from '@/components/dashboard/Graficos';
import { ESTILO_NIVEL, type EixoX, type LeituraBase } from '@/components/dashboard/tipos';
import { extrairAlertas } from '@/lib/simulacao/alertas';
import { LIMIARES_NIVEL, nivel as calcularNivel, type CategoriaISO, type Nivel } from '@/lib/simulacao/motor';

/** Linha de leituras_simulacao como chega do GET /api/simulacao/dados. */
interface LeituraSimulacao extends LeituraBase {
  espessura_nominal_mm: number;
  espessura_minima_mm: number;
  tempo_simulado_anos: number;
  so2: number;
  cloretos: number;
  taxa_corrosao_um_ano: number;
  categoria_iso: CategoriaISO;
  nivel: Nivel;
  vida_remanescente_anos: number | null;
  cenario: string | null;
}

const INTERVALO_POLLING_MS = 2000;

const fmt = (v: number, casas = 1) => v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

const EIXO_ANOS: EixoX = {
  chave: 'tempo_simulado_anos',
  tipo: 'number',
  formatar: (v) => `${fmt(Number(v), 0)} a`,
  rotulo: 'Tempo simulado (anos)',
};

const DESCRICAO_ISO: Record<CategoriaISO, string> = {
  C1: 'muito baixa',
  C2: 'baixa',
  C3: 'média',
  C4: 'alta',
  C5: 'muito alta',
  CX: 'extrema',
};

export default function DashboardSimulacao() {
  const [dados, setDados] = useState<LeituraSimulacao[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [ultimaAtualizacao, setUltimaAtualizacao] = useState<Date | null>(null);

  const buscar = useCallback(async () => {
    try {
      const res = await fetch('/api/simulacao/dados', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setDados(await res.json());
      setErro(null);
      setUltimaAtualizacao(new Date());
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'erro desconhecido');
    }
  }, []);

  useEffect(() => {
    buscar();
    const id = setInterval(buscar, INTERVALO_POLLING_MS);
    return () => clearInterval(id);
  }, [buscar]);

  const atual = dados.length > 0 ? dados[dados.length - 1] : null;
  const alertas = useMemo(() => extrairAlertas(dados), [dados]);

  const apagar = async () => {
    if (!confirm('Apagar todos os dados da simulação? O dashboard real não é afetado.')) return;
    await fetch('/api/simulacao/dados', { method: 'DELETE' });
    buscar();
  };

  const exportarCSV = () => {
    if (dados.length === 0) return alert('Não há dados para exportar.');
    const cabecalho = [
      'Tempo simulado (anos)', 'Espessura UT (mm)', 'Desgaste UT (%)', 'Desgaste ER (%)', 'Nivel',
      'Temperatura (C)', 'Umidade (%)', 'SO2 Pd (mg/m2.dia)', 'Cloretos Sd (mg/m2.dia)',
      'r_corr (um/ano)', 'Categoria ISO', 'Vida remanescente (anos)', 't_nom (mm)', 't_min (mm)', 'Cenario', 'Registrado em',
    ];
    const linhas = dados.map((d) => [
      d.tempo_simulado_anos.toFixed(3), d.espessura_mm.toFixed(4), d.desgaste_percentual.toFixed(3),
      d.desgaste_er_percentual.toFixed(3), d.nivel, d.temperatura.toFixed(2), d.umidade.toFixed(2),
      d.so2.toFixed(2), d.cloretos.toFixed(2), d.taxa_corrosao_um_ano.toFixed(3), d.categoria_iso,
      d.vida_remanescente_anos === null ? '' : d.vida_remanescente_anos.toFixed(2),
      d.espessura_nominal_mm, d.espessura_minima_mm, `"${(d.cenario ?? '').replace(/"/g, '""')}"`,
      new Date(d.criado_em).toISOString(),
    ].join(','));
    const csv = '\uFEFF' + [cabecalho.join(','), ...linhas].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `Simulacao_Corrosao_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tNom = atual?.espessura_nominal_mm ?? 10;
  const tMin = atual?.espessura_minima_mm ?? 0;
  const tSubstituir = tNom * (1 - LIMIARES_NIVEL.SUBSTITUIR / 100);
  // Quando t_min coincide com o limiar SUBSTITUIR, uma linha só (os rótulos se sobreporiam).
  const tMinIgual = Math.abs(tMin - tSubstituir) < 1e-6;
  const linhasEspessura = atual
    ? [
        { y: tNom * (1 - LIMIARES_NIVEL.ATENCAO / 100), rotulo: 'ATENÇÃO', cor: '#d97706' },
        { y: tNom * (1 - LIMIARES_NIVEL.CRITICO / 100), rotulo: 'CRÍTICO', cor: '#ea580c' },
        { y: tSubstituir, rotulo: tMinIgual ? 'SUBSTITUIR = t_min' : 'SUBSTITUIR', cor: '#dc2626' },
        ...(tMinIgual ? [] : [{ y: tMin, rotulo: 't_min', cor: '#7c3aed' }]),
      ]
    : undefined;
  const linhasDesgaste = [
    { y: LIMIARES_NIVEL.ATENCAO, rotulo: '20%', cor: '#d97706' },
    { y: LIMIARES_NIVEL.CRITICO, rotulo: '50%', cor: '#ea580c' },
    { y: LIMIARES_NIVEL.SUBSTITUIR, rotulo: '75%', cor: '#dc2626' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans">
      <div className="p-4 md:p-8">
        {/* Cabeçalho */}
        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center mb-8 gap-6 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
          <div className="flex items-center gap-6">
            <div>
              <h1 className="text-2xl font-bold text-blue-900 tracking-tight">Monitoramento de Corrosão: Simulação</h1>
              <p className="text-violet-600 font-medium text-sm">
                Gêmeo digital em sentido amplo · ISO 9223 · {atual?.cenario ?? 'sem cenário'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link href="/simulacao" className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-lg text-sm font-medium">
              Abrir simulador
            </Link>
            <button onClick={exportarCSV} className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-sm font-medium">
              <Download size={16} /> CSV
            </button>
            <button onClick={apagar} className="flex items-center gap-2 px-4 py-2 bg-red-50 hover:bg-red-100 text-red-700 rounded-lg text-sm font-medium">
              <Trash2 size={16} /> Apagar dados
            </button>
            <div className="flex flex-col items-end gap-1 bg-violet-50 px-5 py-2.5 rounded-lg border border-violet-100 text-violet-800">
              <div className="flex items-center gap-2">
                <div className={`w-2.5 h-2.5 rounded-full ${erro ? 'bg-red-500' : 'bg-violet-500 animate-pulse'}`} />
                <span className="text-sm font-bold">{erro ? `Sem conexão (${erro})` : 'Pico W simulado'}</span>
              </div>
              <div className="flex items-center gap-1 text-violet-600">
                <Zap size={14} />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  VSYS: {fmt(atual?.tensao ?? 0, 2)} V (fixo)
                </span>
              </div>
            </div>
          </div>
        </div>

        {!atual ? (
          <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-500">
            <Cpu className="mx-auto mb-4 text-slate-300" size={48} />
            <p className="font-medium">Nenhuma leitura simulada ainda.</p>
            <p className="text-sm mt-1">
              Abra o <Link href="/simulacao" className="text-blue-700 underline">simulador</Link> e dê play.
            </p>
          </div>
        ) : (
          <>
            {/* Cards do protótipo (mesmos do dashboard real) */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 mb-6">
              <CardUT espessura={atual.espessura_mm} desgaste={atual.desgaste_percentual} nivel={atual.nivel} />
              <CardER desgaste={atual.desgaste_er_percentual} nivel={calcularNivel(atual.desgaste_er_percentual)} />
              <CardValor
                titulo="Temperatura"
                valor={fmt(atual.temperatura)}
                unidade="°C"
                icone={<Thermometer className="text-rose-500" size={20} />}
                fundoIcone="bg-rose-50"
              />
              <CardValor
                titulo="Umidade"
                valor={fmt(atual.umidade)}
                unidade="%"
                icone={<Droplets className="text-cyan-500" size={20} />}
                fundoIcone="bg-cyan-50"
              />
            </div>

            {/* Cards exclusivos da simulação */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 mb-8">
              <CardValor
                titulo="Tempo simulado"
                valor={fmt(atual.tempo_simulado_anos)}
                unidade="anos"
                icone={<Clock className="text-blue-700" size={20} />}
                fundoIcone="bg-blue-50"
                rodape={ultimaAtualizacao && `Atualizado às ${ultimaAtualizacao.toLocaleTimeString('pt-BR')}`}
              />
              <CardValor
                titulo="Categoria ISO 9223"
                valor={atual.categoria_iso}
                icone={<ShieldAlert className="text-violet-600" size={20} />}
                fundoIcone="bg-violet-50"
                rodape={`Corrosividade ${DESCRICAO_ISO[atual.categoria_iso]} · r_corr = ${fmt(atual.taxa_corrosao_um_ano)} µm/ano`}
              />
              <CardValor
                titulo="Vida remanescente"
                valor={atual.vida_remanescente_anos === null ? '∞' : fmt(atual.vida_remanescente_anos)}
                unidade="anos"
                icone={<Hourglass className="text-amber-600" size={20} />}
                fundoIcone="bg-amber-50"
                rodape={`API 653 · t_min = ${fmt(tMin, 2)} mm`}
              />
              <CardValor
                titulo="Contaminantes"
                valor={fmt(atual.cloretos, 0)}
                unidade="Sd"
                icone={<Waves className="text-sky-600" size={20} />}
                fundoIcone="bg-sky-50"
                rodape={
                  <span className="flex items-center gap-1.5">
                    <Factory size={14} /> SO₂: Pd = {fmt(atual.so2)} · cloretos em mg/(m²·dia)
                  </span>
                }
              />
            </div>

            {/* Gráficos */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-8">
              <GraficoEspessura dados={dados} x={EIXO_ANOS} yMax={Math.ceil(Math.max(tNom, dados[0].espessura_mm))} linhas={linhasEspessura} />
              <GraficoMultiSonda dados={dados} x={EIXO_ANOS} linhas={linhasDesgaste} mostrarPontos={dados.length <= 60} />
            </div>

            {/* Alertas */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
              <h2 className="text-lg font-bold text-blue-900 mb-4 flex items-center gap-2">
                <Bell size={20} /> Alertas da simulação
              </h2>
              {alertas.length === 0 ? (
                <p className="text-slate-500 text-sm">Nenhum alerta até agora. Tanque em nível OK.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {[...alertas].reverse().map((a, i) => (
                    <li key={`${a.tipo}-${a.anos}-${i}`} className="py-3 flex items-center gap-3">
                      <AlertTriangle className={a.tipo === 't_min' ? 'text-violet-600' : ESTILO_NIVEL[a.nivel].icone} size={18} />
                      <span className="font-mono text-sm text-slate-500 w-24">{fmt(a.anos)} anos</span>
                      <span className={`text-sm font-semibold ${a.tipo === 't_min' ? 'text-violet-700' : ESTILO_NIVEL[a.nivel].texto}`}>
                        {a.mensagem}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
