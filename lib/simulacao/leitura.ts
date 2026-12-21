/**
 * Passo de tempo da simulação e montagem da leitura enviada à nuvem.
 *
 * Funções puras (o ruído da sonda ER é injetável para os testes).
 *
 * Integração no tempo: a espessura avança em passos, t ← t − r_corr·Δτ/1000.
 * Com o ambiente constante, isso é exatamente a eq. 7 (t = t0 − r·τ/1000).
 * Se o usuário mexer nos sliders durante a simulação, a taxa muda dali em diante,
 * sem "saltos" na espessura já perdida.
 */
import {
  Ambiente,
  CategoriaISO,
  Nivel,
  categoriaISO,
  desgaste,
  nivel,
  rCorr,
  taxaCorrosao,
  vidaRemanescente,
} from './motor';

/** VSYS fixo na simulação (alimentação USB do Pico W). Não vem do modelo. */
export const TENSAO_SIMULADA_V = 5.0;

/** Amplitude do ruído da sonda ER simulada, em pontos percentuais (±). */
export const RUIDO_ER_PP = 1.5;

export interface Parametros {
  ambiente: Ambiente;
  /** Espessura inicial, em mm. */
  t0: number;
  /** Espessura nominal (base do desgaste %), em mm. */
  tNom: number;
  /** Espessura mínima admissível (API 653), em mm. */
  tMin: number;
  /** Nome do cenário/preset, só para registro. */
  cenario?: string;
}

export interface EstadoSimulacao {
  /** Tempo simulado τ, em anos. */
  anos: number;
  /** Espessura atual, em mm. */
  espessura: number;
  /** Espessura e tempo da leitura anterior, para a eq. 1. */
  anterior: { anos: number; espessura: number } | null;
}

export function estadoInicial(p: Parametros): EstadoSimulacao {
  return { anos: 0, espessura: p.t0, anterior: null };
}

/** Avança a simulação em dtAnos com o ambiente atual. */
export function avancar(e: EstadoSimulacao, p: Parametros, dtAnos: number): EstadoSimulacao {
  if (dtAnos <= 0) return e;
  const r = rCorr(p.ambiente);
  return {
    anos: e.anos + dtAnos,
    espessura: Math.max(0, e.espessura - (r * dtAnos) / 1000),
    anterior: { anos: e.anos, espessura: e.espessura },
  };
}

/**
 * Avança dtAnos, parando em cada múltiplo exato de intervaloAmostra (ex.: cada 1 ano)
 * para gerar uma leitura. Não passa do horizonte.
 * Usado pela animação: cada quadro avança um pouco, e só os instantes de amostra
 * viram leituras enviadas à nuvem (não se envia a cada quadro).
 */
export function avancarComAmostras(
  e: EstadoSimulacao,
  p: Parametros,
  dtAnos: number,
  horizonte: number,
  intervaloAmostra = 1,
  aleatorio: () => number = Math.random,
): { estado: EstadoSimulacao; amostras: LeituraSimulada[] } {
  const EPS = 1e-9;
  const amostras: LeituraSimulada[] = [];
  let restante = dtAnos;
  while (restante > EPS && e.anos < horizonte - EPS) {
    const proxima = (Math.floor(e.anos / intervaloAmostra + EPS) + 1) * intervaloAmostra;
    const passo = Math.min(restante, proxima - e.anos, horizonte - e.anos);
    e = avancar(e, p, passo);
    restante -= passo;
    const k = Math.round(e.anos / intervaloAmostra);
    if (Math.abs(e.anos - k * intervaloAmostra) < EPS) {
      e = { ...e, anos: k * intervaloAmostra }; // remove erro de arredondamento acumulado
      amostras.push(montarLeitura(e, p, aleatorio));
    }
  }
  return { estado: e, amostras };
}

/**
 * Leitura no mesmo formato JSON do protótipo (esp_ut, desg_ut, desg_er, temp, umid, tensao),
 * mais os campos exclusivos da simulação.
 */
export interface LeituraSimulada {
  esp_ut: number;
  desg_ut: number;
  desg_er: number;
  temp: number;
  umid: number;
  tensao: number;
  /** Espessura nominal usada no desgaste %, em mm. */
  esp_nom: number;
  /** Espessura mínima admissível, em mm. */
  esp_min: number;
  tempo_simulado_anos: number;
  so2: number;
  cloretos: number;
  taxa_corrosao_um_ano: number;
  categoria_iso: CategoriaISO;
  nivel: Nivel;
  /** null = vida remanescente infinita (sem corrosão). */
  vida_remanescente_anos: number | null;
  cenario: string | null;
}

/**
 * Monta a leitura a partir do estado.
 *
 * - desg_ut: (1 − t/t_nom)·100.
 * - desg_er: a sonda ER simulada acompanha o mesmo desgaste com um ruído uniforme de ±RUIDO_ER_PP.
 * - vida remanescente: eq. 2 com CR pela eq. 1 entre a leitura anterior e a atual
 *   (no primeiro instante, CR = r_corr/1000, a taxa do modelo).
 *
 * @param aleatorio gerador em [0, 1); trocar nos testes para resultado determinístico
 */
export function montarLeitura(
  e: EstadoSimulacao,
  p: Parametros,
  aleatorio: () => number = Math.random,
): LeituraSimulada {
  const r = rCorr(p.ambiente);
  const desgUT = desgaste(e.espessura, p.tNom);
  const ruido = (aleatorio() * 2 - 1) * RUIDO_ER_PP;
  const desgER = Math.min(100, Math.max(0, desgUT + ruido));

  const CR =
    e.anterior && e.anos > e.anterior.anos
      ? taxaCorrosao(e.anterior.espessura, e.espessura, e.anos - e.anterior.anos)
      : r / 1000;
  const vr = vidaRemanescente(e.espessura, p.tMin, CR);

  return {
    esp_ut: e.espessura,
    desg_ut: desgUT,
    desg_er: desgER,
    temp: p.ambiente.T,
    umid: p.ambiente.RH,
    tensao: TENSAO_SIMULADA_V,
    esp_nom: p.tNom,
    esp_min: p.tMin,
    tempo_simulado_anos: e.anos,
    so2: p.ambiente.Pd,
    cloretos: p.ambiente.Sd,
    taxa_corrosao_um_ano: r,
    categoria_iso: categoriaISO(r),
    nivel: nivel(desgUT),
    vida_remanescente_anos: Number.isFinite(vr) ? vr : null,
    cenario: p.cenario ?? null,
  };
}

const CAMPOS_NUMERICOS = [
  'esp_ut',
  'desg_ut',
  'desg_er',
  'temp',
  'umid',
  'tensao',
  'esp_nom',
  'esp_min',
  'tempo_simulado_anos',
  'so2',
  'cloretos',
  'taxa_corrosao_um_ano',
] as const;

const CATEGORIAS: readonly string[] = ['C1', 'C2', 'C3', 'C4', 'C5', 'CX'];
const NIVEIS: readonly string[] = ['OK', 'ATENCAO', 'CRITICO', 'SUBSTITUIR'];

/** Valida o corpo do POST da simulação. Retorna a leitura ou uma mensagem de erro. */
export function validarLeitura(
  corpo: unknown,
): { ok: true; leitura: LeituraSimulada } | { ok: false; erro: string } {
  if (typeof corpo !== 'object' || corpo === null) return { ok: false, erro: 'JSON inválido' };
  const c = corpo as Record<string, unknown>;

  for (const k of CAMPOS_NUMERICOS) {
    if (typeof c[k] !== 'number' || !Number.isFinite(c[k])) {
      return { ok: false, erro: `Campo numérico ausente ou inválido: ${k}` };
    }
  }
  if (typeof c.categoria_iso !== 'string' || !CATEGORIAS.includes(c.categoria_iso)) {
    return { ok: false, erro: 'categoria_iso inválida' };
  }
  if (typeof c.nivel !== 'string' || !NIVEIS.includes(c.nivel)) {
    return { ok: false, erro: 'nivel inválido' };
  }
  const vr = c.vida_remanescente_anos;
  if (vr !== null && (typeof vr !== 'number' || !Number.isFinite(vr))) {
    return { ok: false, erro: 'vida_remanescente_anos inválida' };
  }
  const cenario = c.cenario;
  if (cenario !== undefined && cenario !== null && typeof cenario !== 'string') {
    return { ok: false, erro: 'cenario inválido' };
  }

  return {
    ok: true,
    leitura: {
      ...(Object.fromEntries(CAMPOS_NUMERICOS.map((k) => [k, c[k]])) as Pick<
        LeituraSimulada,
        (typeof CAMPOS_NUMERICOS)[number]
      >),
      categoria_iso: c.categoria_iso as CategoriaISO,
      nivel: c.nivel as Nivel,
      vida_remanescente_anos: vr as number | null,
      cenario: typeof cenario === 'string' ? cenario.slice(0, 100) : null,
    },
  };
}
