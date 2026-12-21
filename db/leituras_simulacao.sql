-- Tabela dos dados do gêmeo digital (em sentido amplo).
-- Separada de leituras_sensor para não misturar dados simulados com os do protótipo.
-- As seis primeiras colunas de medida têm os mesmos nomes de leituras_sensor,
-- para que os componentes do dashboard possam ser reaproveitados.
-- Rodar uma vez no SQL Editor do Neon.

CREATE TABLE IF NOT EXISTS leituras_simulacao (
  id                      SERIAL PRIMARY KEY,

  -- mesmos campos do protótipo
  espessura_mm            DOUBLE PRECISION NOT NULL,
  desgaste_percentual     DOUBLE PRECISION NOT NULL,  -- desgaste UT, (1 - t/t_nom)*100
  desgaste_er_percentual  DOUBLE PRECISION NOT NULL,  -- derivado do desgaste UT + pequeno ruído
  temperatura             DOUBLE PRECISION NOT NULL,  -- T (°C)
  umidade                 DOUBLE PRECISION NOT NULL,  -- RH (%)
  tensao                  DOUBLE PRECISION NOT NULL,  -- VSYS fixo na simulação

  -- exclusivos da simulação
  espessura_nominal_mm    DOUBLE PRECISION NOT NULL,  -- t_nom (base do desgaste %)
  espessura_minima_mm     DOUBLE PRECISION NOT NULL,  -- t_min (API 653)
  tempo_simulado_anos     DOUBLE PRECISION NOT NULL,  -- eixo dos gráficos da simulação
  so2                     DOUBLE PRECISION NOT NULL,  -- Pd, mg/(m²·dia)
  cloretos                DOUBLE PRECISION NOT NULL,  -- Sd, mg/(m²·dia)
  taxa_corrosao_um_ano    DOUBLE PRECISION NOT NULL,  -- r_corr (ISO 9223), µm/ano
  categoria_iso           TEXT NOT NULL,              -- C1..CX
  nivel                   TEXT NOT NULL,              -- OK, ATENCAO, CRITICO, SUBSTITUIR
  vida_remanescente_anos  DOUBLE PRECISION,           -- NULL = infinita (sem corrosão)
  cenario                 TEXT,                       -- nome do preset (ex.: 'Costeiro industrial')

  criado_em               TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Migração (para quem já tinha criado a tabela sem t_nom e t_min):
-- ALTER TABLE leituras_simulacao
--   ADD COLUMN IF NOT EXISTS espessura_nominal_mm DOUBLE PRECISION NOT NULL DEFAULT 10,
--   ADD COLUMN IF NOT EXISTS espessura_minima_mm  DOUBLE PRECISION NOT NULL DEFAULT 2.5;
