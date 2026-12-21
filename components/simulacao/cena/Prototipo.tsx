'use client';
/**
 * Protótipo acoplado ao costado do tanque: caixa de acrílico com a BitDogLab (Pico W),
 * LED RGB, transdutor UT, sonda ER e sensor AHT10. Clicar nele dispara o zoom.
 * Coordenadas locais: z aponta para fora da parede do tanque.
 */
import { type RefObject, useMemo, useState } from 'react';
import { Edges, Html } from '@react-three/drei';
import { type ThreeEvent, useThree } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Cor do LED igual à do firmware (joystick_led.c, led_indicar):
 * PWM vermelho = desgaste/100, verde = 1 − vermelho (transição contínua).
 * O firmware usa o pior entre o desgaste UT e o ER.
 */
export function corLed(desgastePct: number): THREE.Color {
  const r = Math.min(1, Math.max(0, desgastePct / 100));
  return new THREE.Color(r, 1 - r, 0);
}

/**
 * Rótulo HTML preso a um ponto da cena. Fica sempre montado e só aparece/some com
 * opacidade: desmontar o <Html> da drei durante a renderização gera aviso no React 19.
 *
 * `destino` fixa onde o rótulo é inserido na página. Sem ele, o <Html> escolhe o destino
 * pelo estado de eventos do Canvas, que muda logo após a montagem; o primeiro rótulo
 * então recriava a raiz React sem redesenhar o conteúdo e sumia.
 */
function Rotulo({
  posicao,
  titulo,
  detalhe,
  visivel,
  destino,
}: {
  posicao: [number, number, number];
  titulo: string;
  detalhe: string;
  visivel: boolean;
  destino: RefObject<HTMLElement>;
}) {
  return (
    <Html portal={destino} position={posicao} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <div
        className="whitespace-nowrap rounded-md bg-slate-900/85 px-2.5 py-1.5 text-white shadow-lg ring-1 ring-white/20 transition-opacity duration-500"
        style={{ opacity: visivel ? 1 : 0, visibility: visivel ? 'visible' : 'hidden' }}
      >
        <div className="text-[12px] font-bold leading-tight">{titulo}</div>
        <div className="text-[10px] leading-tight text-slate-300">{detalhe}</div>
      </div>
    </Html>
  );
}

const METAL = { color: '#c9ced4', metalness: 0.85, roughness: 0.3 } as const;

export function Prototipo({
  posicao,
  desgastePct,
  emZoom,
  onSelecionar,
}: {
  posicao: [number, number, number];
  desgastePct: number;
  emZoom: boolean;
  onSelecionar: () => void;
}) {
  const [hover, setHover] = useState(false);
  const led = corLed(desgastePct);
  const gl = useThree((st) => st.gl);
  const destino = useMemo(() => ({ current: gl.domElement.parentNode as HTMLElement }), [gl]);

  const clicar = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelecionar();
  };
  const sobre = (v: boolean) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHover(v);
    document.body.style.cursor = v && !emZoom ? 'pointer' : 'auto';
  };

  return (
    <group position={posicao}>
      {/* área de clique maior que o protótipo, para facilitar na vista geral */}
      {!emZoom && (
        <mesh position={[0.05, -0.08, 0.15]} onClick={clicar} onPointerOver={sobre(true)} onPointerOut={sobre(false)}>
          <boxGeometry args={[1.1, 0.95, 0.4]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {/* destaque ao passar o mouse */}
      {hover && !emZoom && (
        <mesh position={[0.05, -0.08, 0.1]}>
          <boxGeometry args={[0.95, 0.8, 0.25]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.15} depthWrite={false} />
          <Edges color="#38bdf8" />
        </mesh>
      )}

      {/* suporte magnético */}
      <mesh position={[0, 0, 0.01]}>
        <boxGeometry args={[0.52, 0.38, 0.02]} />
        <meshStandardMaterial color="#2f343a" roughness={0.7} />
      </mesh>

      {/* caixa de acrílico */}
      <mesh position={[0, 0, 0.09]}>
        <boxGeometry args={[0.46, 0.34, 0.14]} />
        <meshPhysicalMaterial color="#dbeafe" transparent opacity={0.18} roughness={0.05} depthWrite={false} />
        <Edges color="#94a3b8" />
      </mesh>

      {/* BitDogLab */}
      <mesh position={[0, 0, 0.04]}>
        <boxGeometry args={[0.38, 0.26, 0.012]} />
        <meshStandardMaterial color="#14161a" roughness={0.6} />
      </mesh>
      {/* Raspberry Pi Pico W */}
      <group position={[-0.07, -0.05, 0.052]}>
        <mesh>
          <boxGeometry args={[0.17, 0.068, 0.01]} />
          <meshStandardMaterial color="#1e7b3c" roughness={0.5} />
        </mesh>
        <mesh position={[0.01, 0, 0.008]}>
          <boxGeometry args={[0.03, 0.03, 0.006]} />
          <meshStandardMaterial color="#111" roughness={0.4} />
        </mesh>
        <mesh position={[0.055, 0, 0.008]}>
          <boxGeometry args={[0.04, 0.035, 0.006]} />
          <meshStandardMaterial {...METAL} />
        </mesh>
      </group>
      {/* display/joystick da placa, só como detalhe */}
      <mesh position={[0.1, 0.05, 0.05]}>
        <boxGeometry args={[0.09, 0.05, 0.006]} />
        <meshStandardMaterial color="#0f172a" emissive="#1e3a8a" emissiveIntensity={0.4} />
      </mesh>

      {/* LED RGB atravessando a tampa */}
      <mesh position={[0.15, -0.1, 0.165]}>
        <sphereGeometry args={[0.022, 20, 12]} />
        <meshStandardMaterial color={led} emissive={led} emissiveIntensity={3} toneMapped={false} />
      </mesh>
      <pointLight position={[0.15, -0.1, 0.3]} color={led} intensity={emZoom ? 0.15 : 0.6} distance={1.2} decay={2} />

      {/* Transdutor UT (abaixo da caixa, encostado na parede) */}
      <group position={[-0.1, -0.33, -0.032]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.03]}>
          <cylinderGeometry args={[0.05, 0.05, 0.06, 28]} />
          <meshStandardMaterial {...METAL} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.065]}>
          <cylinderGeometry args={[0.035, 0.035, 0.012, 28]} />
          <meshStandardMaterial color="#1f2937" />
        </mesh>
        {/* cabo até a caixa */}
        <mesh position={[0, 0.09, 0.05]}>
          <cylinderGeometry args={[0.006, 0.006, 0.16, 8]} />
          <meshStandardMaterial color="#111827" />
        </mesh>
      </group>

      {/* Sonda ER (à direita, penetrando a parede) */}
      <group position={[0.36, -0.05, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.02]}>
          <cylinderGeometry args={[0.045, 0.045, 0.04, 6]} />
          <meshStandardMaterial color="#b08d57" metalness={0.8} roughness={0.35} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.1]}>
          <cylinderGeometry args={[0.02, 0.02, 0.16, 16]} />
          <meshStandardMaterial color="#b08d57" metalness={0.8} roughness={0.35} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.19]}>
          <cylinderGeometry args={[0.03, 0.03, 0.03, 16]} />
          <meshStandardMaterial color="#1f2937" />
        </mesh>
        {/* cabo até a caixa */}
        <mesh rotation={[0, 0, Math.PI / 2]} position={[-0.07, 0, 0.19]}>
          <cylinderGeometry args={[0.006, 0.006, 0.14, 8]} />
          <meshStandardMaterial color="#111827" />
        </mesh>
      </group>

      {/* AHT10 (embaixo da caixa, exposto ao ar) */}
      <mesh position={[0.12, -0.2, 0.08]}>
        <boxGeometry args={[0.05, 0.035, 0.015]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.6} />
      </mesh>

      <Rotulo destino={destino} visivel={emZoom} posicao={[-0.12, 0.26, 0.12]} titulo="Microcontrolador" detalhe="Raspberry Pi Pico W (RP2040) na BitDogLab" />
      <Rotulo destino={destino} visivel={emZoom} posicao={[-0.42, -0.4, 0.08]} titulo="Transdutor UT" detalhe="espessura (emulado pelo HC-SR04)" />
      <Rotulo destino={destino} visivel={emZoom} posicao={[0.6, 0.12, 0.2]} titulo="Sonda ER" detalhe="resistência elétrica (emulada pelo KY-023)" />
      <Rotulo destino={destino} visivel={emZoom} posicao={[0.42, -0.24, 0.17]} titulo="LED RGB" detalhe={`nível de desgaste: ${desgastePct.toFixed(1)}%`} />
      <Rotulo destino={destino} visivel={emZoom} posicao={[0.12, -0.33, 0.1]} titulo="AHT10" detalhe="temperatura e umidade" />
    </group>
  );
}
