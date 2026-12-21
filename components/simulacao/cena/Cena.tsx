'use client';
/**
 * Cena 3D do gêmeo digital (em sentido amplo). Só desenha: recebe o desgaste e o
 * ambiente já calculados pelo motor.
 *
 * Câmera (CameraControls, transições suaves):
 *  - 'geral'   vista inicial 3/4 da planta;
 *  - 'zoom'    aproximação do protótipo (ao clicar nele);
 *  - 'lateral' vista lateral enquadrando o tanque inteiro (ao sair do zoom).
 *
 * Atmosfera reativa (apenas visual, não entra no cálculo):
 *  - neblina mais densa com umidade alta;
 *  - partículas de maresia proporcionais aos cloretos (Sd);
 *  - céu mais acinzentado e partículas escuras com SO₂ (Pd) alto.
 */
import { type ComponentRef, useEffect, useMemo, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { CameraControls, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { type Ambiente, FAIXAS } from '@/lib/simulacao/motor';
import { Planta } from './Planta';
import { Prototipo } from './Prototipo';
import { TANQUE, Tanque } from './Tanque';

export type ModoCamera = 'geral' | 'zoom' | 'lateral';

/** Posição do protótipo: no costado frontal do tanque, à direita do centro, na altura do eixo. */
const POS_PROTOTIPO: [number, number, number] = [1.2, TANQUE.alturaEixo, TANQUE.raio];

/** [posição da câmera, alvo] de cada vista. */
const VISTAS: Record<ModoCamera, [number, number, number, number, number, number]> = {
  geral: [15, 8, 17, 0, 1.8, 0],
  lateral: [0, 2.6, 9.6, 0, 2.3, 0], // dentro da cerca, de frente para o costado
  zoom: [
    POS_PROTOTIPO[0] + 0.3, POS_PROTOTIPO[1] + 0.12, POS_PROTOTIPO[2] + 1.25,
    POS_PROTOTIPO[0] + 0.06, POS_PROTOTIPO[1] - 0.08, POS_PROTOTIPO[2] + 0.08,
  ],
};

/** Normaliza uma variável na faixa de validade da norma (0–1); escala log para deposições. */
function normalizar(k: keyof Ambiente, v: number, log = false): number {
  const { min, max } = FAIXAS[k];
  const x = log ? Math.log(v / min) / Math.log(max / min) : (v - min) / (max - min);
  return Math.min(1, Math.max(0, x));
}

function Atmosfera({ ambiente }: { ambiente: Ambiente }) {
  const umid = normalizar('RH', ambiente.RH);
  const cloretos = normalizar('Sd', ambiente.Sd, true);
  const so2 = normalizar('Pd', ambiente.Pd, true);

  const { ceu, nevoa, longe } = useMemo(() => {
    const ceu = new THREE.Color('#8ec5ea').lerp(new THREE.Color('#9a9b93'), so2 * 0.85);
    const nevoa = ceu.clone().lerp(new THREE.Color('#dfe6ea'), 0.35 + 0.3 * cloretos);
    const longe = (230 - 170 * umid) * (1 - 0.25 * cloretos);
    return { ceu, nevoa, longe };
  }, [umid, cloretos, so2]);

  // contagem em degraus, para não recriar as partículas a cada pequeno ajuste do slider
  const nSal = Math.round((30 + cloretos * 420) / 30) * 30;
  const nSO2 = Math.round((so2 * 260) / 30) * 30;

  return (
    <>
      <color attach="background" args={[ceu]} />
      <fog attach="fog" args={[nevoa, 8, longe]} />
      <hemisphereLight args={['#dbeafe', '#8a8170', 1.2 - 0.4 * so2]} />
      {/* luz de preenchimento pela frente, para o costado (e o protótipo) não ficarem escuros */}
      <directionalLight position={[-8, 5, 20]} intensity={0.9 - 0.3 * so2} />
      <directionalLight
        position={[20, 30, 12]}
        intensity={2.2 - 1.0 * so2 - 0.5 * umid}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-25}
        shadow-camera-right={25}
        shadow-camera-top={25}
        shadow-camera-bottom={-25}
        shadow-bias={-0.0004}
      />
      <Sparkles
        key={`sal-${nSal}`}
        count={nSal}
        scale={[36, 9, 26]}
        position={[0, 4.5, 0]}
        size={2.2}
        speed={0.35}
        opacity={0.7}
        color="#f1f5f9"
        noise={1.5}
      />
      {nSO2 > 0 && (
        <Sparkles
          key={`so2-${nSO2}`}
          count={nSO2}
          scale={[40, 12, 30]}
          position={[0, 6, -4]}
          size={3}
          speed={0.2}
          opacity={0.5}
          color="#57534e"
          noise={1}
        />
      )}
    </>
  );
}

function Controles({ modo }: { modo: ModoCamera }) {
  const ref = useRef<ComponentRef<typeof CameraControls>>(null);
  const primeira = useRef(true);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const [px, py, pz, tx, ty, tz] = VISTAS[modo];
    c.setLookAt(px, py, pz, tx, ty, tz, !primeira.current);
    primeira.current = false;
  }, [modo]);

  return (
    <CameraControls
      ref={ref}
      makeDefault
      smoothTime={0.6}
      minDistance={0.35}
      maxDistance={70}
      maxPolarAngle={Math.PI / 2 - 0.04}
    />
  );
}

export default function Cena({
  desgastePct,
  ambiente,
  modo,
  onModo,
}: {
  desgastePct: number;
  ambiente: Ambiente;
  modo: ModoCamera;
  onModo: (m: ModoCamera) => void;
}) {
  // restaura o cursor se o componente sair da tela com o mouse sobre o protótipo
  useEffect(() => () => void (document.body.style.cursor = 'auto'), []);

  return (
    <Canvas shadows={{ type: THREE.PCFShadowMap }} dpr={[1, 2]} camera={{ fov: 45, near: 0.05, far: 600, position: VISTAS.geral.slice(0, 3) as [number, number, number] }}>
      <Atmosfera ambiente={ambiente} />
      <Controles modo={modo} />
      <Planta />
      <Tanque desgastePct={desgastePct} />
      <Prototipo
        posicao={POS_PROTOTIPO}
        desgastePct={desgastePct}
        emZoom={modo === 'zoom'}
        onSelecionar={() => onModo('zoom')}
      />
    </Canvas>
  );
}
