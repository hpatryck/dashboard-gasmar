'use client';
/**
 * Estado e relógio da simulação. Só consome o motor (lib/simulacao); não desenha nada.
 *
 * - Tempo acelerado: `velocidade` anos simulados por segundo real.
 * - Envio à nuvem: uma leitura a cada 1 ano simulado, numa fila sequencial
 *   (nunca a cada quadro da animação).
 * - Nova simulação: apaga os dados da tabela de simulação e volta ao ano 0.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { type Ambiente, type Nivel, desgaste, nivel, rCorr } from '@/lib/simulacao/motor';
import {
  type EstadoSimulacao,
  type LeituraSimulada,
  type Parametros,
  avancarComAmostras,
  estadoInicial,
  montarLeitura,
} from '@/lib/simulacao/leitura';
import { PRESETS } from '@/lib/simulacao/presets';

export const HORIZONTE_ANOS = 100;
export const VELOCIDADES = [0.5, 1, 2, 5, 10] as const;
const URL_API = '/api/simulacao/dados';

export interface EstatisticasEnvio {
  enviados: number;
  sucesso: number;
  falhas: number;
  /** Latências dos envios bem-sucedidos, em ms. */
  latencias: number[];
}

export interface AvisoNivel {
  nivel: Nivel;
  anos: number;
  id: number;
}

const PARAMETROS_INICIAIS: Parametros = {
  ambiente: PRESETS[0].ambiente,
  t0: 10,
  tNom: 10,
  tMin: 2.5,
  cenario: PRESETS[0].nome,
};

export function useSimulacao() {
  const [parametros, setParametros] = useState<Parametros>(PARAMETROS_INICIAIS);
  const [estado, setEstado] = useState<EstadoSimulacao>(() => estadoInicial(PARAMETROS_INICIAIS));
  const [rodando, setRodando] = useState(false);
  const [velocidade, setVelocidade] = useState<number>(2);
  const [ultimaLeitura, setUltimaLeitura] = useState<LeituraSimulada | null>(null);
  const [envio, setEnvio] = useState<EstatisticasEnvio>({ enviados: 0, sucesso: 0, falhas: 0, latencias: [] });
  const [aviso, setAviso] = useState<AvisoNivel | null>(null);

  // refs lidas dentro do loop de animação (evitam recriar o loop a cada mudança)
  const estadoRef = useRef(estado);
  const parametrosRef = useRef(parametros);
  const velocidadeRef = useRef(velocidade);
  const nivelRef = useRef<Nivel>('OK');
  useEffect(() => { parametrosRef.current = parametros; }, [parametros]);
  useEffect(() => { velocidadeRef.current = velocidade; }, [velocidade]);

  // Fila sequencial de requisições. `geracao` invalida envios pendentes após "Nova simulação".
  const filaRef = useRef<Promise<unknown>>(Promise.resolve());
  const geracaoRef = useRef(0);

  const enviar = useCallback((leitura: LeituraSimulada) => {
    const geracao = geracaoRef.current;
    setEnvio((s) => ({ ...s, enviados: s.enviados + 1 }));
    filaRef.current = filaRef.current.then(async () => {
      if (geracao !== geracaoRef.current) return; // simulação foi reiniciada
      const inicio = performance.now();
      try {
        const res = await fetch(URL_API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(leitura),
        });
        const ms = performance.now() - inicio;
        if (geracao !== geracaoRef.current) return;
        setEnvio((s) =>
          res.ok
            ? { ...s, sucesso: s.sucesso + 1, latencias: [...s.latencias, ms] }
            : { ...s, falhas: s.falhas + 1 },
        );
      } catch {
        if (geracao === geracaoRef.current) setEnvio((s) => ({ ...s, falhas: s.falhas + 1 }));
      }
    });
  }, []);

  const registrar = useCallback(
    (leituras: LeituraSimulada[]) => {
      for (const l of leituras) {
        enviar(l);
        if (l.nivel !== nivelRef.current) {
          nivelRef.current = l.nivel;
          setAviso({ nivel: l.nivel, anos: l.tempo_simulado_anos, id: Date.now() + Math.random() });
        }
      }
      if (leituras.length) setUltimaLeitura(leituras[leituras.length - 1]);
    },
    [enviar],
  );

  // Loop de animação
  useEffect(() => {
    if (!rodando) return;
    let quadro = 0;
    let anterior = performance.now();
    const passo = (agora: number) => {
      // limita o Δt para não dar um salto enorme se a aba ficar em segundo plano
      const dtSeg = Math.min(0.1, (agora - anterior) / 1000);
      anterior = agora;
      const { estado: novo, amostras } = avancarComAmostras(
        estadoRef.current,
        parametrosRef.current,
        dtSeg * velocidadeRef.current,
        HORIZONTE_ANOS,
      );
      estadoRef.current = novo;
      setEstado(novo);
      registrar(amostras);
      if (novo.anos >= HORIZONTE_ANOS) {
        setRodando(false);
        return;
      }
      quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [rodando, registrar]);

  // Aviso some sozinho depois de alguns segundos
  useEffect(() => {
    if (!aviso) return;
    const id = setTimeout(() => setAviso(null), 5000);
    return () => clearTimeout(id);
  }, [aviso]);

  const play = useCallback(() => {
    if (estadoRef.current.anos >= HORIZONTE_ANOS) return;
    // leitura do ano 0, enviada uma única vez no início
    if (estadoRef.current.anos === 0 && !estadoRef.current.anterior) {
      // começar do ano 0 é uma nova simulação: apaga o que houver antes do primeiro envio
      filaRef.current = filaRef.current
        .then(() => fetch(URL_API, { method: 'DELETE' }))
        .catch(() => undefined);
      const l0 = montarLeitura(estadoRef.current, parametrosRef.current);
      nivelRef.current = l0.nivel;
      enviar(l0);
      setUltimaLeitura(l0);
      // marca que o ano 0 já foi enviado
      estadoRef.current = { ...estadoRef.current, anterior: { anos: 0, espessura: estadoRef.current.espessura } };
    }
    setRodando(true);
  }, [enviar]);

  const pausar = useCallback(() => setRodando(false), []);

  /** Nova simulação: para, apaga os dados da origem "simulação" na nuvem e volta ao ano 0. */
  const novaSimulacao = useCallback(async () => {
    setRodando(false);
    geracaoRef.current += 1;
    const apagar = filaRef.current.then(() => fetch(URL_API, { method: 'DELETE' }));
    filaRef.current = apagar.catch(() => undefined);
    const inicial = estadoInicial(parametrosRef.current);
    estadoRef.current = inicial;
    nivelRef.current = 'OK';
    setEstado(inicial);
    setUltimaLeitura(null);
    setAviso(null);
    setEnvio({ enviados: 0, sucesso: 0, falhas: 0, latencias: [] });
    try {
      await apagar;
    } catch {
      /* sem conexão: a simulação local continua funcionando */
    }
  }, []);

  const setAmbiente = useCallback((parcial: Partial<Ambiente>, cenario?: string) => {
    const p = parametrosRef.current;
    const novo = { ...p, ambiente: { ...p.ambiente, ...parcial }, cenario: cenario ?? 'Personalizado' };
    parametrosRef.current = novo;
    setParametros(novo);
  }, []);

  /** Espessuras só podem mudar no ano 0 (antes de começar). */
  const setEspessuras = useCallback((parcial: Partial<Pick<Parametros, 't0' | 'tNom' | 'tMin'>>) => {
    if (estadoRef.current.anos > 0 || estadoRef.current.anterior) return;
    const novo = { ...parametrosRef.current, ...parcial };
    novo.tMin = Math.min(novo.tMin, novo.tNom - 0.1);
    novo.t0 = Math.min(novo.t0, novo.tNom);
    parametrosRef.current = novo;
    setParametros(novo);
    const inicial = estadoInicial(novo);
    estadoRef.current = inicial;
    setEstado(inicial);
  }, []);

  // Grandezas instantâneas (a cada quadro) para a cena e o painel
  const r = rCorr(parametros.ambiente);
  const desgasteAtual = desgaste(estado.espessura, parametros.tNom);

  return {
    parametros,
    estado,
    rodando,
    velocidade,
    ultimaLeitura,
    envio,
    aviso,
    rAtual: r,
    desgasteAtual,
    nivelAtual: nivel(desgasteAtual),
    iniciada: estado.anos > 0 || estado.anterior !== null,
    terminou: estado.anos >= HORIZONTE_ANOS,
    play,
    pausar,
    novaSimulacao,
    setVelocidade,
    setAmbiente,
    setEspessuras,
  };
}

export type Simulacao = ReturnType<typeof useSimulacao>;
