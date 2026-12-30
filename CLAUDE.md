# Contexto do projeto: gêmeo digital do TCC (monitoramento de corrosão)

> Resumo para o Claude Code. Leia inteiro antes de mexer no código.
> Autor: Patryck (Hildelbrando Patryck Borges Lopes). Engenharia da Computação, IFMA Campus Santa Inês.
> Orientador: Aristóteles de Almeida Lacerda Neto.
> **Prazo da simulação: 2 dias.** O Patryck nunca usou Three.js nem React Three Fiber.

---

## 1. O que é o projeto

O TCC é uma monografia que nasceu de um artigo do Patryck, escrito em coautoria no programa EmbarcaTech em parceria com a GASMAR (Companhia Maranhense de Gás): *"Sistema Inteligente de Monitoramento de Corrosão em Tanques e Gasodutos"* (Lopes et al., 2026).

O sistema que já existe tem três partes:

- **Protótipo embarcado:** Raspberry Pi Pico W (RP2040) na placa BitDogLab, com firmware em C (Pico SDK). Os sensores reais de corrosão foram **emulados** para a prova de conceito:
  - O transdutor ultrassônico de espessura (UT) é emulado pelo **HC-SR04**, com mapeamento linear da distância de 5 a 50 cm para espessura de 2 a 12 mm, e espessura nominal de 10 mm.
  - A sonda de resistência elétrica (ER) é emulada pelo **potenciômetro de um joystick KY-023**, lido pelo ADC com média de 16 amostras e convertido em desgaste de 0 a 100%.
  - Um **AHT10** mede temperatura e umidade.
  - Um LED RGB indica o nível de desgaste, e um cartão microSD guarda um log em CSV.
  - O núcleo 0 cuida das leituras, do cálculo, do LED e do envio HTTPS. O núcleo 1 cuida da gravação no SD, e os dois se comunicam por FIFO.
  - A cada **5 s**, o protótipo envia um **JSON via HTTPS POST** com espessura, desgaste UT, desgaste ER, temperatura, umidade e tensão de alimentação (VSYS).
- **Nuvem:** Next.js com API Routes em Node.js na **Vercel**. O endpoint **`/api/dados`** recebe POST e serve GET. Os dados ficam em **PostgreSQL no Neon**, com timestamp automático.
- **Dashboard:** React/Next.js, em https://dashboard-gasmar.vercel.app/. Faz polling por GET e mostra:
  - um indicador de "Pico W online" com a tensão VSYS;
  - quatro cards: Transdutor UT (espessura, % de desgaste e nível), Sonda de resistência (%), Temperatura e Umidade;
  - dois gráficos: "Curva de redução de espessura (UT)" e "Correlação multi-sonda (UT × ER)".

**Níveis de desgaste**, com desgaste % = (1 − t/t_nom) × 100:

| Nível | Faixa de desgaste |
|---|---|
| OK | abaixo de 20% |
| ATENÇÃO | de 20% a 50% |
| CRÍTICO | de 50% a 75% |
| SUBSTITUIR | acima de 75% |

> ⚠️ **Antes de qualquer mudança, inspecione o repositório** para descobrir os nomes reais dos campos do JSON, o esquema da tabela no Neon, os componentes do dashboard e a forma de fazer o deploy. Os nomes acima são descritivos, não necessariamente os nomes no código.

**O que falta, e é o objetivo agora:** um **gêmeo digital web**, uma simulação de um tanque que se deteriora conforme as condições ambientais e alimenta um dashboard próprio.

---

## 2. Decisões já tomadas

| Tema | Decisão |
|---|---|
| Plataforma | Web, **no mesmo projeto Next.js do dashboard** |
| Visual | **3D preferencialmente** (React Three Fiber). Se ficar pesado ou demorado, usar 2D (SVG/Canvas). A lógica deve ser independente da camada visual. |
| Tanques | **Um tanque só.** Todos os experimentos são feitos nele. |
| Localidade | **Nenhuma localidade específica.** Cenários genéricos (ex.: costeiro industrial), porque não há como conferir dados medidos de um local. Não citar Porto do Itaqui nem São Luís na simulação. |
| Dados | **Apagados a cada nova simulação**, com um botão "Nova simulação" ou "Reiniciar" |
| Dashboards | **Dois:** o real (protótipo), que **não pode quebrar**, e um **exclusivo da simulação**, com as mesmas funções e dados simulados |
| Apresentação | No notebook do Patryck. Não precisa funcionar no celular. |
| Protocolo | HTTPS (sem MQTT) |

---

## 3. Requisitos da simulação, na visão do Patryck

1. Cena 3D (ou 2D) de uma **planta industrial** com um tanque de gás no chão.
2. **Atmosfera** que mostre visualmente as variáveis corrosivas: névoa ou maresia, partículas, céu.
3. O **protótipo pequeno acoplado** ao tanque.
4. **Clique no protótipo**: zoom automático e animado até ele.
5. No zoom aparecem a **sonda ER, o transdutor e o microcontrolador**, com rótulos.
6. Ao sair do zoom, a câmera vai para uma **vista lateral enquadrando o tanque inteiro**.
7. **Variáveis ajustáveis:** temperatura, umidade, tempo e contaminações. O tanque se **deteriora** com o tempo segundo as fórmulas da seção 4: muda de cor, ganha ferrugem e o LED do protótipo muda.
8. **Alertas** enviados ao dashboard da simulação.

**Ajuste conceitual importante:** "poeira" não entra no modelo. As contaminações do modelo são **cloretos (maresia)** e **SO₂ (poluição industrial)**. Use esses nomes nos sliders. Se quiser poeira, ela pode ser só um efeito visual, sem entrar no cálculo.

---

## 4. Modelo matemático: o núcleo do gêmeo digital

Está na seção 2.2 do TCC. **Não invente outras fórmulas.** O texto da monografia depende exatamente destas.

**Taxa de corrosão do aço carbono no 1º ano (ISO 9223:2012), em µm/ano:**

```
r_corr = 1,77 · Pd^0,52 · exp(0,020·RH + f_St)  +  0,102 · Sd^0,62 · exp(0,033·RH + 0,040·T)

f_St = 0,150·(T − 10)    se T ≤ 10 °C
f_St = −0,054·(T − 10)   se T > 10 °C
```

- T: temperatura média anual (°C)
- RH: umidade relativa média anual (%)
- Pd: deposição de SO₂, em mg/(m²·dia)
- Sd: deposição de cloretos, em mg/(m²·dia)
- O coeficiente é **0,040·T**. Uma fonte traz 0,047, que é um erro de digitação. Mantenha 0,040.

**Faixas de validade da norma**, que devem ser os limites dos sliders:

| Variável | Faixa |
|---|---|
| T | −17,1 a 28,7 °C (Tabela 3 da norma) |
| RH | 34 a 93% |
| Pd | 0,7 a 150,4 mg/(m²·dia) |
| Sd | 0,4 a 760,5 mg/(m²·dia) |

**Espessura ao longo do tempo** (equação 7 do TCC; τ em anos, taxa constante):

```
t(τ) = t0 − r_corr · τ / 1000     (mm)
```

**Taxa de corrosão (eq. 1) e vida remanescente (eq. 2, base API 653):**

```
CR = (t_prev − t_atual) / Δt          (mm/ano)
VR = (t_atual − t_min) / CR           (anos)
```

t_min é a espessura mínima admissível, **configurável**.

**Categoria de corrosividade (ISO 9223, aço carbono, 1º ano, µm/ano)**, para exibir na interface:

| Categoria | Taxa (µm/ano) |
|---|---|
| C1 | até 1,3 |
| C2 | 1,3 a 25 |
| C3 | 25 a 50 |
| C4 | 50 a 80 |
| C5 | 80 a 200 |
| CX | 200 a 700 |

**Casos de teste para o motor** (calculados à mão; o código precisa bater):

| T (°C) | RH (%) | Pd | Sd | r_corr (µm/ano) | Anos até 75% de desgaste (t0 = 10 mm) |
|---|---|---|---|---|---|
| 26,5 | 80 | 10 | 100 | 83,6 | 89,7 |
| 26,5 | 80 | 20 | 300 | 158,8 | 47,2 |
| 20 | 60 | 5 | 3 | 11,2 | 672 |
| 28 | 90 | 50 | 700 | 384,8 | 19,5 |

> **Implicação de design:** com taxas realistas, os alertas levam **décadas** para aparecer. O tempo simulado precisa de aceleração grande, por exemplo 1 s real = 1 ano simulado, com controle de velocidade, play e pausa e um horizonte de 0 a 100 anos. A espessura nominal e o t_min também devem ser ajustáveis, para a demonstração caber em poucos minutos. O texto do TCC declara que a taxa constante é uma simplificação, porque a função vale para o 1º ano.

**Cenários (presets):** genéricos, **sem localidade**. São hipotéticos, ficam dentro das faixas de validade da ISO 9223 e coincidem com os casos de teste acima:

| Cenário | T | RH | Pd | Sd | r_corr | Categoria |
|---|---|---|---|---|---|---|
| Costeiro industrial | 26,5 | 80 | 10 | 100 | 83,6 | C5 |
| Costeiro industrial severo | 26,5 | 80 | 20 | 300 | 158,8 | C5 |
| Interior / urbano | 20 | 60 | 5 | 3 | 11,2 | C2 |
| Extremo | 28 | 90 | 50 | 700 | 384,8 | CX |

---

## 5. Arquitetura proposta

- **Stack:** TypeScript + Next.js, com **@react-three/fiber**, **@react-three/drei** (CameraControls ou zoom animado, Html para rótulos, Cloud ou Sparkles para atmosfera) e **leva** ou sliders próprios para as variáveis.
- **Geometria só com primitivas:** cilindro e tampos para o tanque; caixas para o protótipo e o microcontrolador; um cilindro fino para a sonda; chão, cerca e tubulações. **Nada de modelos externos pesados.**
- **Corrosão visual:** interpolar a cor e a rugosidade do material do tanque, de cinza metálico a marrom-avermelhado, proporcional ao desgaste. Opcionalmente, manchas de ferrugem.
- **Atmosfera reativa:** densidade de névoa ligada a RH, partículas ligadas a Sd e Pd, céu mais acinzentado com Pd alto.
- **LED do protótipo** na cena com as mesmas cores dos níveis do protótipo real.

**Separação obrigatória** (o texto do TCC depende disso):

```
lib/simulacao/motor.ts   ← funções puras: rCorr(), fSt(), espessura(), desgaste(), nivel(), vidaRemanescente(), categoriaISO()
                           com testes contra a tabela de casos acima
components/simulacao/*   ← cena 3D/2D e controles (só consomem o motor)
```

**Integração com a nuvem:**

- A simulação envia para a **mesma API** e no **mesmo formato JSON** do protótipo, com um campo a mais, **`origem: "simulacao"`**, ou usa uma tabela separada. Escolha o que for mais seguro no esquema atual. **Não pode misturar dados nem quebrar o dashboard real.**
- Guardar também o **tempo simulado** (ex.: `tempo_simulado_anos`), além do timestamp real, porque os gráficos da simulação precisam desse eixo.
- **Não enviar a cada quadro da animação.** Enviar por passo de tempo simulado (ex.: a cada 1 ano simulado) ou a cada poucos segundos reais.
- **Nova simulação** apaga os dados da origem "simulacao".
- **Dashboard da simulação:** uma rota nova (ex.: `/simulacao/dashboard`) reaproveitando os componentes do dashboard real e filtrando por origem. Mostrar os alertas, a categoria ISO e a vida remanescente.
- Campos de ER e VSYS na simulação: ER pode ser derivado do mesmo desgaste, com um pequeno ruído; VSYS pode ser um valor fixo. Deixar isso documentado.

---

## 6. Plano para 2 dias, por prioridade

Se o tempo apertar, o que estiver nos passos 1 a 3 já sustenta o TCC.

1. **Motor + testes** (`motor.ts`), batendo com a tabela de casos.
2. **Envio à API com `origem` e dashboard da simulação**, sem quebrar o real.
3. **Página `/simulacao`** com sliders, presets, play/pausa/velocidade e reset, mostrando os números (2D simples serve como garantia).
4. **Cena 3D básica:** chão, tanque, protótipo, clique para zoom no protótipo, vista lateral do tanque.
5. **Ferrugem progressiva + atmosfera reativa + LED.**
6. Acabamento: rótulos das peças, aviso de alerta na tela, capturas de tela.

---

## 7. O que o TCC precisa extrair da simulação

Seções em aberto que dependem dela:

- **3.5 Modelagem do gêmeo digital:** variáveis, faixas, aceleração do tempo, formato de saída, cenários.
- **4.4 Gêmeo digital:** 4.4.1 Motor de simulação; 4.4.2 Ambiente virtual; 4.4.3 Integração com o painel.
- **5.2 Resultados:** 5.2.1 **Verificação do modelo** (comparar a saída do código com o cálculo à mão, usando a tabela de casos acima); 5.2.2 **Cenários simulados** (costeiro industrial × interior/urbano: curvas de espessura, categoria ISO, quando cada alerta dispara, vida remanescente); 5.2.3 **Integração com o painel**.
- **Material a gerar:** capturas de tela (cena geral, zoom no protótipo, vista do tanque deteriorado, dashboard da simulação), gráficos dos cenários e a lista de ferramentas e bibliotecas usadas (seção 3.4).
- **Também a medir:** taxa de sucesso e latência dos envios HTTPS, se possível do protótipo real ou ao menos da simulação.

**Terminologia:** no texto, o simulador é chamado de **"gêmeo digital em sentido amplo"**, porque não há sincronização bidirecional com um ativo físico (Kritzinger et al., 2018). Não descreva a simulação como gêmeo digital completo em comentários, README ou interface.

---

## 8. Pendências que não são da simulação (só para contexto)

- Conferir no firmware a fórmula ADC → desgaste ER (não está no artigo) e a inconsistência entre "desgaste de 0 a 90%" e o máximo de 80% que sai de 2 mm/10 mm.
- Referências a confirmar e elementos pré-textuais (resumo, abstract, agradecimentos) ficam para depois que a simulação estiver pronta.
