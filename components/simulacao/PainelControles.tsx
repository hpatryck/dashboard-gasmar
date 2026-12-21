'use client';
import Link from 'next/link';
import { ExternalLink, Pause, Play, RotateCcw } from 'lucide-react';
import {
  type Ambiente,
  FAIXAS,
  LIMIARES_NIVEL,
  ROTULO_NIVEL,
  anosAteDesgaste,
  categoriaISO,
  foraDaFaixa,
  vidaRemanescente,
} from '@/lib/simulacao/motor';
import { PRESETS } from '@/lib/simulacao/presets';
import { HORIZONTE_ANOS, type Simulacao, VELOCIDADES } from './useSimulacao';
import { COR_NIVEL } from './cores';

const fmt = (v: number, casas = 1) =>
  Number.isFinite(v) ? v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }) : '∞';

const PASSOS_LOG = 1000;

function Slider({
  rotulo,
  valor,
  unidade,
  min,
  max,
  passo = 0.1,
  log = false,
  casas = 1,
  desabilitado = false,
  dica,
  onChange,
}: {
  rotulo: string;
  valor: number;
  unidade: string;
  min: number;
  max: number;
  passo?: number;
  log?: boolean;
  casas?: number;
  desabilitado?: boolean;
  dica?: string;
  onChange: (v: number) => void;
}) {
  // em escala log o slider vai de 0 a PASSOS_LOG e o valor é min·(max/min)^(pos/PASSOS_LOG)
  const pos = log ? Math.round((Math.log(valor / min) / Math.log(max / min)) * PASSOS_LOG) : valor;
  const converter = (p: number) => {
    if (!log) return p;
    const v = min * Math.pow(max / min, p / PASSOS_LOG);
    return Math.round(v * 10) / 10;
  };
  return (
    <label className={`block ${desabilitado ? 'opacity-50' : ''}`}>
      <div className="flex justify-between items-baseline text-sm">
        <span className="font-medium text-slate-700">{rotulo}</span>
        <span className="font-mono font-semibold text-blue-900">
          {fmt(valor, casas)} <span className="text-xs text-slate-500">{unidade}</span>
        </span>
      </div>
      <input
        type="range"
        className="w-full accent-blue-900"
        min={log ? 0 : min}
        max={log ? PASSOS_LOG : max}
        step={log ? 1 : passo}
        value={pos}
        disabled={desabilitado}
        onChange={(e) => onChange(converter(Number(e.target.value)))}
      />
      <div className="flex justify-between text-[10px] text-slate-400 -mt-1">
        <span>{fmt(min, casas)}</span>
        {dica && <span>{dica}</span>}
        <span>{fmt(max, casas)}</span>
      </div>
    </label>
  );
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-slate-100 pt-4">
      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">{titulo}</h3>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Linha({ rotulo, valor, destaque }: { rotulo: string; valor: React.ReactNode; destaque?: string }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-slate-500">{rotulo}</span>
      <span className={`font-mono font-semibold ${destaque ?? 'text-slate-800'}`}>{valor}</span>
    </div>
  );
}

export function PainelControles({ sim }: { sim: Simulacao }) {
  const { parametros: p, estado, envio } = sim;
  const amb = p.ambiente;
  const set = (k: keyof Ambiente) => (v: number) => sim.setAmbiente({ [k]: v });
  const fora = foraDaFaixa(amb);

  const presetAtivo = PRESETS.find((pr) => (Object.keys(amb) as (keyof Ambiente)[]).every((k) => pr.ambiente[k] === amb[k]));
  const vr = vidaRemanescente(estado.espessura, p.tMin, sim.rAtual / 1000);
  const latMediana = envio.latencias.length
    ? [...envio.latencias].sort((a, b) => a - b)[Math.floor(envio.latencias.length / 2)]
    : null;

  return (
    <div className="h-full overflow-y-auto bg-white border-l border-slate-200 p-5 space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold text-blue-900 leading-tight">Simulador de corrosão</h1>
          <p className="text-xs text-violet-600 font-medium">Gêmeo digital em sentido amplo · ISO 9223</p>
        </div>
        <Link
          href="/simulacao/dashboard"
          target="_blank"
          className="flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
        >
          Dashboard <ExternalLink size={12} />
        </Link>
      </div>

      {/* Controles de tempo */}
      <div className="space-y-3">
        <div className="flex gap-2">
          {sim.rodando ? (
            <button onClick={sim.pausar} className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-semibold">
              <Pause size={18} /> Pausar
            </button>
          ) : (
            <button
              onClick={sim.play}
              disabled={sim.terminou}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-blue-900 hover:bg-blue-800 disabled:bg-slate-300 text-white font-semibold"
            >
              <Play size={18} /> {sim.iniciada ? 'Continuar' : 'Iniciar'}
            </button>
          )}
          <button
            onClick={sim.novaSimulacao}
            title="Apaga os dados da simulação e volta ao ano 0"
            className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-sm"
          >
            <RotateCcw size={16} /> Nova simulação
          </button>
        </div>
        <div>
          <div className="flex justify-between text-xs text-slate-500 mb-1">
            <span>Velocidade (anos simulados por segundo)</span>
          </div>
          <div className="grid grid-cols-5 gap-1">
            {VELOCIDADES.map((v) => (
              <button
                key={v}
                onClick={() => sim.setVelocidade(v)}
                className={`py-1.5 rounded-md text-sm font-mono ${sim.velocidade === v ? 'bg-blue-900 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'}`}
              >
                {fmt(v, v < 1 ? 1 : 0)}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="flex justify-between text-xs text-slate-500 mb-1">
            <span>Tempo simulado</span>
            <span className="font-mono">{fmt(estado.anos)} / {HORIZONTE_ANOS} anos</span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full bg-blue-900 transition-[width] duration-100" style={{ width: `${(estado.anos / HORIZONTE_ANOS) * 100}%` }} />
          </div>
        </div>
      </div>

      <Secao titulo="Cenário">
        <div className="grid grid-cols-2 gap-2">
          {PRESETS.map((pr) => (
            <button
              key={pr.id}
              onClick={() => sim.setAmbiente(pr.ambiente, pr.nome)}
              title={pr.descricao}
              className={`text-left px-3 py-2 rounded-lg border text-sm ${presetAtivo?.id === pr.id ? 'border-blue-900 bg-blue-50 text-blue-900' : 'border-slate-200 hover:bg-slate-50 text-slate-700'}`}
            >
              <div className="font-semibold leading-tight">{pr.nome}</div>
              <div className="text-[10px] text-slate-500 leading-tight mt-0.5">{pr.descricao}</div>
            </button>
          ))}
        </div>
      </Secao>

      <Secao titulo="Ambiente (faixas de validade da ISO 9223)">
        <Slider rotulo="Temperatura (T)" valor={amb.T} unidade="°C" min={FAIXAS.T.min} max={FAIXAS.T.max} onChange={set('T')} />
        <Slider rotulo="Umidade relativa (RH)" valor={amb.RH} unidade="%" min={FAIXAS.RH.min} max={FAIXAS.RH.max} passo={1} casas={0} onChange={set('RH')} />
        <Slider rotulo="Cloretos / maresia (Sd)" valor={amb.Sd} unidade="mg/(m²·dia)" min={FAIXAS.Sd.min} max={FAIXAS.Sd.max} log dica="escala log" onChange={set('Sd')} />
        <Slider rotulo="SO₂ / poluição industrial (Pd)" valor={amb.Pd} unidade="mg/(m²·dia)" min={FAIXAS.Pd.min} max={FAIXAS.Pd.max} log dica="escala log" onChange={set('Pd')} />
        {fora.length > 0 && <p className="text-xs text-red-600">Fora da faixa da norma: {fora.join(', ')}</p>}
      </Secao>

      <Secao titulo="Tanque">
        <Slider
          rotulo="Espessura nominal (t₀ = t_nom)"
          valor={p.tNom}
          unidade="mm"
          min={2}
          max={20}
          passo={0.5}
          desabilitado={sim.iniciada}
          onChange={(v) => sim.setEspessuras({ tNom: v, t0: v })}
        />
        <Slider
          rotulo="Espessura mínima admissível (t_min)"
          valor={p.tMin}
          unidade="mm"
          min={0.5}
          max={Math.max(0.6, p.tNom - 0.5)}
          passo={0.1}
          casas={1}
          desabilitado={sim.iniciada}
          onChange={(v) => sim.setEspessuras({ tMin: v })}
        />
        {sim.iniciada && <p className="text-[11px] text-slate-500">Para mudar as espessuras, clique em “Nova simulação”.</p>}
      </Secao>

      <Secao titulo="Resultado do modelo">
        <Linha rotulo="Taxa de corrosão (r_corr)" valor={`${fmt(sim.rAtual)} µm/ano`} />
        <Linha rotulo="Categoria ISO 9223" valor={categoriaISO(sim.rAtual)} destaque="text-violet-700" />
        <Linha rotulo="Espessura atual" valor={`${fmt(estado.espessura, 3)} mm`} />
        <Linha rotulo="Desgaste" valor={`${fmt(sim.desgasteAtual)} %`} />
        <Linha rotulo="Nível" valor={ROTULO_NIVEL[sim.nivelAtual]} destaque={COR_NIVEL[sim.nivelAtual].texto} />
        <Linha rotulo="Vida remanescente (API 653)" valor={`${fmt(vr)} anos`} />
        <div className="rounded-lg bg-slate-50 p-3 space-y-1">
          <p className="text-[11px] font-semibold text-slate-500 mb-1">Com a taxa atual, cada alerta dispara em:</p>
          {(['ATENCAO', 'CRITICO', 'SUBSTITUIR'] as const).map((n) => (
            <Linha
              key={n}
              rotulo={`${ROTULO_NIVEL[n]} (${LIMIARES_NIVEL[n]}%)`}
              valor={`${fmt(anosAteDesgaste(LIMIARES_NIVEL[n], p.tNom, sim.rAtual, p.t0))} anos`}
              destaque={COR_NIVEL[n].texto}
            />
          ))}
        </div>
      </Secao>

      <Secao titulo="Envio à nuvem (HTTPS, 1 leitura por ano simulado)">
        <Linha rotulo="Enviadas" valor={envio.enviados} />
        <Linha rotulo="Sucesso / falhas" valor={`${envio.sucesso} / ${envio.falhas}`} destaque={envio.falhas ? 'text-red-600' : undefined} />
        <Linha rotulo="Latência mediana" valor={latMediana === null ? '–' : `${fmt(latMediana, 0)} ms`} />
      </Secao>
    </div>
  );
}
