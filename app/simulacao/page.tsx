'use client';
import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { AlertTriangle, Eye, Move3d, ZoomOut } from 'lucide-react';
import { ROTULO_NIVEL } from '@/lib/simulacao/motor';
import { PainelControles } from '@/components/simulacao/PainelControles';
import { useSimulacao } from '@/components/simulacao/useSimulacao';
import { COR_NIVEL } from '@/components/simulacao/cores';
import type { ModoCamera } from '@/components/simulacao/cena/Cena';

// A cena usa WebGL (só existe no navegador): carregada sem renderização no servidor.
const Cena = dynamic(() => import('@/components/simulacao/cena/Cena'), {
  ssr: false,
  loading: () => <div className="h-full grid place-items-center text-slate-400">Carregando cena 3D…</div>,
});

const fmt = (v: number, casas = 1) => v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

export default function PaginaSimulacao() {
  const sim = useSimulacao();
  const [modo, setModo] = useState<ModoCamera>('geral');

  // Esc sai do zoom (vai para a vista lateral do tanque)
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModo((m) => (m === 'zoom' ? 'lateral' : m));
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  const cor = COR_NIVEL[sim.nivelAtual];

  return (
    <div className="h-screen w-full flex bg-slate-900 text-slate-800 overflow-hidden">
      <div className="relative flex-1 min-w-0">
        <Cena desgastePct={sim.desgasteAtual} ambiente={sim.parametros.ambiente} modo={modo} onModo={setModo} />

        {/* Tempo e nível sobre a cena */}
        <div className="absolute top-4 left-4 flex items-center gap-3 pointer-events-none">
          <div className="rounded-xl bg-white/90 backdrop-blur px-4 py-2.5 shadow">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Tempo simulado</div>
            <div className="text-2xl font-bold font-mono text-blue-900">{fmt(sim.estado.anos)} <span className="text-sm">anos</span></div>
          </div>
          <div className="rounded-xl bg-white/90 backdrop-blur px-4 py-2.5 shadow">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">Desgaste</div>
            <div className="flex items-center gap-2">
              <span className={`w-3 h-3 rounded-full ${cor.fundo}`} />
              <span className="text-2xl font-bold font-mono text-slate-800">{fmt(sim.desgasteAtual)}%</span>
              <span className={`text-sm font-bold ${cor.texto}`}>{ROTULO_NIVEL[sim.nivelAtual]}</span>
            </div>
          </div>
        </div>

        {/* Aviso de mudança de nível */}
        {sim.aviso && (
          <div
            key={sim.aviso.id}
            className={`absolute top-4 left-1/2 -translate-x-1/2 flex items-center gap-3 rounded-xl px-5 py-3 text-white shadow-2xl animate-pulse ${COR_NIVEL[sim.aviso.nivel].fundo}`}
          >
            <AlertTriangle size={22} />
            <div>
              <div className="font-bold">Alerta: nível {ROTULO_NIVEL[sim.aviso.nivel]}</div>
              <div className="text-xs opacity-90">Atingido em {fmt(sim.aviso.anos, 0)} anos · enviado ao dashboard da simulação</div>
            </div>
          </div>
        )}

        {/* Câmera */}
        <div className="absolute bottom-4 left-4 flex gap-2">
          {modo === 'zoom' ? (
            <button
              onClick={() => setModo('lateral')}
              className="flex items-center gap-2 rounded-lg bg-white/90 hover:bg-white px-4 py-2 text-sm font-semibold text-blue-900 shadow"
            >
              <ZoomOut size={16} /> Sair do zoom (Esc)
            </button>
          ) : (
            <>
              <button
                onClick={() => setModo('geral')}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium shadow ${modo === 'geral' ? 'bg-blue-900 text-white' : 'bg-white/90 hover:bg-white text-slate-700'}`}
              >
                <Move3d size={16} /> Vista geral
              </button>
              <button
                onClick={() => setModo('lateral')}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium shadow ${modo === 'lateral' ? 'bg-blue-900 text-white' : 'bg-white/90 hover:bg-white text-slate-700'}`}
              >
                <Eye size={16} /> Vista lateral
              </button>
              <span className="self-center rounded-lg bg-black/40 px-3 py-2 text-xs text-white">
                Clique no protótipo (caixa no costado do tanque) para aproximar · arraste para girar
              </span>
            </>
          )}
        </div>
      </div>

      <div className="w-[380px] shrink-0 h-full">
        <PainelControles sim={sim} />
      </div>
    </div>
  );
}
