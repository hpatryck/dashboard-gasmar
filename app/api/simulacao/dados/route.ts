import { neon } from '@neondatabase/serverless';
import { NextResponse } from 'next/server';
import { validarLeitura } from '@/lib/simulacao/leitura';

/**
 * API do gêmeo digital (em sentido amplo).
 * Usa a tabela leituras_simulacao, separada de leituras_sensor (protótipo real),
 * para que os dados simulados nunca apareçam no dashboard real.
 *
 * POST   grava uma leitura (mesmo JSON do protótipo + campos da simulação)
 * GET    devolve a simulação atual, ordenada pelo tempo simulado
 * DELETE apaga tudo ("Nova simulação")
 */

export const dynamic = 'force-dynamic';

/** Teto de leituras devolvidas pelo GET (100 anos a 1 leitura/ano ≈ 100 linhas). */
const LIMITE_GET = 2000;

export async function POST(request: Request) {
  let corpo: unknown;
  try {
    corpo = await request.json();
  } catch {
    return NextResponse.json({ error: 'JSON inválido' }, { status: 400 });
  }

  const v = validarLeitura(corpo);
  if (!v.ok) return NextResponse.json({ error: v.erro }, { status: 400 });
  const l = v.leitura;

  try {
    const sql = neon(process.env.DATABASE_URL!);
    await sql`
      INSERT INTO leituras_simulacao (
        espessura_mm, desgaste_percentual, desgaste_er_percentual, temperatura, umidade, tensao,
        espessura_nominal_mm, espessura_minima_mm, tempo_simulado_anos, so2, cloretos, taxa_corrosao_um_ano, categoria_iso, nivel,
        vida_remanescente_anos, cenario
      ) VALUES (
        ${l.esp_ut}, ${l.desg_ut}, ${l.desg_er}, ${l.temp}, ${l.umid}, ${l.tensao},
        ${l.esp_nom}, ${l.esp_min}, ${l.tempo_simulado_anos}, ${l.so2}, ${l.cloretos}, ${l.taxa_corrosao_um_ano},
        ${l.categoria_iso}, ${l.nivel}, ${l.vida_remanescente_anos}, ${l.cenario}
      )
    `;
    return NextResponse.json({ message: 'Sucesso' }, { status: 201 });
  } catch (error) {
    console.error('Erro no POST da simulação:', error);
    return NextResponse.json({ error: 'Erro no POST' }, { status: 500 });
  }
}

export async function GET() {
  try {
    const sql = neon(process.env.DATABASE_URL!);
    const dados = await sql`
      SELECT id, espessura_mm, desgaste_percentual, desgaste_er_percentual, temperatura, umidade,
             tensao, espessura_nominal_mm, espessura_minima_mm, tempo_simulado_anos, so2, cloretos, taxa_corrosao_um_ano, categoria_iso, nivel,
             vida_remanescente_anos, cenario, criado_em
      FROM leituras_simulacao
      ORDER BY tempo_simulado_anos ASC, id ASC
      LIMIT ${LIMITE_GET}
    `;
    return NextResponse.json(dados);
  } catch (error) {
    console.error('Erro no GET da simulação:', error);
    return NextResponse.json({ error: 'Erro no GET' }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const sql = neon(process.env.DATABASE_URL!);
    await sql`TRUNCATE leituras_simulacao RESTART IDENTITY`;
    return NextResponse.json({ message: 'Simulação apagada' });
  } catch (error) {
    console.error('Erro no DELETE da simulação:', error);
    return NextResponse.json({ error: 'Erro no DELETE' }, { status: 500 });
  }
}
